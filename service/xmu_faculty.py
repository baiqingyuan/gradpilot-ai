"""Refresh XMU CS faculty categories without collecting contact details."""
import json,os,re,sys,time
from datetime import datetime,timezone
from html.parser import HTMLParser
from urllib import error,robotparser
from urllib.parse import urljoin,urlsplit
try:
 from service.monitor import fetch,database_call,database_url,USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch,database_call,database_url,USER_AGENT
BASE='https://cs.xmu.edu.cn/szll/'
CATEGORIES={'js':'教授','fjs':'副教授','zljs':'助理教授'}
class Directory(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.depth=0;self.card=None;self.current=None;self.capture=None;self.cards=[];self.total=None;self.next=False
 def handle_starttag(self,tag,attrs):
  a=dict(attrs);classes=a.get('class','').split()
  if tag=='div':
   self.depth+=1
   if 'pic-item' in classes:
    if self.card is not None:raise ValueError('nested faculty cards')
    self.card=self.depth;self.current={'links':[],'names':[],'info':[]}
   if self.card is not None and ('sz-name' in classes or 'sz-info' in classes):
    if self.capture is not None:raise ValueError('nested text fields')
    self.capture=(self.depth,'names' if 'sz-name' in classes else 'info',[])
  if self.card is not None and tag=='a':self.current['links'].append(a.get('href',''))
  if tag=='span' and 'p_t' in classes:self.total=[]
  if tag=='a' and 'p_next' in classes:self.next=True
 def handle_data(self,data):
  if self.capture is not None:self.capture[2].append(data)
  if isinstance(self.total,list):self.total.append(data)
 def handle_endtag(self,tag):
  if tag=='div':
   if self.capture is not None and self.capture[0]==self.depth:
    self.current[self.capture[1]].append(' '.join(''.join(self.capture[2]).split()));self.capture=None
   if self.card==self.depth:self.cards.append(self.current);self.card=None;self.current=None
   self.depth-=1
  if tag=='span' and isinstance(self.total,list):self.total=''.join(self.total).strip()
def parse_index(body,category):
 if len(body)>1_000_000:raise ValueError('directory too large')
 p=Directory();p.feed(body.decode('utf-8-sig'));p.close();index=BASE+category+'.htm'
 total=re.fullmatch(r'共\s*(\d+)\s*条',p.total or '')
 if not total or p.next or int(total.group(1))!=len(p.cards) or not 3<=len(p.cards)<=100:raise ValueError('incomplete directory or new pagination')
 entries=[];names=set()
 for card in p.cards:
  if any(len(card[k])!=1 for k in ['names','info','links']):raise ValueError('unexpected faculty card')
  name=card['names'][0];u=urlsplit(urljoin(index,card['links'][0]));host=u.hostname or ''
  if not re.fullmatch(r'[\u4e00-\u9fff·A-Za-z .-]{2,60}',name) or name in names:raise ValueError('unexpected or duplicate name')
  official=u.scheme=='https' and host in ('cs.xmu.edu.cn','informatics.xmu.edu.cn','faculty.xmu.edu.cn') and not u.username and not u.password and not u.port and not u.query and not u.fragment
  profile=u.geturl() if official else index
  match=re.search(r'研究方向\s*[:：]\s*(.+)',card['info'][0]);direction=match.group(1) if match else ''
  if direction and (len(direction)>250 or re.search(r'@|https?://|www\.|电话|手机号|邮箱|联系方式|\d{5,}',direction,re.I)):raise ValueError('unexpected research field')
  names.add(name);entries.append({'name':name,'profile_url':profile,'direction':direction,'role':'','source_group':CATEGORIES[category]})
 return entries
def collect():
 try:body=fetch('https://cs.xmu.edu.cn/robots.txt',200000).decode('utf-8',errors='replace')
 except error.HTTPError as e:
  if e.code!=404:raise
  rules=None
 else:rules=robotparser.RobotFileParser();rules.parse(body.splitlines())
 delay=5.0
 if rules:
  if any(not rules.can_fetch(USER_AGENT,BASE+c+'.htm') for c in CATEGORIES):raise ValueError('robots disallows a directory')
  delay=max(delay,rules.crawl_delay(USER_AGENT) or 0);rate=rules.request_rate(USER_AGENT)
  if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:raise ValueError('robots interval exceeds supported limit')
 result=[]
 for c in CATEGORIES:
  time.sleep(delay);entries=parse_index(fetch(BASE+c+'.htm'),c)
  result.append({'source_key':'xmu-cs-'+c,'source_url':BASE+c+'.htm','retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':entries})
 return result
def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 snapshots=collect()
 if '--preview' in sys.argv:print(json.dumps(snapshots,ensure_ascii=False));return
 for s in snapshots:database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=s,merge_duplicates=True)
 print(f'XMU: refreshed {sum(len(s["entries"]) for s in snapshots)} faculty; admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('XMU faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
