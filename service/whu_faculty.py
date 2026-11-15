"""Collect WHU's four official CS faculty groups, without following profile links."""
import json, os, re, sys, time
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib import error, robotparser
from urllib.parse import urljoin, urlsplit
try:
 from service.monitor import fetch, database_call, database_url, USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch, database_call, database_url, USER_AGENT

INDEX='https://cs.whu.edu.cn/szdw/zrjs.htm'
KEY='whu-cs-faculty'
GROUPS=('计算机科学系','软件工程系','智能科学系','公共课教学中心')
CATEGORIES=('正高级教师','副高级教师','中级教师')

class Directory(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True)
  self.heading=None; self.group=None; self.category=None; self.groups=[]; self.categories=[]
  self.in_list=False; self.lists=0; self.card=None; self.field=None; self.cards=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs); classes=a.get('class','').split()
  if tag=='h3' and 'teacher-column' in classes:self.heading=('group',[])
  if tag=='h4' and self.group:self.heading=('category',[])
  if tag=='ul' and 'li-xinxi' in classes:
   if self.in_list:raise ValueError('nested faculty lists')
   self.in_list=True; self.lists+=1
  if not self.in_list:return
  if tag=='li':
   if self.card is not None:raise ValueError('nested faculty card')
   self.card={'group':self.group,'category':self.category,'fields':{},'links':[]}
  if self.card is not None:
   if tag=='div':
    for c in ('name','zhichen','research'):
     if c in classes:
      if c in self.card['fields']:raise ValueError('repeated card field')
      self.card['fields'][c]=[];self.field=c
   if tag=='a':
    if self.field!='name':raise ValueError('unexpected link in faculty card')
    self.card['links'].append(a.get('href',''))
 def handle_data(self,data):
  if self.heading:self.heading[1].append(data)
  if self.card is not None and self.field:self.card['fields'][self.field].append(data)
 def handle_endtag(self,tag):
  if self.heading and tag==('h3' if self.heading[0]=='group' else 'h4'):
   kind,parts=self.heading;value=' '.join(''.join(parts).split());self.heading=None
   if kind=='group':self.group=value;self.category=None;self.groups.append(value)
   else:self.category=value;self.categories.append((self.group,value))
  if tag=='div':self.field=None
  if tag=='li' and self.card is not None:self.cards.append(self.card);self.card=None;self.field=None
  if tag=='ul':self.in_list=False

def profile_link(raw):
 url=urljoin(INDEX,raw);u=urlsplit(url)
 if u.username or u.password or u.port or u.query or u.fragment:raise ValueError('unexpected profile URL components')
 if u.scheme=='https' and ((u.hostname=='cs.whu.edu.cn' and re.fullmatch(r'/info/1019/\d+\.htm',u.path)) or (u.hostname=='jszy.whu.edu.cn' and re.fullmatch(r'/[A-Za-z0-9_~%./-]+',u.path))):return url
 # These links occur in the source, but are not fetched or promoted to verified HTTPS profiles.
 if (u.scheme=='http' and u.hostname=='jszy.whu.edu.cn' and re.fullmatch(r'/[A-Za-z0-9_~%./-]+',u.path)) or url in ('http://icslab.whu.edu.cn/','http://liqingan.cn/','https://xiaoyuanxie.github.io/'):return INDEX
 raise ValueError('unrecognized profile link')

def parse_index(body):
 if len(body)>1_000_000:raise ValueError('directory too large')
 p=Directory();p.feed(body.decode('utf-8-sig'));p.close()
 if tuple(p.groups)!=GROUPS or p.categories!=[(g,c) for g in GROUPS for c in CATEGORIES] or p.lists!=12 or p.in_list or p.card is not None or not 100<=len(p.cards)<=250:raise ValueError('unexpected faculty groups, categories or count')
 rows=[];seen=set();counts={g:0 for g in GROUPS}
 for card in p.cards:
  if set(card['fields'])!={'name','zhichen','research'} or len(card['links'])!=1:raise ValueError('missing faculty field or link')
  f={k:' '.join(''.join(v).split()) for k,v in card['fields'].items()}
  if not re.fullmatch(r'[\u4e00-\u9fff·（）A-Za-z .-]{2,60}',f['name']) or not f['zhichen'] or len(f['zhichen'])>30 or len(f['research'])>1000:raise ValueError('unexpected faculty field')
  identity=(f['name'],card['group'])
  if identity in seen:raise ValueError('duplicate faculty within group')
  seen.add(identity);counts[card['group']]+=1
  rows.append({'name':f['name'],'profile_url':profile_link(card['links'][0]),'direction':f['research'],'role':f['zhichen'],'source_group':card['group']+' · '+card['category']})
 if any(n<5 for n in counts.values()):raise ValueError('unexpectedly small faculty group')
 return rows

def collect():
 try:body=fetch('https://cs.whu.edu.cn/robots.txt',200000).decode('utf8',errors='replace')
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
 entries=collect();snapshot={'source_key':KEY,'source_url':INDEX,'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':entries}
 if '--preview' in sys.argv:print(json.dumps(snapshot,ensure_ascii=False));return
 database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=snapshot,merge_duplicates=True)
 print(f'WHU: refreshed {len(entries)} faculty records; admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('WHU faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
