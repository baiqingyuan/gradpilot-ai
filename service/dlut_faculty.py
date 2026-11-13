"""Collect DLUT's plain-text faculty roster with strict reviewed spacing/counts."""
import json,os,re,sys,time
from datetime import datetime,timezone
from html.parser import HTMLParser
from urllib import error,robotparser
try:
 from service.monitor import fetch,database_call,database_url,USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch,database_call,database_url,USER_AGENT
INDEX='https://cs.dlut.edu.cn/szdw/jsml.htm'
KEY='dlut-cs-roster'
COUNTS={'软件与理论研究所':13,'系统结构研究所':18,'应用技术研究所':16}
class Roster(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.depth=0;self.root=None;self.roots=0;self.paragraph=None;self.rows=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='div':
   self.depth+=1
   if a.get('id')=='vsb_content_1625':self.root=self.depth;self.roots+=1
  if self.root is not None and tag=='p':
   if self.paragraph is not None:raise ValueError('nested roster paragraph')
   self.paragraph=[]
 def handle_data(self,data):
  if self.paragraph is not None:self.paragraph.append(data)
 def handle_endtag(self,tag):
  if tag=='p' and self.paragraph is not None:self.rows.append(''.join(self.paragraph).strip());self.paragraph=None
  if tag=='div':
   if self.root==self.depth:self.root=None
   self.depth-=1
def parse_index(body):
 if len(body)>1_000_000:raise ValueError('page too large')
 p=Roster();p.feed(body.decode('utf-8-sig'));p.close()
 if p.roots!=1:raise ValueError('unexpected roster root')
 entries=[];group=None;groups=[];names=set();counts={k:0 for k in COUNTS}
 for text in p.rows:
  if not text:continue
  if text in COUNTS:group=text;groups.append(group);continue
  if group is None:raise ValueError('faculty before reviewed heading')
  # Reviewed page: names are separated by >=6 whitespace characters;
  # internal name padding uses <=4. Counts are locked to detect layout drift.
  for item in re.split(r'\s{6,}',text):
   name=re.sub(r'\s+','',item)
   if not re.fullmatch(r'[\u4e00-\u9fff]{2,4}',name) or name in names:raise ValueError('ambiguous or duplicate name')
   names.add(name);counts[group]+=1;entries.append({'name':name,'profile_url':INDEX,'direction':'','role':'','source_group':group})
 if tuple(groups)!=tuple(COUNTS) or counts!=COUNTS:raise ValueError('roster layout or reviewed counts changed; manual review required')
 return entries
def collect():
 try:body=fetch('https://cs.dlut.edu.cn/robots.txt',200000).decode('utf-8',errors='replace')
 except error.HTTPError as e:
  if e.code!=404:raise
  rules=None
 else:rules=robotparser.RobotFileParser();rules.parse(body.splitlines())
 delay=5.0
 if rules:
  if not rules.can_fetch(USER_AGENT,INDEX):raise ValueError('robots disallows roster')
  delay=max(delay,rules.crawl_delay(USER_AGENT) or 0);rate=rules.request_rate(USER_AGENT)
  if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:raise ValueError('robots interval exceeds supported limit')
 time.sleep(delay);return parse_index(fetch(INDEX))
def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 snapshot={'source_key':KEY,'source_url':INDEX,'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':collect()}
 if '--preview' in sys.argv:print(json.dumps(snapshot,ensure_ascii=False));return
 database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=snapshot,merge_duplicates=True)
 print(f'DLUT: refreshed {len(snapshot["entries"])} roster records; research and admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('DLUT faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
