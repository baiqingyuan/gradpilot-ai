"""Collect BIT's two official supervisor columns and explicit profile research sections."""
import json, os, re, sys, time
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib import error, robotparser
from urllib.parse import urljoin, urlsplit
try:
 from service.monitor import fetch, database_call, database_url, USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch, database_call, database_url, USER_AGENT

SPECS=(('bit-cs-doctors','bssds','博士生导师'),('bit-cs-masters','sssds','硕士生导师'))
def index_url(column):
 if column not in ('bssds','sssds'):raise ValueError('unknown column')
 return f'https://cs.bit.edu.cn/szdw/jsml/{column}/index.htm'

class Directory(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.depth=0;self.outer=None;self.root=None;self.roots=0;self.header=None;self.headers=[];self.current=None;self.rows=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs);classes=a.get('class','').split()
  if tag=='div':
   self.depth+=1
   if 'sub_033' in classes:self.outer=self.depth
   if 'sub_033a' in classes:self.root=self.depth;self.roots+=1
  if self.outer is not None and tag=='h2':self.header=[]
  if self.root is not None and tag=='a':
   if self.current is not None or 'item' not in classes:raise ValueError('unexpected directory link')
   self.current=[a.get('href',''),[]]
 def handle_data(self,data):
  if self.header is not None:self.header.append(data)
  if self.current is not None:self.current[1].append(data)
 def handle_endtag(self,tag):
  if tag=='h2' and self.header is not None:self.headers.append(' '.join(''.join(self.header).split()));self.header=None
  if tag=='a' and self.current is not None:self.rows.append((self.current[0],' '.join(''.join(self.current[1]).split())));self.current=None
  if tag=='div':
   if self.root==self.depth:self.root=None
   if self.outer==self.depth:self.outer=None
   self.depth-=1

def parse_directory(body,column,label):
 if len(body)>1_000_000:raise ValueError('directory too large')
 p=Directory();p.feed(body.decode('utf-8-sig'));p.close()
 if p.roots!=1 or p.root is not None or p.headers!=[label] or not 40<=len(p.rows)<=160:raise ValueError('unexpected directory layout or count')
 rows=[];names=set();urls=set()
 for raw,name in p.rows:
  url=urljoin(index_url(column),raw);u=urlsplit(url)
  if not re.fullmatch(r'[\u4e00-\u9fff·]{2,12}',name) or name in names or url in urls:raise ValueError('invalid or duplicate faculty name')
  if u.scheme!='https' or u.netloc!='cs.bit.edu.cn' or u.query or u.fragment or not re.fullmatch(r'/szdw/jsml/'+column+r'/[a-f0-9]{32}\.htm',u.path):raise ValueError('unexpected profile URL')
  names.add(name);urls.add(url);rows.append({'name':name,'profile_url':url,'direction':'','role':label+'（官网栏目）','source_group':label+'栏目'})
 return rows

class Profile(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.depth=0;self.root=None;self.roots=0;self.article=None;self.articles=0;self.summary=None;self.paragraph=None
  self.titles=[];self.heading=None;self.headings=[];self.active=False;self.research=[];self.ranks=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs);classes=a.get('class','').split()
  if tag=='meta' and a.get('name')=='ArticleTitle':self.titles.append(a.get('content','').strip())
  if tag=='div':
   self.depth+=1
   if 'sub_034' in classes:self.root=self.depth;self.roots+=1
   if self.root is not None and 'article' in classes and 'right' in classes:self.article=self.depth;self.articles+=1
   if self.root is not None and 'summary' in classes:self.summary=self.depth
  if self.summary is not None and tag=='p':self.paragraph=[]
  if self.article is not None and tag=='h2':self.active=False;self.heading=[]
  if self.active and tag in ('p','li'):self.research.append('\x1e')
  if self.active and tag=='br':self.research.append(' ')
 def handle_data(self,data):
  if self.heading is not None:self.heading.append(data)
  elif self.active:self.research.append(data)
  if self.paragraph is not None:self.paragraph.append(data)
 def handle_endtag(self,tag):
  if tag=='p' and self.paragraph is not None:
   text=' '.join(''.join(self.paragraph).split())
   if re.match(r'^职称\s*[:：]',text):self.ranks.append(re.sub(r'^职称\s*[:：]\s*','',text))
   self.paragraph=None
  if tag=='h2' and self.heading is not None:
   text=' '.join(''.join(self.heading).split());self.headings.append(text);self.active=text in ('科研方向','研究方向');self.heading=None
  if self.active and tag in ('p','li'):self.research.append('\x1e')
  if tag=='div':
   if self.article==self.depth:self.article=None;self.active=False
   if self.summary==self.depth:self.summary=None
   if self.root==self.depth:self.root=None
   self.depth-=1

def parse_profile(body,name):
 if len(body)>1_000_000:raise ValueError('profile too large')
 p=Profile();p.feed(body.decode('utf-8-sig'));p.close()
 if p.roots!=1 or p.articles!=1 or p.root is not None or p.titles!=[name] or sum(h in ('科研方向','研究方向') for h in p.headings)>1 or not p.headings:raise ValueError('unexpected profile identity or layout')
 paragraphs=[' '.join(s.split()) for s in ''.join(p.research).split('\x1e') if s.strip()]
 # Keep explicit scientific paragraphs; contact and link paragraphs are not research fields.
 clean=[s for s in paragraphs if not re.search(r'@|https?://|www\.|电话|邮箱|联系方式|\d{7,}',s,re.I)]
 direction=' '.join(clean)
 if len(direction)>3000 or (paragraphs and not clean):raise ValueError('research section needs review')
 if len(p.ranks)>1 or any(len(r)>30 or re.search(r'@|https?://|电话|邮箱',r) for r in p.ranks):raise ValueError('invalid title field')
 return direction,p.ranks[0] if p.ranks else ''

def rules_and_delay():
 try:body=fetch('https://cs.bit.edu.cn/robots.txt',200000).decode('utf8',errors='replace')
 except error.HTTPError as e:
  if e.code!=404:raise
  rules=None
 else:rules=robotparser.RobotFileParser();rules.parse(body.splitlines())
 delay=5.0
 if rules:
  delay=max(delay,rules.crawl_delay(USER_AGENT) or 0);rate=rules.request_rate(USER_AGENT)
  if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:raise ValueError('robots interval exceeds supported limit')
 return rules,delay

def collect():
 rules,delay=rules_and_delay();snapshots=[]
 def get(url):
  if rules and not rules.can_fetch(USER_AGENT,url):raise ValueError('robots disallows source page')
  time.sleep(delay)
  try:return fetch(url)
  except (TimeoutError,ConnectionResetError):pass
  except error.URLError as e:
   if not isinstance(e.reason,(TimeoutError,ConnectionResetError)):raise
  time.sleep(delay);return fetch(url)
 for key,column,label in SPECS:
  rows=parse_directory(get(index_url(column)),column,label)
  for i,row in enumerate(rows,1):
   try:direction,rank=parse_profile(get(row['profile_url']),row['name'])
   except Exception as exc:raise ValueError(key+' '+row['name']+': '+type(exc).__name__+' '+str(exc)[:100]) from None
   row['direction']=direction
   if rank:row['role']=rank+'；'+row['role']
   if i%10==0 or i==len(rows):print(f'{key}: checked {i}/{len(rows)} profiles',file=sys.stderr,flush=True)
  snapshots.append({'source_key':key,'source_url':index_url(column),'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':rows})
 return snapshots

def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 snapshots=collect()
 if '--preview' in sys.argv:print(json.dumps(snapshots,ensure_ascii=False,indent=2));return
 database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=snapshots,merge_duplicates=True)
 print('BIT: refreshed both official columns; admissions status remains unverified')
if __name__=='__main__':
 try:run()
 except Exception as e:print('BIT faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
