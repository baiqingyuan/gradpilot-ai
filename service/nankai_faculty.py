"""Collect the Nankai CS professor directory without contact information."""
import json,os,re,sys,time
from datetime import datetime,timezone
from html.parser import HTMLParser
from urllib import error,robotparser
from urllib.parse import urljoin,urlsplit
try:
 from service.monitor import fetch,database_call,database_url,USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch,database_call,database_url,USER_AGENT
INDEX='https://cc.nankai.edu.cn/13250/list.htm'
KEY='nankai-cs-professors'
ASSOCIATE_INDEX='https://cc.nankai.edu.cn/fjswfyjy/list.htm'
ASSOCIATE_KEY='nankai-cs-associate'
class Listing(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.depth=0;self.root=None;self.card=None;self.content=None;self.current=None;self.anchor=None;self.paragraph=None;self.cards=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='div':
   self.depth+=1
   if a.get('id')=='wp_news_w440':
    if self.root is not None or self.cards:raise ValueError('duplicate directory')
    self.root=self.depth
   if self.root is not None and 'img-card' in a.get('class','').split():
    if self.card is not None:raise ValueError('nested cards')
    self.card=self.depth;self.current={'links':[],'paragraphs':[]}
   if self.card is not None and 'img-content' in a.get('class','').split():self.content=self.depth
  if self.content is not None and tag=='a':
   if self.anchor is not None:raise ValueError('nested links')
   self.anchor=[a.get('href',''),[]]
  elif self.content is not None and tag=='p':
   if self.paragraph is not None:raise ValueError('nested paragraph')
   self.paragraph=[]
 def handle_data(self,data):
  if self.anchor is not None:self.anchor[1].append(data)
  if self.paragraph is not None:self.paragraph.append(data)
 def handle_endtag(self,tag):
  if tag=='a' and self.anchor is not None:
   self.current['links'].append(self.anchor);self.anchor=None
  elif tag=='p' and self.paragraph is not None:
   self.current['paragraphs'].append(' '.join(''.join(self.paragraph).split()));self.paragraph=None
  if tag=='div':
   if self.content==self.depth:self.content=None
   if self.card==self.depth:self.cards.append(self.current);self.current=None;self.card=None
   if self.root==self.depth:self.root=None
   self.depth-=1

def parse_index(body,index=INDEX,associate=False):
 if len(body)>1_000_000:raise ValueError('directory too large')
 p=Listing();p.feed(body.decode('utf-8-sig'));p.close()
 if not 40<=len(p.cards)<=90:raise ValueError('unexpected directory size')
 entries=[];names=set();urls=set()
 for card in p.cards:
  if len(card['links'])!=1:raise ValueError('unexpected profile links')
  href,text=card['links'][0];label=''.join(''.join(text).split())
  roles='(?:副教授|副研究员)' if associate else '(?:讲座教授|教授|研究员)'
  match=re.fullmatch(r'([\u4e00-\u9fff·]{2,12}(?:（[\u4e00-\u9fff]{1,4}）)?)'+roles,label)
  if not match:raise ValueError('unexpected faculty label')
  name=match.group(1);url=urljoin(index,href);u=urlsplit(url)
  column='13620' if associate else '13619'
  if associate and u.scheme=='http' and u.hostname=='cc-backend.nankai.edu.cn' and not u.username and not u.password and not u.port and not u.query and not u.fragment and re.fullmatch(r'/teachers/introduce/[a-z0-9_-]+',u.path):url=index
  elif u.scheme!='https' or u.hostname!='cc.nankai.edu.cn' or u.username or u.password or u.port or u.query or u.fragment or not re.fullmatch(r'/\d{4}/\d{4}/c'+column+r'a\d+/page\.htm',u.path):raise ValueError('unrecognized profile URL')
  if name in names or (url!=index and url in urls):raise ValueError('duplicate faculty record')
  names.add(name);urls.add(url)
  paragraphs=[x for x in card['paragraphs'] if x];direction=paragraphs[-1] if paragraphs else ''
  if associate and direction=='党政管理':continue
  if not 2<=len(direction)<=250 or re.search(r'@|https?://|www\.|电话|手机|邮箱|联系方式|\d{5,}',direction,re.I):direction=''
  entries.append({'name':name,'profile_url':url,'direction':direction,'role':''})
 if sum(bool(x['direction']) for x in entries)<len(entries)//2:raise ValueError('too few research fields')
 return entries

def collect(index=INDEX,associate=False):
 try:body=fetch('https://cc.nankai.edu.cn/robots.txt',200000).decode('utf-8',errors='replace')
 except error.HTTPError as e:
  if e.code!=404:raise
  rules=None
 else:rules=robotparser.RobotFileParser();rules.parse(body.splitlines())
 delay=5.0
 if rules:
  if not rules.can_fetch(USER_AGENT,index):raise ValueError('robots disallows directory')
  delay=max(delay,rules.crawl_delay(USER_AGENT) or 0);rate=rules.request_rate(USER_AGENT)
  if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:raise ValueError('robots request interval exceeds supported limit')
 time.sleep(delay);return parse_index(fetch(index),index,associate)

def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 index,key_name=(ASSOCIATE_INDEX,ASSOCIATE_KEY) if '--associate' in sys.argv else (INDEX,KEY)
 payload={'source_key':key_name,'source_url':index,'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':collect(index,index==ASSOCIATE_INDEX)}
 if '--preview' in sys.argv:print(json.dumps(payload,ensure_ascii=False));return
 database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=payload,merge_duplicates=True)
 print(f'{key_name}: refreshed {len(payload["entries"])} faculty; admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('Nankai faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
