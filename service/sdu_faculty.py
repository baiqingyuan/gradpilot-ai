"""Collect SDU CS faculty category tables, preserving each official source."""
import json, os, re, sys, time
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib import error, robotparser
from urllib.parse import urljoin, urlsplit
try:
 from service.monitor import fetch, database_call, database_url, USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch, database_call, database_url, USER_AGENT

BASE='https://www.cs.sdu.edu.cn/szdw1/'
SOURCES={'js':('教授',10),'fjs':('副教授',5),'zljs':('助理教授',5),'yjy':('研究员',3),'fyjy':('副研究员',3)}

class Table(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.table=False;self.tables=0;self.row=None;self.cell=None;self.rows=[];self.total=None;self.next_enabled=False
 def handle_starttag(self,tag,attrs):
  a=dict(attrs);classes=a.get('class','').split()
  if tag=='table' and 'table-hover' in classes:self.table=True;self.tables+=1
  if self.table and tag=='tr':self.row=[]
  if self.row is not None and tag=='td':self.cell={'text':[],'links':[]}
  if self.cell is not None and tag=='a':self.cell['links'].append(a.get('href',''))
  if tag=='span' and 'p_t' in classes:self.total=[]
  if tag=='a' and 'p_next' in classes:self.next_enabled=True
 def handle_data(self,data):
  if self.cell is not None:self.cell['text'].append(data)
  if isinstance(self.total,list):self.total.append(data)
 def handle_endtag(self,tag):
  if tag=='td' and self.cell is not None:self.row.append(self.cell);self.cell=None
  if tag=='tr' and self.row is not None:
   if self.row:self.rows.append(self.row)
   self.row=None
  if tag=='table' and self.table:self.table=False
  if tag=='span' and isinstance(self.total,list):self.total=''.join(self.total).strip()

def parse_index(body,category):
 role,minimum=SOURCES[category];index=BASE+category+'.htm'
 if len(body)>1_000_000:raise ValueError('page too large')
 p=Table();p.feed(body.decode('utf-8-sig'));p.close()
 match=re.fullmatch(r'共\s*(\d+)\s*条',p.total or '')
 if p.tables!=1 or p.next_enabled or not match or len(p.rows)!=int(match.group(1)) or not minimum<=len(p.rows)<=150:raise ValueError('incomplete category or unexpected pagination')
 entries=[];names=set()
 for row in p.rows:
  if len(row)!=3 or any(len(c['links'])!=1 for c in row):raise ValueError('unexpected table row')
  name,rank,direction=[' '.join(''.join(c['text']).split()) for c in row]
  if not re.fullmatch(r'[\u4e00-\u9fff·A-Za-z .\-]{2,60}',name) or name in names or rank!=role:raise ValueError('unexpected name or role')
  if len({c['links'][0] for c in row})!=1:raise ValueError('inconsistent profile links')
  if not 2<=len(direction)<=250 or re.search(r'@|https?://|www\.|电话|手机号|邮箱|联系方式|\d{5,}',direction,re.I):raise ValueError('invalid research field')
  u=urlsplit(urljoin(index,row[0]['links'][0]));host=u.hostname or ''
  # Only official HTTPS school domains are shown as school profiles.
  official=u.scheme=='https' and (host=='sdu.edu.cn' or host.endswith('.sdu.edu.cn')) and not u.username and not u.password and not u.port
  profile=u.geturl() if official and not u.fragment else index
  names.add(name);entries.append({'name':name,'profile_url':profile,'direction':direction,'role':'','source_group':rank})
 return entries

def collect():
 try:body=fetch('https://www.cs.sdu.edu.cn/robots.txt',200000).decode('utf-8',errors='replace')
 except error.HTTPError as e:
  if e.code!=404:raise
  rules=None
 else:rules=robotparser.RobotFileParser();rules.parse(body.splitlines())
 delay=5.0
 if rules:
  if any(not rules.can_fetch(USER_AGENT,BASE+c+'.htm') for c in SOURCES):raise ValueError('robots disallows a directory')
  delay=max(delay,rules.crawl_delay(USER_AGENT) or 0);rate=rules.request_rate(USER_AGENT)
  if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:raise ValueError('robots interval too large')
 result=[]
 for category in SOURCES:
  time.sleep(delay);url=BASE+category+'.htm';entries=parse_index(fetch(url,1_000_000),category)
  result.append({'source_key':'sdu-cs-'+category,'source_url':url,'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':entries})
 return result

def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 snapshots=collect()
 if '--preview' in sys.argv:print(json.dumps(snapshots,ensure_ascii=False));return
 for snapshot in snapshots:database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=snapshot,merge_duplicates=True)
 print(f'SDU: refreshed {sum(len(x["entries"]) for x in snapshots)} faculty in {len(snapshots)} categories; admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('SDU faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
