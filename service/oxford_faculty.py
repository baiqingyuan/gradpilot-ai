"""Refresh the Oxford CS faculty index without inferring research or admissions."""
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
INDEX='https://www.cs.ox.ac.uk/people/faculty.html'
KEY='oxford-cs-faculty'
class Listing(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.item=None;self.name=False;self.rows=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='li' and 'personIndex' in a.get('class','').split():
   if self.item is not None:raise ValueError('nested faculty record')
   self.item={'href':'','name':[]}
  elif self.item is not None and tag=='a':self.item['href']=a.get('href','')
  elif self.item is not None and tag=='span' and a.get('itemprop')=='name':self.name=True
 def handle_data(self,data):
  if self.item is not None and self.name:self.item['name'].append(data)
 def handle_endtag(self,tag):
  if tag=='span':self.name=False
  elif tag=='li' and self.item is not None:self.rows.append(self.item);self.item=None

def parse_index(body):
 parser=Listing();parser.feed(body.decode('utf-8-sig'));records=[];seen=set()
 for row in parser.rows:
  name=' '.join(''.join(row['name']).split());url=urljoin(INDEX,row['href']);u=urlsplit(url)
  if not re.fullmatch(r"[A-Za-zÀ-ž .’'\-]{2,100}",name) or u.scheme!='https' or u.hostname!='www.cs.ox.ac.uk' or not re.fullmatch(r'/people/[A-Za-z0-9._-]+/?',u.path) or u.query or u.fragment:raise ValueError('unrecognized faculty profile')
  if url in seen:raise ValueError('duplicate faculty profile')
  seen.add(url);records.append({'name':name,'profile_url':url,'direction':'','role':''})
 if not 50<=len(records)<=150:raise ValueError('unexpected directory size')
 return records

def collect():
 try:body=fetch('https://www.cs.ox.ac.uk/robots.txt',200000).decode('utf-8',errors='replace')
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
 except Exception as e:print('Oxford faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
