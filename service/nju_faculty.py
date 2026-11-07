"""Read fixed official NJU CS faculty indexes, without inferring research fields."""
import json
import os
import re
import sys
import time
from datetime import datetime,timezone
from html.parser import HTMLParser
from urllib import error,robotparser
from urllib.parse import urljoin,urlsplit
try:
 from service.monitor import fetch,database_call,database_url,USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch,database_call,database_url,USER_AGENT
INDEX='https://cs.nju.edu.cn/2639/listm.htm'
KEY='nju-cs-professors'
ASSOCIATE_INDEX='https://cs.nju.edu.cn/2640/listm.htm'
ASSOCIATE_KEY='nju-cs-associate-list'
class Listing(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.in_title=False;self.current=None;self.rows=[]
 def handle_starttag(self,tag,attrs):
  attrs=dict(attrs)
  if tag=='span' and 'Article_Title' in attrs.get('class','').split():self.in_title=True
  if self.in_title and tag=='a':self.current={'href':attrs.get('href',''),'text':[]}
 def handle_data(self,data):
  if self.current is not None:self.current['text'].append(data)
 def handle_endtag(self,tag):
  if tag=='a' and self.current is not None:self.rows.append(self.current);self.current=None
  if tag=='span' and self.in_title:self.in_title=False

def parse_index(body,index=INDEX,column='2639',minimum=30):
 html=body.decode('utf-8-sig');count=re.search(r'<em class="all_count">\s*(\d+)\s*</em>',html);pages=re.search(r'<em class="all_pages">\s*(\d+)\s*</em>',html)
 if not count or not pages or int(pages.group(1))!=1:raise ValueError('directory pagination changed')
 total=int(count.group(1))
 if not minimum<=total<=150:raise ValueError('unexpected directory total')
 p=Listing();p.feed(html);records=[];seen=set();skipped=0
 for row in p.rows:
  text=''.join(row['text']).strip();name=re.sub(r'\s*[（(][^（）()]{1,30}[）)]\s*$','',text).replace(' ','')
  url=urljoin(index,row['href']);u=urlsplit(url)
  # The directory contains this university redirect; its destination could not
  # be verified. Count it for completeness but do not publish the link.
  if column=='2640' and url=='https://cs.nju.edu.cn/_redirect?siteId=66&columnId=2640&articleId=51673':
   skipped+=1
   if skipped>1:raise ValueError('duplicate unverified redirect')
   continue
  valid_internal=u.hostname=='cs.nju.edu.cn' and re.fullmatch(rf'/[0-9a-f]{{2}}/[0-9a-f]{{2}}/c{column}a\d+/pagem\.htm',u.path)
  valid_university=u.hostname=='www.nju.edu.cn' and re.fullmatch(r'/info/\d+/\d+\.htm',u.path)
  if not re.fullmatch(r'[\u4e00-\u9fff·]{2,12}',name) or u.scheme!='https' or not (valid_internal or valid_university) or u.query or u.fragment:raise ValueError('unrecognized faculty profile')
  if url in seen:raise ValueError('duplicate faculty profile')
  seen.add(url);records.append({'name':name,'profile_url':url,'direction':'','role':''})
 if len(records)+skipped!=total:raise ValueError('incomplete directory')
 return records

def collect(index=INDEX,column='2639',minimum=30):
 try:body=fetch('https://cs.nju.edu.cn/robots.txt',200000).decode('utf-8',errors='replace')
 except error.HTTPError as e:
  if e.code!=404:raise
  rules=None
 else:rules=robotparser.RobotFileParser();rules.parse(body.splitlines())
 delay=5.0
 if rules:
  if not rules.can_fetch(USER_AGENT,index):raise ValueError('robots disallows directory')
  delay=max(delay,rules.crawl_delay(USER_AGENT) or 0);rate=rules.request_rate(USER_AGENT)
  if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:raise ValueError('robots request interval exceeds supported limit')
 time.sleep(delay);return parse_index(fetch(index),index,column,minimum)

def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 index,column,minimum,key_name=(ASSOCIATE_INDEX,'2640',10,ASSOCIATE_KEY) if '--associate' in sys.argv else (INDEX,'2639',30,KEY)
 records=collect(index,column,minimum);payload={'source_key':key_name,'source_url':index,'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':records}
 if '--preview' in sys.argv:print(json.dumps(payload,ensure_ascii=False));return
 database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=payload,merge_duplicates=True)
 print(f'{key_name}: refreshed {len(records)} faculty; research directions and admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('NJU faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
