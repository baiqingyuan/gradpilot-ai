"""Refresh USTC CS professor listings; directory membership is not admissions status."""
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

INDEX='https://cs.ustc.edu.cn/js_23235/list.psp'
PAGES=[INDEX, 'https://cs.ustc.edu.cn/js_23235/list2.htm']
KEY='ustc-cs-professors'
ASSOCIATE_INDEX='https://cs.ustc.edu.cn/fjs_23239/list.htm'
ASSOCIATE_PAGES=[ASSOCIATE_INDEX, 'https://cs.ustc.edu.cn/fjs_23239/list2.htm']
ASSOCIATE_KEY='ustc-cs-associate-professors'

class Directory(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.depth=0;self.item=None;self.field=None;self.field_depth=0;self.rows=[]
 def handle_starttag(self,tag,attrs):
  attrs=dict(attrs);classes=attrs.get('class','').split()
  if self.item is None and tag=='li' and 'news' in classes:
   self.item={'name':'','url':'','directions':[]};self.depth=1;return
  if self.item is None:return
  self.depth+=1
  if tag=='div' and ('news_title' in classes or 'news_email' in classes):
   self.field='title' if 'news_title' in classes else 'direction';self.field_depth=self.depth;self.text=[]
  if self.field=='title' and tag=='a':self.item['url']=attrs.get('href','')
 def handle_data(self,data):
  if self.field:self.text.append(data)
 def handle_endtag(self,tag):
  if self.item is None:return
  if self.field and self.depth==self.field_depth and tag=='div':
   value=' '.join(''.join(self.text).split())
   if self.field=='title':self.item['name']=value.replace(' ','')
   elif value:self.item['directions'].append(value)
   self.field=None
  self.depth-=1
  if self.depth==0:self.rows.append(self.item);self.item=None

def parse_pages(bodies, index=INDEX, column="23235"):
 if len(bodies)!=2:raise ValueError('unexpected page count')
 records=[];seen=set();expected=None
 for body in bodies:
  html=body.decode('utf-8-sig')
  count=re.search(r'<em class="all_count">\s*(\d+)\s*</em>',html)
  pages=re.search(r'<em class="all_pages">\s*(\d+)\s*</em>',html)
  if not count or not pages or int(pages.group(1))!=2:raise ValueError('pagination changed')
  n=int(count.group(1))
  if expected is None:expected=n
  if n!=expected or not 20<=n<=100:raise ValueError('directory total changed unexpectedly')
  parser=Directory();parser.feed(html)
  if not parser.rows:raise ValueError('directory rows missing')
  for row in parser.rows:
   url=urljoin(index,row['url']);p=urlsplit(url);name=row['name'];direction='；'.join(row['directions'])
   if not re.fullmatch(r'[\u4e00-\u9fff·]{2,12}',name) or p.scheme!='https' or p.hostname!='cs.ustc.edu.cn' or not re.fullmatch(rf'/\d{{4}}/\d{{4}}/c{column}a\d+/page\.htm',p.path) or p.query or p.fragment:raise ValueError('invalid official profile')
   if not direction or len(direction)>200 or '@' in direction:raise ValueError('invalid research direction')
   if url in seen:raise ValueError('duplicate profile')
   seen.add(url);records.append({'name':name,'profile_url':url,'direction':direction,'role':''})
 if len(records)!=expected:raise ValueError('incomplete professor directory')
 return records

def collect(pages=PAGES, index=INDEX, column="23235"):
 try:body=fetch('https://cs.ustc.edu.cn/robots.txt',200000).decode('utf-8',errors='replace')
 except error.HTTPError as e:
  if e.code!=404:raise
  rules=None
 else:
  rules=robotparser.RobotFileParser();rules.parse(body.splitlines())
 delay=5.0
 if rules:
  delay=max(delay,rules.crawl_delay(USER_AGENT) or 0);rate=rules.request_rate(USER_AGENT)
  if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:raise ValueError('robots request interval exceeds supported limit')
 bodies=[]
 for url in pages:
  if rules and not rules.can_fetch(USER_AGENT,url):raise ValueError('robots.txt disallows directory')
  time.sleep(delay);bodies.append(fetch(url))
 return parse_pages(bodies,index,column)

def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 associate='--associate' in sys.argv
 pages,index,key_name,column=(ASSOCIATE_PAGES,ASSOCIATE_INDEX,ASSOCIATE_KEY,'23239') if associate else (PAGES,INDEX,KEY,'23235')
 records=collect(pages,index,column);payload={'source_key':key_name,'source_url':index,'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':records}
 if '--preview' in sys.argv:print(json.dumps(payload,ensure_ascii=False));return
 database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=payload,merge_duplicates=True)
 print(f'{key_name}: refreshed {len(records)} faculty; supervision and admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('USTC faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
