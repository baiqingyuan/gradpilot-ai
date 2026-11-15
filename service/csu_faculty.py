"""Collect CSU's computing faculty directory, excluding administrative offices."""
import json, os, re, sys, time
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib import error, robotparser
from urllib.parse import urlsplit
try:
 from service.monitor import fetch, database_call, database_url, USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch, database_call, database_url, USER_AGENT
INDEX='https://cse.csu.edu.cn/szdw/jsml.htm'
KEY='csu-computing-directory'
DEPARTMENTS=('计算机科学系','软件工程系','数据科学与工程系','网络空间安全系','计算机基础教学中心','教学实验中心')
LETTERS=tuple('ACDFGHJKLMNPQRSTWXYZ')
RANKS={'','教授','副教授','讲师','特聘教授','特聘副教授','工程师','副研究员','助理研究员'}
class Directory(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.depth=0;self.root=None;self.roots=0;self.current=None;self.rows=[];self.heading=None;self.headers=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs);classes=a.get('class','').split()
  if tag=='div':
   self.depth+=1
   if 'teachers-name' in classes:self.root=self.depth;self.roots+=1
   if 'teachers-select' in classes:self.heading=[]
  if tag=='a' and self.root is not None:
   if self.current is not None or not all(k in a for k in ('href','dept','title','type')):raise ValueError('unexpected teacher attributes')
   self.current={'name':[],'url':a['href'],'dept':a['dept'].strip(),'rank':a['title'].strip(),'type':a['type'].strip()}
 def handle_data(self,data):
  if self.current is not None:self.current['name'].append(data)
  if self.heading is not None:self.heading.append(data)
 def handle_endtag(self,tag):
  if tag=='a' and self.current is not None:
   self.current['name']=' '.join(''.join(self.current['name']).split());self.rows.append(self.current);self.current=None
  if tag=='div':
   if self.heading is not None:self.headers.append(''.join(self.heading).strip());self.heading=None
   if self.root==self.depth:self.root=None
   self.depth-=1

def profile_url(value):
 u=urlsplit(value)
 if u.username or u.password or u.port or u.query or u.fragment:raise ValueError('unexpected profile components')
 if value==INDEX:return INDEX
 if u.hostname!='faculty.csu.edu.cn' or not re.fullmatch(r'/[A-Za-z0-9_~%./-]+',u.path):raise ValueError('unexpected faculty link')
 if u.scheme=='http':return INDEX
 if u.scheme=='https':return value
 raise ValueError('unsafe profile scheme')

def parse_directory(body):
 if len(body)>1_000_000:raise ValueError('directory too large')
 p=Directory();p.feed(body.decode('utf-8-sig'));p.close()
 if tuple(p.headers)!=LETTERS or p.roots!=len(LETTERS) or p.root is not None or p.current is not None or not 100<=len(p.rows)<=250:raise ValueError('unexpected alphabetic directory layout')
 rows=[];seen=set();counts={d:0 for d in DEPARTMENTS}
 for row in p.rows:
  name=row['name'];dept=row['dept']
  if not re.fullmatch(r'[\u4e00-\u9fff·]{2,15}',name) or name in seen:raise ValueError('invalid or duplicate name')
  seen.add(name)
  if dept in ('综合办','业务办','学工办',''):continue
  if dept not in DEPARTMENTS and dept!='计算机与科学系':raise ValueError('unknown academic department')
  rank=row['rank']
  # A reviewed source-data error: a person's name is in this title attribute.
  if (name,rank)==('李钦松','许宁'):rank='职称待核实'
  elif rank not in RANKS:raise ValueError('unrecognized title attribute')
  if row['type'] not in ('','硕导','博导'):raise ValueError('unrecognized supervisor filter attribute')
  label={'':'','硕导':'硕士生导师（官网筛选标注）','博导':'博士生导师（官网筛选标注）'}[row['type']]
  group=dept if dept in DEPARTMENTS else dept+'（官网原文）'
  rows.append({'name':name,'profile_url':profile_url(row['url']),'direction':'','role':'；'.join(x for x in (rank,label) if x),'source_group':group})
  if dept in counts:counts[dept]+=1
 if not 100<=len(rows)<=220 or any(c<5 for c in counts.values()):raise ValueError('incomplete academic directory')
 return rows

def collect():
 try:body=fetch('https://cse.csu.edu.cn/robots.txt',200000).decode('utf8',errors='replace')
 except error.HTTPError as e:
  if e.code!=404:raise
  rules=None
 else:rules=robotparser.RobotFileParser();rules.parse(body.splitlines())
 delay=5.0
 if rules:
  if not rules.can_fetch(USER_AGENT,INDEX):raise ValueError('robots disallows directory')
  delay=max(delay,rules.crawl_delay(USER_AGENT) or 0);rate=rules.request_rate(USER_AGENT)
  if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:raise ValueError('robots interval exceeds supported limit')
 time.sleep(delay);return parse_directory(fetch(INDEX))

def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 entries=collect();snapshot={'source_key':KEY,'source_url':INDEX,'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':entries}
 if '--preview' in sys.argv:print(json.dumps(snapshot,ensure_ascii=False,indent=2));return
 database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=snapshot,merge_duplicates=True)
 print(f'CSU: refreshed {len(entries)} academic directory records; admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('CSU faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
