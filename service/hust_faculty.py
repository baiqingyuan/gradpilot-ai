"""Refresh HUST CS homepage faculty highlights, not the full faculty directory."""
import json, os, re, sys, time
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib import error, robotparser
from urllib.parse import urljoin, urlsplit
try:
 from service.monitor import fetch, database_call, database_url, USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch, database_call, database_url, USER_AGENT

INDEX='https://cs.hust.edu.cn/'
KEY='hust-cs-highlights'

class Highlights(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.depth=0;self.root=None;self.card=None;self.current=None;self.capture=None;self.cards=[];self.roots=0
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='div':
   self.depth+=1
   if 'bg_xzfc' in a.get('class','').split():
    self.roots+=1;self.root=self.depth
   if self.root is not None and 'swiper-slide' in a.get('class','').split():
    if self.card is not None:raise ValueError('nested faculty cards')
    self.card=self.depth;self.current={'links':[],'titles':[],'paragraphs':[]}
  if self.card is not None:
   if tag=='a':self.current['links'].append(a.get('href',''))
   if tag in ('h6','p'):
    if self.capture is not None:raise ValueError('nested text capture')
    self.capture=(tag,[])
 def handle_data(self,data):
  if self.capture is not None:self.capture[1].append(data)
 def handle_endtag(self,tag):
  if self.capture is not None and tag==self.capture[0]:
   key='titles' if tag=='h6' else 'paragraphs';self.current[key].append(' '.join(''.join(self.capture[1]).split()));self.capture=None
  if tag=='div':
   if self.card==self.depth:self.cards.append(self.current);self.current=None;self.card=None
   if self.root==self.depth:self.root=None
   self.depth-=1

def parse_index(body):
 if len(body)>1_000_000:raise ValueError('page too large')
 p=Highlights();p.feed(body.decode('utf-8-sig'));p.close()
 if p.roots!=1 or not 20<=len(p.cards)<=100:raise ValueError('unexpected highlights section')
 entries=[];names=set();urls=set()
 for card in p.cards:
  if len(card['links'])!=1 or len(card['titles'])!=1 or len(card['paragraphs'])!=1:raise ValueError('unexpected faculty card')
  match=re.fullmatch(r'([\u4e00-\u9fff·]{2,12})教授',card['titles'][0])
  u=urlsplit(urljoin(INDEX,card['links'][0]));direction=re.sub(r'^研究方向\s*[:：]\s*','',card['paragraphs'][0])
  if not match or not card['paragraphs'][0].startswith(('研究方向:','研究方向：')):raise ValueError('unexpected faculty label')
  if u.scheme!='https' or u.hostname!='cs.hust.edu.cn' or u.username or u.password or u.port or u.query or u.fragment or not re.fullmatch(r'/info/1563/\d+\.htm',u.path):raise ValueError('unexpected faculty link')
  url=u.geturl();name=match.group(1)
  if name in names or url in urls:raise ValueError('duplicate faculty')
  if not 2<=len(direction)<=250 or re.search(r'@|https?://|www\.|电话|手机|邮箱|联系方式|\d{5,}',direction,re.I):raise ValueError('invalid research field')
  names.add(name);urls.add(url);entries.append({'name':name,'profile_url':url,'direction':direction,'role':''})
 return entries

def collect():
 try:body=fetch('https://cs.hust.edu.cn/robots.txt',200000).decode('utf-8',errors='replace')
 except error.HTTPError as e:
  if e.code!=404:raise
  rules=None
 else:rules=robotparser.RobotFileParser();rules.parse(body.splitlines())
 delay=5.0
 if rules:
  if not rules.can_fetch(USER_AGENT,INDEX):raise ValueError('robots disallows homepage')
  delay=max(delay,rules.crawl_delay(USER_AGENT) or 0);rate=rules.request_rate(USER_AGENT)
  if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:raise ValueError('robots interval too large')
 time.sleep(delay);return parse_index(fetch(INDEX,1_000_000))

def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 payload={'source_key':KEY,'source_url':INDEX,'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':collect()}
 if '--preview' in sys.argv:print(json.dumps(payload,ensure_ascii=False));return
 database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=payload,merge_duplicates=True)
 print(f'{KEY}: refreshed {len(payload["entries"])} highlighted faculty; admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('HUST faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
