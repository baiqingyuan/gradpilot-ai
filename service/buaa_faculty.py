"""Refresh vetted BUAA CS faculty directory records without executing page scripts."""
import json
import os
import re
import sys
import time
from datetime import datetime,timezone
from urllib import error,robotparser
from urllib.parse import urljoin,urlsplit
try:
 from service.monitor import fetch,database_call,database_url,USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch,database_call,database_url,USER_AGENT
INDEX='https://scse.buaa.edu.cn/szdw/qtjs.htm'
KEY='buaa-cs-faculty-v2'
DIRECTION=re.compile(r'研究方向(?:主要为|主要是|为|是|：|:)\s*([^。；;…\n]{2,120})。')

def parse_index(body):
 html=body.decode('utf-8-sig');matches=list(re.finditer(r'\bvar\s+ret\s*=\s*',html))
 if len(matches)!=1:raise ValueError('faculty data block missing or ambiguous')
 items,_=json.JSONDecoder().raw_decode(html[matches[0].end():])
 if not isinstance(items,list) or not 120<=len(items)<=250:raise ValueError('unexpected directory size')
 records=[];seen=set();skipped=0
 for item in items:
  if not isinstance(item,dict) or item.get('treename')!='全体教师':raise ValueError('unexpected faculty record')
  name=item.get('title');href=item.get('url');summary=item.get('showAbstract','')
  if not isinstance(name,str) or not re.fullmatch(r'[\u4e00-\u9fff·]{2,12}',name) or not isinstance(href,str) or not isinstance(summary,str):raise ValueError('invalid faculty record')
  if href=='javascript::':url=INDEX;skipped+=1
  else:
   url=urljoin(INDEX,href);u=urlsplit(url)
   if u.scheme!='https' or u.hostname!='scse.buaa.edu.cn' or not re.fullmatch(r'/info/(?:1131|1026)/\d+\.htm',u.path) or u.query or u.fragment:raise ValueError('unrecognized faculty profile')
  identity=(name,url)
  if identity in seen or (url!=INDEX and any(x[1]==url for x in seen)):raise ValueError('duplicate faculty profile')
  seen.add(identity);direction='';m=DIRECTION.search(summary)
  if m:
   candidate=' '.join(m[1].split())
   if not re.search(r'@|https?://|研究方向|联系方式|电子邮件|[<>]',candidate,re.I):direction=candidate
  records.append({'name':name,'profile_url':url,'direction':direction,'role':''})
 if len(records)!=len(items) or not 80<=len(records)-skipped<=200 or skipped>len(items)//2:raise ValueError('incomplete faculty index')
 return records

def collect():
 try:body=fetch('https://scse.buaa.edu.cn/robots.txt',200000).decode('utf-8',errors='replace')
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
 print(f'{KEY}: refreshed {len(records)} faculty; incomplete directions and admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('BUAA faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
