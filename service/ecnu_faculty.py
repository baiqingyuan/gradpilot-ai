"""Read ECNU CS faculty index, without following redirects or collecting contacts."""
import json,os,re,sys,time
from datetime import datetime,timezone
from html.parser import HTMLParser
from urllib import error,robotparser
from urllib.parse import urljoin,urlsplit,parse_qs
try:
 from service.monitor import fetch,database_call,database_url,USER_AGENT
except ModuleNotFoundError:
 from monitor import fetch,database_call,database_url,USER_AGENT
INDEX='https://cs.ecnu.edu.cn/jzgml/list.htm'
KEY='ecnu-cs-faculty'
class Listing(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.depth=0;self.root=None;self.row=None;self.anchor=None;self.rows=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='div':
   self.depth+=1
   if a.get('id')=='wp_news_w6':
    if self.root is not None or self.rows:raise ValueError('duplicate faculty directory')
    self.root=self.depth
  if self.root is not None:
   if tag=='li':
    if self.row is not None:raise ValueError('nested faculty row')
    self.row=[]
   elif tag=='a' and self.row is not None:
    if self.anchor is not None:raise ValueError('nested link')
    self.anchor={'href':a.get('href',''),'text':[]}
 def handle_data(self,data):
  if self.anchor is not None:self.anchor['text'].append(data)
 def handle_endtag(self,tag):
  if tag=='a' and self.anchor is not None:
   if ''.join(self.anchor['text']).strip():self.row.append(self.anchor)
   self.anchor=None
  elif tag=='li' and self.row is not None:self.rows.append(self.row);self.row=None
  if tag=='div':
   if self.root is not None and self.depth==self.root:self.root=None
   self.depth-=1

def parse_index(body):
 if len(body)>1_000_000:raise ValueError('directory too large')
 p=Listing();p.feed(body.decode('utf-8-sig'));p.close()
 if not 55<=len(p.rows)<=120:raise ValueError('unexpected directory size')
 entries=[];seen_names=set();seen_profiles=set();fallback=0
 for row in p.rows:
  if len(row)!=1:raise ValueError('unexpected named links')
  name=' '.join(''.join(row[0]['text']).split())
  if re.search(r'[\u4e00-\u9fff]',name):name=name.replace(' ','')
  if not (re.fullmatch(r'[\u4e00-\u9fff·]{2,12}(?:（兼）)?',name) or re.fullmatch(r'[A-Za-z]+(?:[ -][A-Za-z]+){1,4}',name)):raise ValueError('unrecognized name')
  if name in seen_names:raise ValueError('duplicate name')
  seen_names.add(name);href=row[0]['href'];u=urlsplit(urljoin(INDEX,href));url=INDEX
  if u.username or u.password or u.port not in (None,443):raise ValueError('unsafe profile URL')
  if u.scheme=='https' and u.hostname=='faculty.ecnu.edu.cn' and re.fullmatch(r'/_s\d+/[a-z0-9_]+/(?:main|list)\.psp',u.path) and not u.query and not u.fragment:url=u.geturl()
  elif u.scheme=='https' and u.hostname=='cs.ecnu.edu.cn' and re.fullmatch(r'/[0-9a-f]{2}/[0-9a-f]{2}/c24531a\d+/page\.htm',u.path) and not u.query and not u.fragment:url=u.geturl()
  elif u.hostname=='cs.ecnu.edu.cn' and u.path=='/_redirect':
   q=parse_qs(u.query)
   if set(q)!={'siteId','columnId','articleId'} or q['siteId']!=['499'] or q['columnId']!=['24531'] or not re.fullmatch(r'\d+',q['articleId'][0]):raise ValueError('unexpected redirect')
  elif href in ('javascript:void(0);','#'):pass
  elif u.scheme=='https' and u.hostname=='bdislab.tech' and u.path=='/sxm.html':pass
  else:raise ValueError('unrecognized profile link')
  if url==INDEX:fallback+=1
  elif url in seen_profiles:raise ValueError('duplicate profile')
  else:seen_profiles.add(url)
  entries.append({'name':name,'profile_url':url,'direction':'','role':''})
 if len(entries)-fallback<20 or fallback>len(entries)*0.6:raise ValueError('too few official profiles')
 return entries

def collect():
 try:body=fetch('https://cs.ecnu.edu.cn/robots.txt',200000).decode('utf-8',errors='replace')
 except error.HTTPError as e:
  if e.code!=404:raise
  rules=None
 else:rules=robotparser.RobotFileParser();rules.parse(body.splitlines())
 delay=5.0
 if rules:
  if not rules.can_fetch(USER_AGENT,INDEX):raise ValueError('robots disallows directory')
  delay=max(delay,rules.crawl_delay(USER_AGENT) or 0);rate=rules.request_rate(USER_AGENT)
  if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:raise ValueError('robots request interval exceeds supported limit')
 time.sleep(delay);return parse_index(fetch(INDEX))

def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if '--preview' not in sys.argv and not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 payload={'source_key':KEY,'source_url':INDEX,'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':collect()}
 if '--preview' in sys.argv:print(json.dumps(payload,ensure_ascii=False));return
 database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',method='POST',data=payload,merge_duplicates=True)
 print(f'{KEY}: refreshed {len(payload["entries"])} faculty; admissions status and research fields unknown')
if __name__=='__main__':
 try:run()
 except Exception as e:print('ECNU faculty refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
