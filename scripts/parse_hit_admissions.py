"""Extract HIT's reviewed 2027 unified-exam directory. New files need review."""
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path
EXPECTED_SHA='ed923484944978d7b1bb44134e9893003092adb92f7a882ba7a77666d93794c3'
SOURCE='https://yzb.hit.edu.cn/2026/0924/c22272a401989/page.htm'
PDF='https://yzb.hit.edu.cn/_upload/article/files/12/cb/333643d84636a30ab6b586266704/501748af-b6cb-4851-8931-49196a409f82.pdf'
DEPT=re.compile(r'^\s+(\d{3})([^\d\s].*?)\s*$')
MAJOR=re.compile(r'^\*?([0-9A-Z]{6})(\S+)')

def parse_text(text):
 if '研究方向' not in text or '考试科目' not in text or '标注* 号为专业学位' not in text:raise ValueError('unexpected directory format')
 lines=text.splitlines();department=None;entries={};row_count=0
 for i,line in enumerate(lines):
  d=DEPT.match(line)
  if d:department=(d[1],d[2]);continue
  m=MAJOR.match(line)
  if not m:continue
  if not department:raise ValueError('major before department')
  code,name=m.groups();row_count+=1
  if i+1<len(lines) and (cont:=re.match(r'^([^\s\d*]+)(?:\s{2,}|$)',lines[i+1])):name+=cont[1]
  if not re.fullmatch(r'[\u4e00-\u9fff（）()、·A-Za-z]{2,30}',name):raise ValueError('unexpected major name')
  key=department[0]+'-'+code
  record={'id':'hit-2027-exam-'+key,'department_code':department[0],'department':department[1],'code':code,'name':name}
  if key in entries and entries[key]!=record:raise ValueError('conflicting major labels')
  entries[key]=record
 if row_count!=312 or len(entries)!=99 or len({x['department_code'] for x in entries.values()})!=24:raise ValueError('directory size changed; manual review required')
 expected={('013','081200','计算机科学与技术'),('013','083900','网络空间安全'),('013','087600','智能科学与技术'),('001','082500','航空宇航科学与技术')}
 if not expected.issubset({(e['department_code'],e['code'],e['name']) for e in entries.values()}):raise ValueError('catalogue examples differ')
 return list(entries.values())

def main(path):
 path=Path(path);digest=hashlib.sha256(path.read_bytes()).hexdigest()
 if digest!=EXPECTED_SHA:raise ValueError('PDF changed; manual review required')
 text=subprocess.run(['pdftotext','-layout',str(path),'-'],check=True,capture_output=True,text=True).stdout
 payload={'school':'哈尔滨工业大学','year':'2027','scope':'2027 年统考硕士招生目录，不代表推免招生资格','source_url':SOURCE,'pdf_url':PDF,'pdf_sha256':digest,'retrieved_at':'2026-11-07','entries':parse_text(text)}
 print(json.dumps(payload,ensure_ascii=False,indent=2))
if __name__=='__main__':
 if len(sys.argv)!=2:raise SystemExit('Usage: python3 scripts/parse_hit_admissions.py official.pdf')
 main(sys.argv[1])
