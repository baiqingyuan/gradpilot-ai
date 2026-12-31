"""Collect all pages of XJTU's published computing faculty-homepage directory."""
import json, math, os, re, sys, time
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib import error, robotparser
from urllib.parse import urlsplit
try:
 from service.monitor import fetch, database_call, database_url, USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch, database_call, database_url, USER_AGENT

INDEX='https://faculty.xjtu.edu.cn/units_teacher.jsp?id=1025&lang=zh_CN&st=0&urltype=tsites.CollegeTeacherList&wbtreeid=1021'
KEY='xjtu-cs-homepages'
COLLEGE='计算机科学与技术学院'
def page_url(page):
 if not isinstance(page,int) or isinstance(page,bool) or not 1<=page<=40:raise ValueError('page out of bounds')
 return INDEX if page==1 else INDEX+f'&PAGENUM={page}&pageid={page}'

class Directory(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.depth=0;self.root=None;self.roots=0
  self.card=None;self.cards=[];self.field=None;self.paging=None;self.pages=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='div':
   self.depth+=1
   if 'pc_list' in a.get('class','').split():
    if self.root is not None:raise ValueError('nested faculty directory')
    self.root=self.depth;self.roots+=1
  if self.root is None:return
  if tag=='td' and a.get('id')=='fanye':self.paging=[]
  if tag=='li':
   if self.card is not None:raise ValueError('nested faculty card')
   self.card={'names':[],'roles':[],'paragraphs':[],'links':[]}
  if self.card is not None:
   if tag=='a':self.card['links'].append(a.get('href',''))
   if tag in ('h3','h4','p'):
    self.field=(tag,[])
 def handle_data(self,data):
  if self.paging is not None:self.paging.append(data)
  if self.field:self.field[1].append(data)
 def handle_endtag(self,tag):
  if self.field and self.field[0]==tag:
   value=' '.join(''.join(self.field[1]).split())
   self.card[{'h3':'names','h4':'roles','p':'paragraphs'}[tag]].append(value);self.field=None
  if tag=='li' and self.card is not None:self.cards.append(self.card);self.card=None
  if tag=='td' and self.paging is not None:self.pages.append(' '.join(''.join(self.paging).split()));self.paging=None
  if tag=='div':
   if self.root==self.depth:self.root=None
   self.depth-=1

def parse_page(body,page):
 if len(body)>1_000_000:raise ValueError('directory page too large')
 p=Directory();p.feed(body.decode('utf-8-sig'));p.close()
 if p.roots!=1 or p.root is not None or p.card is not None or len(p.pages)!=1:raise ValueError('unexpected directory structure')
 match=re.fullmatch(r'共\s*(\d+)\s*条\s*(\d+)/(\d+)',p.pages[0])
 if not match:raise ValueError('unrecognized pagination')
 total,current,pages=map(int,match.groups())
 if not 1<=total<=240 or current!=page or pages!=math.ceil(total/6) or not 1<=page<=pages:raise ValueError('inconsistent pagination')
 expected=6 if page<pages else total-6*(pages-1)
 if len(p.cards)!=expected:raise ValueError('incomplete faculty page')
 rows=[]
 for c in p.cards:
  if len(c['names'])!=1 or len(c['roles'])!=1 or len(c['paragraphs'])!=2 or c['paragraphs'][0]!=COLLEGE or len(c['links'])!=1:raise ValueError('unexpected faculty card fields')
  name=re.sub(r'\[数字照片\]$','',c['names'][0]).strip();role=c['roles'][0]
  if not re.fullmatch(r'[\u4e00-\u9fff·A-Za-z .-]{2,60}',name) or len(role)>100:raise ValueError('unexpected faculty label')
  url=c['links'][0];u=urlsplit(url)
  if not url:url=INDEX  # The portal sometimes publishes a name with an empty profile href.
  elif u.scheme!='https' or u.hostname not in ('gr.xjtu.edu.cn','faculty.xjtu.edu.cn') or u.username or u.password or u.port or u.query or u.fragment or not re.fullmatch(r'/[A-Za-z0-9_~%./-]+',u.path):raise ValueError('unrecognized official profile')
  # The second paragraph is a truncated biography, not a verified research-field list.
  rows.append({'name':name,'profile_url':url,'direction':'','role':role,'source_group':COLLEGE+'教师主页'})
 return rows,total,pages

def fetch_page(url,delay):
 # Retry the same page once only for transient transport failures, preserving the crawl interval.
 try:return fetch(url)
 except (TimeoutError,ConnectionResetError):pass
 except error.URLError as e:
  if not isinstance(e.reason,(TimeoutError,ConnectionResetError)):raise
 time.sleep(delay)
 return fetch(url)

def collect():
 try:body=fetch('https://faculty.xjtu.edu.cn/robots.txt',200000).decode('utf8',errors='replace')
 except error.HTTPError as e:
  if e.code!=404:raise
  rules=None
 else:rules=robotparser.RobotFileParser();rules.parse(body.splitlines())
 delay=5.0
 if rules:
  delay=max(delay,rules.crawl_delay(USER_AGENT) or 0);rate=rules.request_rate(USER_AGENT)
  if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:raise ValueError('robots interval exceeds supported limit')
 rows=[];seen=set();expected_total=None;expected_pages=None
 for page in range(1,41):
  url=page_url(page)
  if rules and not rules.can_fetch(USER_AGENT,url):raise ValueError('robots disallows directory page')
  time.sleep(delay);batch,total,pages=parse_page(fetch_page(url,delay),page)
  if expected_total is None:expected_total,expected_pages=total,pages
  if (total,pages)!=(expected_total,expected_pages):raise ValueError('directory changed during pagination')
  for row in batch:
   identity=row['profile_url'] if row['profile_url']!=INDEX else (row['name'],INDEX)
   if identity in seen:raise ValueError('duplicate profile across pages')
   seen.add(identity);rows.append(row)
  if page==pages:break
 if len(rows)!=expected_total:raise ValueError('directory total mismatch')
 return rows

def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 entries=collect();snapshot={'source_key':KEY,'source_url':INDEX,'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':entries}
 if '--preview' in sys.argv:print(json.dumps(snapshot,ensure_ascii=False,indent=2));return
 database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=snapshot,merge_duplicates=True)
 print(f'XJTU: refreshed {len(entries)} published faculty homepages; admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('XJTU faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
