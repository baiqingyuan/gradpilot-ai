"""Collect Shanghai University's CS faculty index without following profile links."""
import json
import os
import re
import sys
import time
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib import error, robotparser
from urllib.parse import urljoin, urlsplit
try:
 from service.monitor import fetch, database_call, database_url, USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch, database_call, database_url, USER_AGENT

INDEX='https://cs.shu.edu.cn/szdw/jsml.htm'
KEY='shu-cs-faculty-v2'
SECTIONS={'教授（研究员）','副教授（副研究员）','讲师','实验系列'}

class DirectoryParser(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.depth=0;self.directory=0;self.header=False;self.section='';self.current=None;self.items=[];self.sections=[]
 def handle_starttag(self,tag,attrs):
  attrs=dict(attrs)
  if tag=='div':
   self.depth+=1
   if 'jsml' in attrs.get('class','').split():
    if self.directory:raise ValueError('duplicate directory')
    self.directory=self.depth
  elif self.directory and tag=='h3':self.header=True;self.section=''
  elif self.directory and tag=='li':
   if self.current is not None:raise ValueError('nested entry')
   self.current={'text':[],'href':None,'anchors':0,'section':self.section}
  elif self.directory and self.current is not None and tag=='a':
   self.current['anchors']+=1;self.current['href']=attrs.get('href')
 def handle_data(self,data):
  if self.header:self.section+=data
  elif self.current is not None:self.current['text'].append(data)
 def handle_endtag(self,tag):
  if self.directory and tag=='h3' and self.header:
   self.header=False;self.section=''.join(self.section.split());self.sections.append(self.section)
  elif self.directory and tag=='li' and self.current is not None:
   self.items.append(self.current);self.current=None
  elif tag=='div':
   if self.depth==self.directory:self.directory=0
   self.depth-=1

def parse_index(body):
 if len(body)>1_000_000:raise ValueError('directory too large')
 p=DirectoryParser();p.feed(body.decode('utf-8-sig'));p.close()
 if set(p.sections)!=SECTIONS or len(p.sections)!=len(SECTIONS):raise ValueError('unexpected directory sections')
 if not 80<=len(p.items)<=160:raise ValueError('unexpected directory size')
 records=[];skipped=0;seen=set()
 for item in p.items:
  name=''.join(''.join(item['text']).split()).rstrip('*＊')
  if item['section'] not in SECTIONS or item['anchors']!=1 or not re.fullmatch(r'[\u4e00-\u9fff·]{2,12}',name):raise ValueError('invalid faculty entry')
  href=item['href']
  url=urljoin(INDEX,href) if href else INDEX;u=urlsplit(url)
  # A missing or external personal link is represented only by the official index.
  if not href or (u.scheme in ('http','https') and u.hostname!='cs.shu.edu.cn'):
   url=INDEX;skipped+=1
  elif u.scheme!='https' or u.hostname!='cs.shu.edu.cn' or not re.fullmatch(r'/info/(1461|1471|1481|1491)/\d+\.htm',u.path) or u.query or u.fragment:raise ValueError('unrecognized profile URL')
  identity=(name,url)
  if identity in seen or (url!=INDEX and any(x[1]==url for x in seen)):raise ValueError('duplicate faculty record')
  seen.add(identity);records.append({'name':name,'profile_url':url,'direction':'','role':''})
 if len(records)!=len(p.items) or len(records)-skipped<70 or skipped>len(p.items)//2:raise ValueError('incomplete faculty directory')
 return records

def collect():
 try:body=fetch('https://cs.shu.edu.cn/robots.txt',200000).decode('utf-8',errors='replace')
 except error.HTTPError as e:
  if e.code!=404:raise
  rules=None
 else:rules=robotparser.RobotFileParser();rules.parse(body.splitlines())
 delay=5.0
 if rules:
  if not rules.can_fetch(USER_AGENT,INDEX):raise ValueError('robots disallows directory')
  delay=max(delay,rules.crawl_delay(USER_AGENT) or 0);rate=rules.request_rate(USER_AGENT)
  if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:raise ValueError('robots request interval exceeds supported limit')
 time.sleep(delay);return parse_index(fetch(INDEX))

def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 records=collect();payload={'source_key':KEY,'source_url':INDEX,'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':records}
 if '--preview' in sys.argv:print(json.dumps(payload,ensure_ascii=False));return
 database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=payload,merge_duplicates=True)
 print(f'{KEY}: refreshed {len(records)} faculty; research directions and admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('SHU faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
