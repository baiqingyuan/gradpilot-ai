"""Read Cambridge CS academic staff directory; retain official names, not admissions claims."""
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
INDEX='https://www.cst.cam.ac.uk/people/academic.html'
KEY='cambridge-cs-faculty'
PROFILE_PATH=re.compile(r'(?:/people/[a-z0-9]+|/~[a-z0-9]+)/?')
NAME_PATTERN=re.compile(r"[A-Za-zÀ-ž .,'’()\-]{2,100}")

class Listing(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True)
  self.in_directory=False;self.directory_depth=0;self.cell=False;self.anchor=None;self.rows=[];self.count=None;self.in_count=False;self.count_text=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  classes=a.get('class','').split()
  if tag=='table' and 'directory' in classes:
   self.in_directory=True;self.directory_depth=1
  elif self.in_directory and tag=='table':
   self.directory_depth+=1
  if tag=='span' and a.get('id')=='count':
   self.in_count=True;self.count_text=[]
  if self.in_directory and tag=='td' and 'name' in classes:self.cell=True
  elif self.cell and tag=='a':self.anchor={'href':a.get('href',''),'name':[]}
 def handle_data(self,data):
  if self.anchor is not None:self.anchor['name'].append(data)
  if self.in_count:self.count_text.append(data)
 def handle_endtag(self,tag):
  if tag=='a' and self.anchor is not None:self.rows.append(self.anchor);self.anchor=None
  elif tag=='td':self.cell=False
  if tag=='span' and self.in_count:
   digits=''.join(self.count_text).strip()
   self.count=int(digits) if digits.isdigit() else None
   self.in_count=False
  if tag=='table' and self.in_directory:
   self.directory_depth-=1
   if self.directory_depth==0:self.in_directory=False

def official_profile(href):
 url=urljoin(INDEX,href);u=urlsplit(url)
 if u.scheme=='https' and u.hostname=='www.cst.cam.ac.uk' and PROFILE_PATH.fullmatch(u.path) and not u.query and not u.fragment and not u.username and not u.password and not u.port:
  return u.geturl()
 if href.startswith('/~/') or href.startswith('https://www.cst.cam.ac.uk/~/'):
  return None
 # Personal homepages are published as /~crsid/; keep the official department URL.
 if u.scheme in ('https','') and (u.hostname in (None,'www.cst.cam.ac.uk')):
  path=u.path if u.path.startswith('/') else '/'+u.path
  if re.fullmatch(r'/~[a-z0-9]+/?', path) and not u.query and not u.fragment:
   return 'https://www.cst.cam.ac.uk'+path.rstrip('/')+'/'
 return None

def parse_index(body):
 parser=Listing();parser.feed(body.decode('utf-8-sig'));parser.close();records=[];seen=set()
 if parser.count is None:raise ValueError('directory count missing or ambiguous')
 total=parser.count
 if not 30<=total<=150:raise ValueError('unexpected directory size')
 for row in parser.rows:
  name=' '.join(''.join(row['name']).split())
  url=official_profile(row['href'])
  if not NAME_PATTERN.fullmatch(name) or not url:raise ValueError('unrecognized faculty profile')
  if url in seen:raise ValueError('duplicate faculty profile')
  seen.add(url);records.append({'name':name,'profile_url':url,'direction':'','role':''})
 if len(records)!=total:raise ValueError('incomplete faculty directory')
 return records

def collect():
 try:body=fetch('https://www.cst.cam.ac.uk/robots.txt',200000).decode('utf-8',errors='replace')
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
 print(f'{KEY}: refreshed {len(records)} faculty; research and admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('Cambridge faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
