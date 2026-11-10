"""Parse a reviewed SJTU recommendation catalogue HTML snapshot; changes require review."""
import hashlib
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

SOURCE = 'https://yzb.sjtu.edu.cn/post/3773'
HEADER = ['院系代码', '院系名称', '院系推免人数', '专业代码', '专业名称', '方向代码', '研究方向名称', '学习方式']
# The canonical extracted records are pinned after review; volatile surrounding page content is ignored.
EXPECTED_SHA = '27d734f490a1f9c68230356bdbb0c09a189ffa4f5f1174b30d0dafb53a6d5286'

class TableParser(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True); self.tables=[]; self.depth=0; self.rows=[]; self.row=None; self.cell=None
 def handle_starttag(self, tag, attrs):
  if tag == 'table':
   if self.depth == 0: self.rows=[]
   self.depth += 1
  elif self.depth == 1 and tag == 'tr': self.row=[]
  elif self.depth == 1 and tag in ('td','th') and self.row is not None:
   if self.cell is not None: raise ValueError('nested cell')
   self.cell=[dict(attrs), []]
 def handle_data(self, text):
  if self.cell is not None: self.cell[1].append(text)
 def handle_endtag(self, tag):
  if self.depth == 1 and tag in ('td','th') and self.cell is not None:
   self.row.append((self.cell[0], re.sub(r'\s+', '', ''.join(self.cell[1])))); self.cell=None
  elif self.depth == 1 and tag == 'tr' and self.row is not None:
   self.rows.append(self.row); self.row=None
  elif tag == 'table' and self.depth:
   self.depth-=1
   if self.depth == 0: self.tables.append(self.rows)

def parse_catalogue(html):
 if len(html)>3_000_000: raise ValueError('page too large')
 parser=TableParser(); parser.feed(html); parser.close()
 candidates=[table for table in parser.tables if table and [c[1] for c in table[0]]==HEADER]
 if len(candidates)!=1: raise ValueError('catalogue header missing or ambiguous')
 rows=candidates[0][1:]; spans={}; expanded=[]
 for cells in rows:
  if len(expanded)>=2000: raise ValueError('too many records')
  row=[None]*8
  for col,(remaining,value) in list(spans.items()):
   row[col]=value
   if remaining==1: del spans[col]
   else: spans[col]=(remaining-1,value)
  col=0
  for attrs,value in cells:
   while col<8 and row[col] is not None: col+=1
   if col>=8 or 'colspan' in attrs: raise ValueError('unexpected table layout')
   try: rowspan=int(attrs.get('rowspan','1'))
   except ValueError: raise ValueError('invalid rowspan')
   if rowspan<1 or rowspan>1000: raise ValueError('invalid rowspan')
   row[col]=value
   if rowspan>1: spans[col]=(rowspan-1,value)
   col+=1
  if any(v is None for v in row): raise ValueError('incomplete row')
  expanded.append(row)
 if spans: raise ValueError('unfinished rowspan')
 entries={}
 for department_code,department,_quota,code,name,direction_code,direction,mode in expanded:
  if not re.fullmatch(r'\d{3}',department_code) or not re.fullmatch(r'[0-9A-Z]{6}',code) or not re.fullmatch(r'\d{2}',direction_code): raise ValueError('invalid catalogue code')
  if not department or not name or not direction or mode not in ('全日制','非全日制'): raise ValueError('invalid catalogue label')
  key=department_code+'-'+code
  record={'id':'sjtu-2027-recommend-'+key,'department_code':department_code,'department':department,'code':code,'name':name}
  if key in entries and any(entries[key][field]!=value for field,value in record.items()): raise ValueError('conflicting major')
  if key not in entries: entries[key]={**record,'directions':[]}
  item={'code':direction_code,'name':direction,'study_mode':mode}
  if any(x['code']==direction_code and x['study_mode']==mode for x in entries[key]['directions']): raise ValueError('duplicate direction')
  entries[key]['directions'].append(item)
 return list(entries.values())

def digest(entries):
 return hashlib.sha256(json.dumps(entries,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()).hexdigest()

def main(path):
 entries=parse_catalogue(Path(path).read_text(encoding='utf-8'))
 if digest(entries)!=EXPECTED_SHA: raise ValueError('catalogue changed; review and update the pinned digest')
 print(json.dumps({'school':'上海交通大学','year':'2027','scope':'2027 年校本部硕士推免专业目录，不代表统考招生资格','source_url':SOURCE,'records_sha256':digest(entries),'retrieved_at':'2026-11-10','entries':entries},ensure_ascii=False,indent=2))
if __name__=='__main__':
 if len(sys.argv)!=2: raise SystemExit('Usage: python3 scripts/parse_sjtu_recommend.py official.html')
 main(sys.argv[1])
