"""Read Cambridge CS faculty directory; retain emeritus labels, not admissions claims."""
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
INDEX='https://www.cst.cam.ac.uk/people/directory/faculty'
KEY='cambridge-cs-faculty'
class Listing(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.cell=False;self.anchor=None;self.rows=[];self.footer=False;self.footer_text=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='td' and 'views-field-title' in a.get('class','').split():self.cell=True
  elif self.cell and tag=='a':self.anchor={'href':a.get('href',''),'name':[]}
  if tag=='div' and 'view-footer' in a.get('class','').split():self.footer=True
 def handle_data(self,data):
  if self.anchor is not None:self.anchor['name'].append(data)
  if self.footer:self.footer_text.append(data)
 def handle_endtag(self,tag):
  if tag=='a' and self.anchor is not None:self.rows.append(self.anchor);self.anchor=None
  elif tag=='td':self.cell=False
  if tag=='div':self.footer=False

def parse_index(body):
 parser=Listing();parser.feed(body.decode('utf-8-sig'));records=[];seen=set()
 totals=re.findall(r'\b(\d+)\s+people\b',' '.join(parser.footer_text))
 if len(totals)!=1:raise ValueError('directory count missing or ambiguous')
 total=int(totals[0])
 if not 30<=total<=150:raise ValueError('unexpected directory size')
 for row in parser.rows:
  name=' '.join(''.join(row['name']).split());url=urljoin(INDEX,row['href']);u=urlsplit(url)
  if not re.fullmatch(r"[A-Za-zÀ-ž .’'()\-]{2,100}",name) or u.scheme!='https' or u.hostname!='www.cst.cam.ac.uk' or not re.fullmatch(r'/people/[a-z0-9]+',u.path) or u.query or u.fragment:raise ValueError('unrecognized faculty profile')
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
 print(f'{KEY}: refreshed {len(records)} faculty, including emeritus; research and admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('Cambridge faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
