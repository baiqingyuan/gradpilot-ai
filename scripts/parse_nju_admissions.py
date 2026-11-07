"""Extract the reviewed 2027 NJU catalogue PDF; changes require manual re-review.

The source PDF checksum and expected record count are pinned deliberately. Do not
silently replace a different document with this parser's output.
"""
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

EXPECTED_SHA='c52a87be238e8665e67e213b3e65e20f21bbcb11966f13dbae4462faf8ab642e'
SOURCE='https://yzb.nju.edu.cn/e7/17/c47862a845591/page.htm'
PDF='https://yzb.nju.edu.cn/_upload/article/files/ca/9c/e07f9a8d44fdbde04eee166daf24/3459d4b1-0014-49b8-8ef6-f0ceef74b9d1.pdf'
YEAR='2027'
DEPT=re.compile(r'^(\d{3})\s+([^\s\d（(]+)')
MAJOR=re.compile(r'^((?:[0-9A-Z]\s+){5}[0-9A-Z])\s+(.+)')

def parse_text(text):
 if '南京大学2027年硕士研究生招生目录' not in text or '△为硕士专业学位' not in text:raise ValueError('unexpected catalogue title or legend')
 lines=text.splitlines(); department=None; entries=[]; seen=set()
 for i,line in enumerate(lines):
  d=DEPT.match(line)
  if d:
   department=[d[1],d[2]]
   # A small number of college names wrap into the first text column.
   for following in lines[i+1:i+8]:
    if following.startswith('（联系电话') or MAJOR.match(following):break
    part=re.match(r'^([\u4e00-\u9fff]+)(?:\s{2,}|$)',following)
    if part:department[1]+=part[1]
  m=MAJOR.match(line)
  if not m:continue
  if department is None:raise ValueError('major precedes department')
  code=''.join(m[1].split()); name=''.join(re.split(r'\s{2,}',m[2])[0].split());professional=name.endswith('△');name=name.removesuffix('△')
  if not re.fullmatch(r'[\u4e00-\u9fff（）()、·A-Za-z]{2,30}',name):raise ValueError('unexpected major name')
  key=department[0]+'-'+code
  if key in seen:raise ValueError('duplicate department and major code')
  seen.add(key);entries.append({'id':'nju-2027-'+key,'department_code':department[0],'department':department[1],'code':code,'name':name,'professional_mark':professional})
 if len(entries)!=171 or len({e['department_code'] for e in entries})!=52:raise ValueError('unexpected catalogue coverage; manual review required')
 expected={('033','081200','计算机科学与技术'),('033','085404','计算机技术'),('037','085410','人工智能'),('018','030207','国际关系'),('082','0810Z1','控制科学与智能工程')}
 if not expected.issubset({(e['department_code'],e['code'],e['name']) for e in entries}):raise ValueError('known catalogue samples differ')
 names={e['department_code']:e['department'] for e in entries}
 if names.get('038')!='南京赫尔辛基大气与地球系统科学学院' or names.get('076')!='深空探测科学与技术研究院' or names.get('080')!='考古文博与中华文明研究院':raise ValueError('wrapped department names differ')
 return entries

def main(path):
 path=Path(path);digest=hashlib.sha256(path.read_bytes()).hexdigest()
 if digest!=EXPECTED_SHA:raise ValueError('catalogue PDF changed; manual review required')
 text=subprocess.run(['pdftotext','-layout',str(path),'-'],check=True,capture_output=True,text=True).stdout
 entries=parse_text(text)
 payload={'school':'南京大学','year':YEAR,'scope':'硕士研究生招生目录，含不同招生方式，具体申请资格需核验','source_url':SOURCE,'pdf_url':PDF,'pdf_sha256':digest,'retrieved_at':'2026-11-07','entries':entries}
 print(json.dumps(payload,ensure_ascii=False,indent=2))
if __name__=='__main__':
 if len(sys.argv)!=2:raise SystemExit('Usage: python3 scripts/parse_nju_admissions.py official.pdf')
 main(sys.argv[1])
