"""Refresh a single vetted official supervisor directory; never infer current openings.

The parser retains only named links to individual PKU CS profiles from the published
field/degree table. It fails closed on layout changes and replaces snapshots atomically.
"""
import json
import re
import sys
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit
try:
 from service.monitor import allowed, fetch, database_call, database_url
except ModuleNotFoundError:
 from monitor import allowed, fetch, database_call, database_url
import os
SOURCE='https://cs.pku.edu.cn/zsxx/yjszs/dsxx.htm'
SOURCE_KEY='pku-cs-supervisors'

class DirectoryParser(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.depth=0;self.done=False;self.table=None;self.row=None;self.cell=None;self.anchor=None;self.tables=[]
 def handle_starttag(self,tag,attrs):
  if tag=='table':
   self.depth+=1
   if self.depth==1:self.table=[]
  elif self.depth==1 and tag=='tr':self.row=[]
  elif self.depth==1 and tag in ('td','th') and self.row is not None:self.cell={'text':[],'links':[]}
  elif self.depth==1 and tag=='a' and self.cell is not None:self.anchor={'href':dict(attrs).get('href',''),'text':[]}
 def handle_data(self,data):
  if self.cell is not None:self.cell['text'].append(data)
  if self.anchor is not None:self.anchor['text'].append(data)
 def handle_endtag(self,tag):
  if tag=='a' and self.anchor is not None and self.cell is not None:self.cell['links'].append(self.anchor);self.anchor=None
  elif tag in ('td','th') and self.cell is not None and self.row is not None:self.row.append(self.cell);self.cell=None
  elif tag=='tr' and self.row is not None and self.table is not None:self.table.append(self.row);self.row=None
  elif tag=='table' and self.depth:
   if self.depth==1:self.tables.append(self.table);self.table=None
   self.depth-=1

def parse_directory(body):
 parser=DirectoryParser();parser.feed(body.decode('utf-8-sig'))
 table=next((t for t in parser.tables if t and '研究方向' in ''.join(''.join(c['text']) for c in t[0]) and '博士指导教师' in ''.join(''.join(c['text']) for c in t[0])),None)
 if table is None or len(table)<10:raise ValueError('supervisor table missing or changed')
 first=table[1]
 if len(first)!=5 or ''.join(''.join(first[0]['text']).split())!='计算机科学与技术':raise ValueError('unexpected major')
 records=[];seen=set()
 for index,cells in enumerate(table[1:]):
  if index==0:cells=cells[1:]
  if len(cells)!=4:raise ValueError('unexpected supervisor row')
  direction=''.join(cells[1]['text']).strip()
  if not direction or len(direction)>80:raise ValueError('invalid research direction')
  for role,cell in [('博士指导教师',cells[2]),('硕士指导教师',cells[3])]:
   for a in cell['links']:
    name=' '.join(''.join(a['text']).split());url=urljoin(SOURCE,a['href']);p=urlsplit(url)
    if not re.fullmatch(r'[\u4e00-\u9fffA-Za-z·. -]{2,30}',name) or p.scheme!='https' or p.hostname!='cs.pku.edu.cn' or not p.path.startswith('/info/') or p.query or p.fragment:continue
    key=(name,url,direction,role)
    if key in seen:continue
    seen.add(key);records.append({'name':name,'profile_url':url,'direction':direction,'role':role})
 if not 20<=len(records)<=1000:raise ValueError('supervisor extraction failed sanity check')
 return records

def run():
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 if not allowed(SOURCE):raise ValueError('robots.txt blocked or unavailable')
 records=parse_directory(fetch(SOURCE))
 database_call(database_url(),key,'rpc/replace_pku_supervisor_snapshot',method='POST',data={'entries':records})
 print(f'{SOURCE_KEY}: refreshed {len(records)} field entries; source may be incomplete')
 return 0
if __name__=='__main__':
 try:sys.exit(run())
 except Exception as e:print('Supervisor refresh failed: '+str(e)[:180],file=sys.stderr);sys.exit(1)
