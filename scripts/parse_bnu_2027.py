"""Parse reviewed BNU 2027 department pages; source changes require manual review."""
import hashlib,json,re,sys
from html.parser import HTMLParser
from pathlib import Path

INDEX='https://yz.bnu.edu.cn/content/zyml/2027/ssyx.html'
BASE='https://yz.bnu.edu.cn/content/zyml/2027/'
EXPECTED_SHA='53df01a24c6c9db10d23969e3c627bf6dce0012c382bc9bdb8fc8a1cb4b3e0f2'
HEADER=['专业代码、名称及研究方向','学习方式','招生人数','初试科目','复试科目','备注']

class Index(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.anchor=None;self.links=[]
 def handle_starttag(self,tag,attrs):
  if tag=='a':self.anchor=[dict(attrs).get('href',''),[]]
 def handle_data(self,data):
  if self.anchor is not None:self.anchor[1].append(data)
 def handle_endtag(self,tag):
  if tag=='a' and self.anchor is not None:
   href,text=self.anchor;self.anchor=None
   if re.fullmatch(r'ssxx_yxsm-\d{3}\.html',href):self.links.append((href,''.join(text).strip()))

class Tables(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.depth=0;self.tables=[];self.rows=[];self.row=None;self.cell=None
 def handle_starttag(self,tag,attrs):
  if tag=='table':
   if self.depth==0:self.rows=[]
   self.depth+=1
  elif self.depth==1 and tag=='tr':self.row=[]
  elif self.depth==1 and tag in ('td','th') and self.row is not None:
   if self.cell is not None:raise ValueError('nested cell')
   self.cell=[]
  elif self.cell is not None and tag=='br':self.cell.append(' ')
 def handle_data(self,text):
  if self.cell is not None:self.cell.append(text)
 def handle_endtag(self,tag):
  if self.depth==1 and tag in ('td','th') and self.cell is not None:self.row.append(' '.join(''.join(self.cell).split()));self.cell=None
  elif self.depth==1 and tag=='tr' and self.row is not None:self.rows.append(self.row);self.row=None
  elif tag=='table' and self.depth:
   self.depth-=1
   if self.depth==0:self.tables.append(self.rows)

def parse_index(body):
 parser=Index();parser.feed(body);links=parser.links
 if len(links)!=33 or len({h for h,_ in links})!=33:raise ValueError('department list changed')
 for href,title in links:
  code=href[-8:-5]
  if not title.startswith(code) or len(title)<=3:raise ValueError('department title mismatch')
 return links

def parse_department(body,href,title):
 if len(body)>1_000_000 or '2027年北京师范大学硕士研究生招生专业目录' not in body:raise ValueError('unexpected directory page')
 p=Tables();p.feed(body);tables=[t for t in p.tables if HEADER in t]
 if len(tables)!=1:raise ValueError('missing or ambiguous catalogue table')
 rows=tables[0];n=rows.index(HEADER);rows=rows[n+1:]
 if not rows or any(len(row)!=6 for row in rows):raise ValueError('invalid row width')
 dept_code=href[-8:-5];first=''.join(rows[0][0].split())
 if first!=''.join(title.split()):raise ValueError('wrong department')
 dept_name=first[3:];dept_note=rows[0][5];result=[];current=None;seen=set()
 for row in rows[1:]:
  label=''.join(row[0].split());mode=row[1];note=row[5]
  if not label or len(note)>2000:raise ValueError('invalid row text')
  major=re.fullmatch(r'([0-9]{4}[0-9A-Z]{2})([^\d].*)',label)
  if major:
   code,name=major.groups();key=f'{dept_code}-{code}'
   if key in seen:raise ValueError('duplicate major')
   seen.add(key);current={'id':f'bnu-ai-masters-2027-{code}' if dept_code=='040' else f'bnu-masters-2027-{key}','department_code':dept_code,'department':dept_name,'code':code,'name':name,'department_note':dept_note,'note':note,'source_url':BASE+href,'directions':[]};result.append(current);continue
  direction=re.fullmatch(r'(\d{2,4})([^\d].*)',label)
  if not direction or current is None or mode not in ('全日制','非全日制'):raise ValueError('invalid direction row')
  code,name=direction.groups();item={'code':code,'name':name,'study_mode':mode,'note':note}
  if any(d['code']==code and d['study_mode']==mode for d in current['directions']):raise ValueError('duplicate direction')
  current['directions'].append(item)
 if not result or any(not e['directions'] for e in result):raise ValueError('missing major or direction')
 return result

def parse_all(index_body,read):
 entries=[]
 for href,title in parse_index(index_body):entries.extend(parse_department(read(href),href,title))
 if len(entries)!=180 or sum(len(x['directions']) for x in entries)!=480:raise ValueError('catalogue size changed; review required')
 return entries

def digest(entries):return hashlib.sha256(json.dumps(entries,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()).hexdigest()
def main(index_path,directory):
 entries=parse_all(Path(index_path).read_text(encoding='utf8'),lambda name:(Path(directory)/name).read_text(encoding='utf8'))
 if digest(entries)!=EXPECTED_SHA:raise ValueError('catalogue content changed; review required')
 print(json.dumps({'school':'北京师范大学','year':'2027','scope':'2027年硕士专业目录；招生方式及专项以各方向原文备注为准','source_url':INDEX,'records_sha256':digest(entries),'retrieved_at':'2026-11-10','entries':entries},ensure_ascii=False,indent=2))
if __name__=='__main__':
 if len(sys.argv)!=3:raise SystemExit('Usage: python3 scripts/parse_bnu_2027.py index.html department_directory')
 main(sys.argv[1],sys.argv[2])
