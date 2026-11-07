"""Read the official NJU CS professor index, without inferring research fields."""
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

def parse_index(body):
 html=body.decode('utf-8-sig');count=re.search(r'<em class="all_count">\s*(\d+)\s*</em>',html);pages=re.search(r'<em class="all_pages">\s*(\d+)\s*</em>',html)
 if not count or not pages or int(pages.group(1))!=1:raise ValueError('directory pagination changed')
 total=int(count.group(1))
 if not 30<=total<=150:raise ValueError('unexpected directory total')
 p=Listing();p.feed(html);records=[];seen=set()
 for row in p.rows:
  text=''.join(row['text']).strip();name=re.sub(r'\s*[（(][^（）()]{1,30}[）)]\s*$','',text).replace(' ','')
  url=urljoin(INDEX,row['href']);u=urlsplit(url)
  valid_internal=u.hostname=='cs.nju.edu.cn' and re.fullmatch(r'/[0-9a-f]{2}/[0-9a-f]{2}/c2639a\d+/pagem\.htm',u.path)
  valid_university=u.hostname=='www.nju.edu.cn' and re.fullmatch(r'/info/\d+/\d+\.htm',u.path)
  if not re.fullmatch(r'[\u4e00-\u9fff·]{2,12}',name) or u.scheme!='https' or not (valid_internal or valid_university) or u.query or u.fragment:raise ValueError('unrecognized faculty profile')
  if url in seen:raise ValueError('duplicate faculty profile')
  seen.add(url);records.append({'name':name,'profile_url':url,'direction':'','role':''})
 if len(records)!=total:raise ValueError('incomplete directory')
 return records

def collect():
 try:body=fetch('https://cs.nju.edu.cn/robots.txt',200000).decode('utf-8',errors='replace')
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
 except Exception as e:print('NJU faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
