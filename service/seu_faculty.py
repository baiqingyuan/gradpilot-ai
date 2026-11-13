"""Collect SEU's official faculty-by-research directory, preserving its grouping."""
import json,os,re,sys,time
from datetime import datetime,timezone
from html.parser import HTMLParser
from urllib import error,robotparser
from urllib.parse import urlsplit
try:
 from service.monitor import fetch,database_call,database_url,USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch,database_call,database_url,USER_AGENT
INDEX='https://cse.seu.edu.cn/49356/list.htm'
KEY='seu-faculty-by-research'
GROUPS=('网络计算','数据科学','机器学习与知识工程','智能系统与应用','计算机软件与理论','影像科学与图像处理')
class Directory(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.depth=0;self.root=None;self.roots=0;self.heading=None;self.headings=[];self.group=None;self.card=None;self.current=None;self.cards=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='div':
   self.depth+=1
   if a.get('id')=='wp_content_w6_0':self.root=self.depth;self.roots+=1
  if self.root is None:return
  if tag=='h2':self.heading=[]
  if tag=='p' and 'ry-xm' in a.get('class','').split():
   if self.card is not None:raise ValueError('nested faculty name')
   self.card=True;self.current={'text':[],'links':[],'group':self.group}
  if self.card and tag=='a':self.current['links'].append(a.get('href',''))
 def handle_data(self,data):
  if self.heading is not None:self.heading.append(data)
  if self.card:self.current['text'].append(data)
 def handle_endtag(self,tag):
  if tag=='h2' and self.heading is not None:self.group=''.join(self.heading).strip();self.headings.append(self.group);self.heading=None
  if tag=='p' and self.card:self.cards.append(self.current);self.card=None;self.current=None
  if tag=='div':
   if self.root==self.depth:self.root=None
   self.depth-=1
def parse_index(body):
 if len(body)>1_000_000:raise ValueError('directory too large')
 p=Directory();p.feed(body.decode('utf-8-sig'));p.close()
 if p.roots!=1 or tuple(p.headings)!=GROUPS or not 100<=len(p.cards)<=250:raise ValueError('unexpected directory structure or groups')
 entries=[];seen=set();counts={g:0 for g in GROUPS}
 for card in p.cards:
  group=card['group'];label=' '.join(''.join(card['text']).split());name=re.sub(r'\s+','',label) if re.search(r'[\u4e00-\u9fff]',label) else label
  if not re.fullmatch(r'[\u4e00-\u9fff·A-Za-z .-]{2,60}',name) or group not in counts or len(card['links'])!=1:raise ValueError('unexpected faculty name or links')
  url=card['links'][0];u=urlsplit(url)
  if u.scheme=='https' and u.hostname in ('cs.seu.edu.cn','cse.seu.edu.cn') and not u.username and not u.password and not u.port and not u.query and not u.fragment and (re.fullmatch(r'/[A-Za-z0-9_-]+/main\.htm',u.path) or re.fullmatch(r'/\d{4}/\d{4}/c\d+a\d+/page\.(htm|psp)',u.path)):profile=url
  elif u.scheme=='http' and u.hostname=='8.149.133.61' and u.path in ('/xgeng/','/hxue/','/zhangml/') and not u.username and not u.password and not u.port and not u.query and not u.fragment:profile=INDEX
  else:raise ValueError('unrecognized profile link')
  identity=(name,profile,group)
  if identity in seen:raise ValueError('duplicate faculty association')
  seen.add(identity);counts[group]+=1;entries.append({'name':name,'profile_url':profile,'direction':group,'role':'','source_group':'官网按研究方向分类'})
 if any(count<5 for count in counts.values()):raise ValueError('unexpectedly small research group')
 return entries
def collect():
 try:body=fetch('https://cse.seu.edu.cn/robots.txt',200000).decode('utf-8',errors='replace')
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
 time.sleep(delay);return parse_index(fetch(INDEX))
def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 snapshot={'source_key':KEY,'source_url':INDEX,'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':collect()}
 if '--preview' in sys.argv:print(json.dumps(snapshot,ensure_ascii=False));return
 database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=snapshot,merge_duplicates=True)
 print(f'SEU: refreshed {len(snapshot["entries"])} faculty-direction associations; admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('SEU faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
