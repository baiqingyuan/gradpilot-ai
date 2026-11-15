"""Collect SUSTech CSE's Chinese full-time faculty column, preserving official names/titles."""
import json, os, re, sys, time
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib import error, robotparser
from urllib.parse import urljoin,urlsplit,parse_qs
try:
 from service.monitor import fetch,database_call,database_url,USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch,database_call,database_url,USER_AGENT
INDEX='https://cse.sustech.edu.cn/faculty/full-time-faculty/'
KEY='sustech-cse-full-time'
def page_url(page):
 if not isinstance(page,int) or isinstance(page,bool) or not 1<=page<=10:raise ValueError('page out of bounds')
 return INDEX if page==1 else INDEX+'?page='+str(page)

class Directory(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.depth=0;self.root=None;self.roots=0;self.pager=None;self.pagers=0;self.card=None;self.rows=[];self.capture=None;self.paragraph=None;self.page_link=None;self.page_links=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs);classes=a.get('class','').split()
  if tag=='div':
   self.depth+=1
   if 'teacherlist' in classes:self.root=self.depth;self.roots+=1
   if 'pages' in classes:self.pager=self.depth;self.pagers+=1
  if self.root is not None:
   if tag=='li':
    if self.card is not None:raise ValueError('nested faculty row')
    self.card={'names':[],'links':[],'roles':[]}
   if self.card is not None:
    if tag=='a':self.card['links'].append(a.get('href',''))
    if tag=='h3' and 't-name' in classes:self.capture=[]
    if tag=='p':self.paragraph=[]
  if self.pager is not None and tag=='a':self.page_link={'url':a.get('href',''),'text':[],'active':'active' in classes,'next':'next' in classes}
 def handle_data(self,data):
  if self.capture is not None:self.capture.append(data)
  if self.paragraph is not None:self.paragraph.append(data)
  if self.page_link is not None:self.page_link['text'].append(data)
 def handle_endtag(self,tag):
  if tag=='h3' and self.capture is not None:self.card['names'].append(' '.join(''.join(self.capture).split()));self.capture=None
  if tag=='p' and self.paragraph is not None:
   text=' '.join(''.join(self.paragraph).split())
   if text.startswith('职位'):self.card['roles'].append(text[2:].strip())
   self.paragraph=None
  if tag=='li' and self.card is not None:self.rows.append(self.card);self.card=None
  if tag=='a' and self.page_link is not None:
   self.page_link['text']=' '.join(''.join(self.page_link['text']).split());self.page_links.append(self.page_link);self.page_link=None
  if tag=='div':
   if self.root==self.depth:self.root=None
   if self.pager==self.depth:self.pager=None
   self.depth-=1

def profile_url(raw):
 url=urljoin(INDEX,raw.strip());u=urlsplit(url)
 if u.username or u.password or u.port or u.fragment:raise ValueError('unexpected profile components')
 if u.scheme not in ('http','https') or not u.hostname:raise ValueError('invalid profile scheme')
 if u.scheme=='https' and u.hostname=='cse.sustech.edu.cn' and not u.query and re.fullmatch(r'/faculty/(?:\d+\.html|~[A-Za-z0-9_-]+/?)',u.path):return url
 if u.scheme=='https' and u.hostname=='faculty.sustech.edu.cn':
  q=parse_qs(u.query,keep_blank_values=True)
  if u.path=='/' and set(q)<=set(('tagid','go','iscss','snapid','orderby')) and 'tagid' in q and all(len(v)==1 and re.fullmatch(r'[A-Za-z0-9_-]{1,60}',v[0]) for v in q.values()):return url
  if not u.query and re.fullmatch(r'/[A-Za-z0-9_./-]+',u.path):return url
 # School-linked external websites are not presented as verified school profiles.
 return INDEX

def parse_page(body,page):
 if len(body)>1_000_000:raise ValueError('directory page too large')
 p=Directory();p.feed(body.decode('utf-8-sig'));p.close()
 if p.roots!=1 or p.pagers!=1 or p.root is not None or p.card is not None:raise ValueError('unexpected directory layout')
 numeric=[x for x in p.page_links if x['text'].isdigit()];numbers=[int(x['text']) for x in numeric]
 if not numbers or sorted(numbers)!=list(range(1,max(numbers)+1)) or not 1<=page<=max(numbers)<=10:raise ValueError('unrecognized pagination')
 pages=max(numbers)
 if [int(x['text']) for x in numeric if x['active']]!=[page] or (page<pages and len(p.rows)!=15) or not 1<=len(p.rows)<=15:raise ValueError('incomplete directory page')
 for link in numeric:
  u=urlsplit(urljoin(INDEX,link['url']))
  if u.scheme!='https' or u.netloc!='cse.sustech.edu.cn' or u.path!='/faculty/full-time-faculty/' or u.fragment or parse_qs(u.query)!={'page':[link['text']]}:raise ValueError('unexpected page link')
 next_links=[x for x in p.page_links if x['next']]
 if len(next_links)!=(1 if page<pages else 0):raise ValueError('missing or extra next page')
 if next_links and urljoin(INDEX,next_links[0]['url'])!=page_url(page+1):raise ValueError('unexpected next-page URL')
 rows=[]
 for r in p.rows:
  if any(len(r[k])!=1 for k in ('names','links','roles')):raise ValueError('missing faculty name, title or link')
  name=r['names'][0];rank=r['roles'][0]
  if not 2<=len(name)<=60 or not all(c.isalpha() or c in " ·.,，'-" for c in name) or len(rank)>100 or re.search(r'@|https?://|邮箱|电话',rank):raise ValueError('unexpected faculty label')
  rows.append({'name':name,'profile_url':profile_url(r['links'][0]),'direction':'','role':rank,'source_group':'官网全职教师栏目'})
 return rows,pages

def collect():
 try:body=fetch('https://cse.sustech.edu.cn/robots.txt',200000).decode('utf8',errors='replace')
 except error.HTTPError as e:
  if e.code!=404:raise
  rules=None
 else:rules=robotparser.RobotFileParser();rules.parse(body.splitlines())
 delay=5.0
 if rules:
  delay=max(delay,rules.crawl_delay(USER_AGENT) or 0);rate=rules.request_rate(USER_AGENT)
  if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:raise ValueError('robots interval exceeds supported limit')
 rows=[];seen=set();page=1;pages=1
 while page<=pages:
  url=page_url(page)
  if rules and not rules.can_fetch(USER_AGENT,url):raise ValueError('robots disallows directory page')
  time.sleep(delay);batch,total_pages=parse_page(fetch(url),page)
  if page>1 and total_pages!=pages:raise ValueError('page count changed during collection')
  pages=total_pages
  for r in batch:
   if r['name'] in seen:raise ValueError('duplicate faculty name across pages')
   seen.add(r['name']);rows.append(r)
  page+=1
 return rows

def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 entries=collect();snapshot={'source_key':KEY,'source_url':INDEX,'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':entries}
 if '--preview' in sys.argv:print(json.dumps(snapshot,ensure_ascii=False,indent=2));return
 database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=snapshot,merge_duplicates=True)
 print(f'SUSTech CSE: refreshed {len(entries)} full-time directory records; research fields and admissions require verification')
if __name__=='__main__':
 try:run()
 except Exception as e:print('SUSTech faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
