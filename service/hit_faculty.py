"""Collect HIT's two faculty tables; the index does not link personal profiles."""
import json
import os
import re
import sys
import time
from datetime import datetime,timezone
from html.parser import HTMLParser
from urllib import error,robotparser
try:
 from service.monitor import fetch,database_call,database_url,USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch,database_call,database_url,USER_AGENT
INDEX='https://computing.hit.edu.cn/jsml/list.htm'
KEYS={'计算机科学与技术学院':'hit-cs-faculty','国家示范性软件学院':'hit-software-faculty','网络空间安全学院':'hit-cyber-faculty','人工智能学院':'hit-ai-faculty','实验中心':'hit-lab-faculty','智能计算机与应用编辑部':'hit-editor-faculty'}
SECTIONS={'wp_content_w6_0','wp_content_w6_1'}
BOUNDS={'hit-cs-faculty':(55,120),'hit-software-faculty':(25,70),'hit-cyber-faculty':(30,80),'hit-ai-faculty':(55,130),'hit-lab-faculty':(15,50),'hit-editor-faculty':(2,10)}

class Tables(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.depth=0;self.section=None;self.section_depth=None;self.capture=None;self.heading=[];self.current=None;self.row=None;self.cell=None;self.rows={}
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='div':
   self.depth+=1
   if a.get('id') in SECTIONS:
    if self.section is not None:raise ValueError('nested section')
    self.section=a['id'];self.section_depth=self.depth
  if self.section:
   if tag in ('h1','p') and self.row is None and self.capture is None:self.capture=tag;self.heading=[]
   elif tag=='tr':
    if self.row is not None or not self.current:raise ValueError('unexpected row')
    self.row=[]
   elif tag in ('td','th') and self.row is not None:
    if self.cell is not None:raise ValueError('nested cells')
    self.cell={'colspan':a.get('colspan','1'),'text':[]}
 def handle_data(self,data):
  if self.capture is not None:self.heading.append(data)
  if self.cell is not None:self.cell['text'].append(data)
 def handle_endtag(self,tag):
  if self.section and tag==self.capture:
   heading=''.join(self.heading).strip();self.capture=None
   if heading in KEYS:
    if heading in self.rows:raise ValueError('duplicate department')
    self.current=heading;self.rows[heading]=[]
  elif self.section and tag in ('td','th') and self.cell is not None:
   self.row.append(self.cell);self.cell=None
  elif self.section and tag=='tr' and self.row is not None:self.rows[self.current].append(self.row);self.row=None
  if tag=='div':
   if self.section and self.depth==self.section_depth:self.section=None;self.section_depth=None;self.current=None
   self.depth-=1

def parse_index(body):
 if len(body)>1_000_000:raise ValueError('directory too large')
 p=Tables();p.feed(body.decode('utf-8-sig'));p.close()
 if set(p.rows)!=set(KEYS):raise ValueError('directory departments changed')
 result={}
 for title,key in KEYS.items():
  rows=p.rows[title]
  if not 1<=len(rows)<=80:raise ValueError('unexpected number of table rows')
  names=[];seen=set();group='' if title=='智能计算机与应用编辑部' else None;invalid=[];duplicates=[];groups=0
  for row in rows:
   if len(row)==1 and row[0]['colspan'] in ('4','7'):
    label=''.join(row[0]['text']).strip()
    if not label or len(label)>50:raise ValueError('invalid research group')
    group=label;groups+=1;continue
   if len(row)!=4 or group is None or any(c['colspan'] not in (('1','2') if title in ('实验中心','智能计算机与应用编辑部') else ('1',)) for c in row):raise ValueError('unexpected directory row')
   for cell in row:
    name=' '.join(''.join(cell['text']).split())
    if not name:continue
    if not re.fullmatch(r'[\u4e00-\u9fff·]{2,12}(?:\s*[12])?|[A-Z]+(?:\s+[A-Z]+)+',name):invalid.append(name);continue
    if name in seen:duplicates.append(name);continue
    seen.add(name);names.append({'name':name,'profile_url':INDEX,'direction':'','role':'','source_group':group})
  low,high=BOUNDS[key]
  if not low<=len(names)<=high or (invalid and (key!='hit-cs-faculty' or invalid!=['ALI LU**AN'])) or (duplicates and (key!='hit-cyber-faculty' or duplicates!=['姜伟'])):raise ValueError('unexpected faculty data')
  result[key]={'entries':names,'invalid':invalid,'duplicates':duplicates,'groups':groups}
 return result

def collect():
 try:body=fetch('https://computing.hit.edu.cn/robots.txt',200000).decode('utf-8',errors='replace')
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
 batches=collect();retrieved=datetime.now(timezone.utc).isoformat()
 for source,part in batches.items():
  payload={'source_key':source,'source_url':INDEX,'retrieved_at':retrieved,'entries':part['entries']}
  if '--preview' in sys.argv:print(json.dumps(payload,ensure_ascii=False));continue
  database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=payload,merge_duplicates=True)
  print(f'{source}: refreshed {len(part["entries"])} faculty, {len(part["invalid"])} unparsed and {len(part["duplicates"])} repeated entries')
if __name__=='__main__':
 try:run()
 except Exception as e:print('HIT faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
