"""Collect NPU computing faculty across six academic-unit directories and all pages."""
import json, math, os, re, sys, time
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib import error, robotparser
from urllib.parse import urljoin, urlsplit, parse_qs
try:
 from service.monitor import fetch, database_call, database_url, USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch, database_call, database_url, USER_AGENT

BASE='https://jsj.nwpu.edu.cn/snew/szdwlist.jsp'
UNITS={1515:'智能计算系统系',1519:'计算机科学与软件系',1523:'计算机信息工程系',1527:'网络与机器人系统系',1685:'计算机基础教学与实验中心',1533:'高性能中心'}
RANKS={'教授','副教授','助理教授','特聘教授','特聘副教授','准聘教授','准聘副教授','准聘助理教授','讲师','研究员','副研究员','助理研究员','工程师','高级工程师','正高级工程师','实验师','高级实验师'}
def page_url(tree,page=1,pages=1):
 if tree not in UNITS or not isinstance(page,int) or isinstance(page,bool) or not 1<=page<=pages<=10:raise ValueError('unknown unit or page')
 return BASE+(f'?urltype=tree.TreeTempUrl&wbtreeid={tree}' if page==1 else f'?a238672t={pages}&a238672p={page}&a238672c=10&urltype=tree.TreeTempUrl&wbtreeid={tree}')

class Directory(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.depth=0;self.root=None;self.roots=0;self.card=None;self.current=None;self.content=None;self.name=None;self.link=False;self.cards=[]
  self.head=None;self.heading=None;self.headings=[];self.pager=None;self.td=None;self.page_text=[];self.next_links=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs);classes=a.get('class','').split()
  if tag=='div':
   self.depth+=1
   if 'cno-head' in classes:self.head=self.depth
   if 'page-yansoft' in classes:self.pager=self.depth
   if 'leader-person' in classes:self.root=self.depth;self.roots+=1
   if self.root is not None and 'leader-box' in classes:
    if self.card is not None:raise ValueError('nested faculty card')
    self.card=self.depth;self.current={'names':[],'text':[],'links':[]}
   if self.card is not None and 'leader-content' in classes:self.content=self.depth
  if self.head is not None and tag=='h3':self.heading=[]
  if self.card is not None:
   if tag=='a':self.current['links'].append(a.get('href','').strip());self.link=True
   if tag=='p' and 'name' in classes:self.name=[]
  if self.pager is not None:
   if tag=='td':self.td=[]
   if tag=='a' and 'Next' in classes:self.next_links.append(a.get('href',''))
 def handle_data(self,data):
  if self.heading is not None:self.heading.append(data)
  if self.name is not None:self.name.append(data)
  elif self.content is not None and not self.link:self.current['text'].append(data)
  if self.td is not None:self.td.append(data)
 def handle_endtag(self,tag):
  if tag=='h3' and self.heading is not None:self.headings.append(' '.join(''.join(self.heading).split()));self.heading=None
  if tag=='p' and self.name is not None:self.current['names'].append(' '.join(''.join(self.name).split()));self.name=None
  if tag=='a':self.link=False
  if tag=='td' and self.td is not None:
   text=' '.join(''.join(self.td).split())
   if text.startswith('共'):self.page_text.append(text)
   self.td=None
  if tag=='div':
   if self.content==self.depth:self.content=None
   if self.card==self.depth:self.cards.append(self.current);self.current=None;self.card=None
   if self.root==self.depth:self.root=None
   if self.pager==self.depth:self.pager=None
   if self.head==self.depth:self.head=None
   self.depth-=1

def profile_url(raw,index):
 if not raw.strip():return index
 url=urljoin(index,raw.strip());u=urlsplit(url)
 if u.username or u.password or u.port or u.query or u.fragment:raise ValueError('unexpected profile components')
 if u.hostname in ('teacher.nwpu.edu.cn','jszy.nwpu.edu.cn') and re.fullmatch(r'/[A-Za-z0-9_~%./-]+',u.path):
  if u.scheme=='https':return url
  if u.scheme=='http':return index
 if u.scheme=='https' and u.hostname=='jsj.nwpu.edu.cn' and re.fullmatch(r'/info/\d+/\d+\.htm',u.path):return url
 raise ValueError('unrecognized official profile link')

def parse_page(body,tree,page):
 if len(body)>1_000_000 or tree not in UNITS:raise ValueError('invalid source page')
 p=Directory();p.feed(body.decode('utf-8-sig'));p.close()
 if p.roots!=1 or p.root is not None or p.card is not None or p.headings!=[UNITS[tree]] or len(p.page_text)!=1:raise ValueError('unexpected faculty directory structure')
 match=re.fullmatch(r'共\s*(\d+)\s*条\s*(\d+)/(\d+)',p.page_text[0])
 if not match:raise ValueError('unrecognized page metadata')
 total,current,pages=map(int,match.groups())
 if not 1<=total<=100 or current!=page or pages!=math.ceil(total/10) or not 1<=page<=pages:raise ValueError('inconsistent pagination')
 if len(p.cards)!=(10 if page<pages else total-(pages-1)*10):raise ValueError('incomplete faculty page')
 if len(p.next_links)!=(1 if page<pages else 0):raise ValueError('missing or extra next-page link')
 if p.next_links:
  u=urlsplit(urljoin(page_url(tree),p.next_links[0]));expected=parse_qs(urlsplit(page_url(tree,page+1,pages)).query)
  if u.scheme!='https' or u.netloc!='jsj.nwpu.edu.cn' or u.path!='/snew/szdwlist.jsp' or u.fragment or parse_qs(u.query)!=expected:raise ValueError('unexpected next-page URL')
 rows=[]
 for c in p.cards:
  if len(c['names'])!=1 or len(c['links'])!=2 or c['links'][0]!=c['links'][1]:raise ValueError('incomplete faculty label or mismatched links')
  label=c['names'][0];m=re.fullmatch(r'([^()（）]{2,60}?)(?:\s*[（(]\s*([^()（）]{1,30})\s*[)）])?',label)
  if not m:raise ValueError('unrecognized faculty name')
  name=m.group(1).strip()
  name=re.sub(r'\s+','',name) if re.fullmatch(r'[\u4e00-\u9fff·\s]+',name) else ' '.join(name.split())
  if not 2<=len(name)<=60 or not all(c.isalpha() or c in ' ·.-' for c in name):raise ValueError('invalid faculty name characters')
  text=' '.join(''.join(c['text']).split());rank=(m.group(2) or '').strip()
  if not text:direction=''
  elif text in RANKS:
   if rank and rank!=text:raise ValueError('conflicting title labels')
   rank=text;direction=''
  else:
   direction=re.sub(r'^研究方向\s*[:：;；]\s*','',text)
   if direction==text:raise ValueError('unlabelled faculty content')
  if len(direction)>1500 or re.search(r'@|https?://|www\.|电话|邮箱|联系方式|\d{7,}',direction,re.I):raise ValueError('research field needs review')
  rows.append({'name':name,'profile_url':profile_url(c['links'][0],page_url(tree)),'direction':direction,'role':rank,'source_group':UNITS[tree]})
 return rows,total,pages

def collect():
 try:body=fetch('https://jsj.nwpu.edu.cn/robots.txt',200000).decode('utf8',errors='replace')
 except error.HTTPError as e:
  if e.code!=404:raise
  rules=None
 else:rules=robotparser.RobotFileParser();rules.parse(body.splitlines())
 delay=5.0
 if rules:
  delay=max(delay,rules.crawl_delay(USER_AGENT) or 0);rate=rules.request_rate(USER_AGENT)
  if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:raise ValueError('robots interval exceeds supported limit')
 snapshots=[]
 for tree,unit in UNITS.items():
  rows=[];expected=None;expected_pages=1;seen=set();page=1
  while page<=expected_pages:
   url=page_url(tree,page,expected_pages)
   if rules and not rules.can_fetch(USER_AGENT,url):raise ValueError('robots disallows directory page')
   time.sleep(delay)
   try:body=fetch(url)
   except (TimeoutError,ConnectionResetError):time.sleep(delay);body=fetch(url)
   try:batch,total,pages=parse_page(body,tree,page)
   except Exception as exc:raise ValueError(f'NPU {tree} page {page}: '+str(exc)[:120]) from None
   if expected is not None and (total,pages)!=(expected,expected_pages):raise ValueError('directory changed during pagination')
   expected,expected_pages=total,pages
   for r in batch:
    identity=r['name']
    if identity in seen:raise ValueError('duplicate name across unit pages')
    seen.add(identity);rows.append(r)
   print(f'NPU {tree}: page {page}/{pages} checked',file=sys.stderr,flush=True);page+=1
  if len(rows)!=expected:raise ValueError('directory total mismatch')
  snapshots.append({'source_key':f'npu-{tree}-faculty','source_url':page_url(tree),'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':rows})
 return snapshots

def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 snapshots=collect()
 if '--preview' in sys.argv:print(json.dumps(snapshots,ensure_ascii=False,indent=2));return
 database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=snapshots,merge_duplicates=True)
 print('NPU: refreshed six academic-unit directories; admissions status unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('NPU faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
