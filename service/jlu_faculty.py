"""Collect JLU CS tenure-track category across validated official pagination."""
import json,os,re,sys,time
from datetime import datetime,timezone
from html.parser import HTMLParser
from urllib import error,robotparser
from urllib.parse import urljoin,urlsplit
try:
 from service.monitor import fetch,database_call,database_url,USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch,database_call,database_url,USER_AGENT
INDEX='https://ccst.jlu.edu.cn/szdw/zpzpjs.htm'
KEY='jlu-cs-tenure-track'
class Page(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.root=False;self.roots=0;self.current=None;self.capture=None;self.cards=[];self.spans=0;self.next_span=None;self.next_links=[];self.total=None
 def handle_starttag(self,tag,attrs):
  a=dict(attrs);classes=a.get('class','').split()
  if tag=='ul' and 'teach-list' in classes:self.root=True;self.roots+=1
  if self.root and tag=='li':
   if self.current is not None:raise ValueError('nested faculty row')
   self.current={'names':[],'fields':[],'links':[]}
  if self.current is not None:
   if tag=='a' and 'name' in classes:self.current['links'].append(a.get('href',''));self.capture=('a','names',[])
   if tag=='p' and 'yjfx' in classes:self.capture=('p','fields',[])
  if tag=='span':
   self.spans+=1
   if 'p_next' in classes:self.next_span=self.spans
   if 'p_t' in classes:self.total=[]
  if tag=='a' and self.next_span is not None:self.next_links.append(a.get('href',''))
 def handle_data(self,data):
  if self.capture is not None:self.capture[2].append(data)
  if isinstance(self.total,list):self.total.append(data)
 def handle_endtag(self,tag):
  if self.capture is not None and self.capture[0]==tag:
   self.current[self.capture[1]].append(' '.join(''.join(self.capture[2]).split()));self.capture=None
  if tag=='li' and self.current is not None:self.cards.append(self.current);self.current=None
  if tag=='ul' and self.root:self.root=False
  if tag=='span':
   if isinstance(self.total,list):self.total=''.join(self.total).strip()
   if self.spans==self.next_span:self.next_span=None
   self.spans-=1
def parse_page(body,url):
 if len(body)>1_000_000:raise ValueError('page too large')
 p=Page();p.feed(body.decode('utf-8-sig'));p.close()
 total=re.fullmatch(r'共\s*(\d+)\s*条',p.total or '')
 if p.roots!=1 or not total or not 5<=int(total.group(1))<=100 or not 1<=len(p.cards)<=20 or len(p.next_links)>1:raise ValueError('unexpected category layout')
 entries=[]
 for card in p.cards:
  if any(len(card[k])!=1 for k in ('names','links','fields')):raise ValueError('incomplete faculty row')
  name=card['names'][0];profile=urljoin(url,card['links'][0]);u=urlsplit(profile)
  if not re.fullmatch(r'[\u4e00-\u9fff·]{2,12}',name):raise ValueError('invalid faculty name')
  if u.scheme!='https' or u.hostname!='ccst.jlu.edu.cn' or u.username or u.password or u.port or u.query or u.fragment or not re.fullmatch(r'/info/1359/\d+\.htm',u.path):raise ValueError('unexpected profile link')
  direction=re.sub(r'^研究方向\s*[:：]\s*','',card['fields'][0])
  if direction==card['fields'][0] or not 2<=len(direction)<=500 or re.search(r'@|https?://|www\.|电话|手机号|邮箱|联系方式|\d{5,}',direction,re.I):raise ValueError('invalid research field')
  entries.append({'name':name,'profile_url':profile,'direction':direction,'role':'','source_group':'准聘长聘教师'})
 next_url=urljoin(url,p.next_links[0]) if p.next_links else None
 if next_url:
  u=urlsplit(next_url)
  if u.scheme!='https' or u.netloc!='ccst.jlu.edu.cn' or u.query or u.fragment or not re.fullmatch(r'/szdw/zpzpjs/\d+\.htm',u.path):raise ValueError('unexpected pagination URL')
 return entries,int(total.group(1)),next_url
def collect():
 try:body=fetch('https://ccst.jlu.edu.cn/robots.txt',200000).decode('utf-8',errors='replace')
 except error.HTTPError as e:
  if e.code!=404:raise
  rules=None
 else:rules=robotparser.RobotFileParser();rules.parse(body.splitlines())
 delay=5.0
 if rules:
  delay=max(delay,rules.crawl_delay(USER_AGENT) or 0);rate=rules.request_rate(USER_AGENT)
  if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:raise ValueError('robots interval too large')
 url=INDEX;visited=set();entries=[];expected=None
 while url:
  if url in visited or len(visited)>=10:raise ValueError('pagination loop or too many pages')
  if rules and not rules.can_fetch(USER_AGENT,url):raise ValueError('robots disallows directory page')
  visited.add(url);time.sleep(delay);rows,total,url=parse_page(fetch(url),url)
  if expected is not None and total!=expected:raise ValueError('directory total changed during collection')
  expected=total;entries.extend(rows)
 if len(entries)!=expected or len({e['name'] for e in entries})!=expected or len({e['profile_url'] for e in entries})!=expected:raise ValueError('missing or duplicate faculty across pages')
 return entries
def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 snapshot={'source_key':KEY,'source_url':INDEX,'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':collect()}
 if '--preview' in sys.argv:print(json.dumps(snapshot,ensure_ascii=False));return
 database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=snapshot,merge_duplicates=True)
 print(f'JLU: refreshed {len(snapshot["entries"])} tenure-track faculty; admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('JLU faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
