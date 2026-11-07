"""Read a limited Sichuan University AI faculty directory, not a supervisor list.

Only fixed-index links on the official host are visited. A failed profile prevents
publication of the whole replacement, preserving the last successful snapshot.
"""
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
 from service.mentor_catalog import DirectoryParser
except ModuleNotFoundError:
 from monitor import fetch,database_call,database_url,USER_AGENT
 from mentor_catalog import DirectoryParser

INDEX='https://ai.scu.edu.cn/szdw1/js_j_.htm'
KEY='scu-ai-faculty'
class Links(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.current=None;self.links=[]
 def handle_starttag(self,tag,attrs):
  if tag=='a' and self.current is None:self.current=[dict(attrs).get('href',''),[]]
 def handle_data(self,data):
  if self.current is not None:self.current[1].append(data)
 def handle_endtag(self,tag):
  if tag=='a' and self.current is not None:self.links.append(self.current);self.current=None

def index_links(body):
 parser=Links();parser.feed(body.decode('utf-8-sig'));result=[];seen=set()
 for href,parts in parser.links:
  name=''.join(parts).strip();url=urljoin(INDEX,href);u=urlsplit(url)
  if not re.fullmatch(r'[\u4e00-\u9fff·]{2,12}',name) or u.scheme!='https' or u.hostname!='ai.scu.edu.cn' or not re.fullmatch(r'/info/1237/\d+\.htm',u.path) or u.query or u.fragment:continue
  if url in seen:continue
  seen.add(url);result.append((name,url))
 if not 5<=len(result)<=15:raise ValueError('faculty directory format or size changed')
 return result

def profile_fields(body,expected):
 parser=DirectoryParser();parser.feed(body.decode('utf-8-sig'));fields={}
 for table in parser.tables:
  for row in table:
   values=[' '.join(''.join(c['text']).split()) for c in row]
   for i,value in enumerate(values[:-1]):
    label=value.strip('：: ')
    if label in ('姓名','研究方向'):fields[label]=values[i+1]
 if fields.get('姓名')!=expected:raise ValueError('faculty name does not match directory')
 direction=fields.get('研究方向','').strip()
 if not direction or len(direction)>200 or '@' in direction:raise ValueError('faculty research field missing or invalid')
 return direction

def robots():
 try:
  body=fetch('https://ai.scu.edu.cn/robots.txt',200000).decode('utf-8',errors='replace')
 except error.HTTPError as e:
  if e.code==404:return None
  raise
 p=robotparser.RobotFileParser();p.parse(body.splitlines());return p

def collect():
 rules=robots()
 if rules and not rules.can_fetch(USER_AGENT,INDEX):raise ValueError('robots.txt disallows directory')
 delay=5.0
 if rules:
  delay=max(delay,rules.crawl_delay(USER_AGENT) or 0)
  rate=rules.request_rate(USER_AGENT)
  if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:raise ValueError('robots.txt request interval exceeds supported limit')
 time.sleep(delay)
 links=index_links(fetch(INDEX));items=[]
 for name,url in links:
  if rules and not rules.can_fetch(USER_AGENT,url):raise ValueError('robots.txt disallows a profile')
  time.sleep(delay)
  direction=profile_fields(fetch(url),name)
  items.append({'name':name,'profile_url':url,'direction':direction,'role':''})
 return items

def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 entries=collect();stamp=datetime.now(timezone.utc).isoformat()
 if '--preview' in sys.argv:
  print(json.dumps({'source_key':KEY,'source_url':INDEX,'retrieved_at':stamp,'entries':entries},ensure_ascii=False));return
 payload={'source_key':KEY,'source_url':INDEX,'retrieved_at':stamp,'entries':entries}
 database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=payload,merge_duplicates=True)
 print(f'{KEY}: refreshed {len(entries)} faculty profiles; supervision and admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('SCU faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
