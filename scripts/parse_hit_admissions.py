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
MAJOR=re.compile(r'^\*?([0-9A-Z]{6})(\S+)\s+(\d{2})(.*?)\s+\(([12])\)(全日制|非全日制|非全日|全日)')

def parse_text(text):
 if '研究方向' not in text or '考试科目' not in text or '标注* 号为专业学位' not in text:raise ValueError('unexpected directory format')
 lines=text.splitlines();department=None;entries={};row_count=0
 for i,line in enumerate(lines):
  d=DEPT.match(line)
  if d:department=(d[1],d[2]);continue
  m=MAJOR.match(line)
  if not m:continue
  if not department:raise ValueError('major before department')
  code,name,direction_code,direction,mode,printed_mode=m.groups();row_count+=1
  if (mode=='1' and not printed_mode.startswith('全日')) or (mode=='2' and not printed_mode.startswith('非全日')):raise ValueError('conflicting study mode')
  if i+1<len(lines) and (cont:=re.match(r'^([^\s\d*]+)(?:\s{2,}|$)',lines[i+1])):name+=cont[1]
  if not re.fullmatch(r'[\u4e00-\u9fff（）()、·A-Za-z]{2,30}',name):raise ValueError('unexpected major name')
  key=department[0]+'-'+code
  record={'id':'hit-2027-exam-'+key,'department_code':department[0],'department':department[1],'code':code,'name':name}
  if key in entries and any(entries[key][field]!=value for field,value in record.items()):raise ValueError('conflicting major labels')
  if key not in entries:entries[key]={**record,'directions':[]}
  parts=[]
  for following in lines[i+1:i+8]:
   if not following.strip() or MAJOR.match(following) or DEPT.match(following):break
   first=re.search(r'\S',following)
   if first and m.start(3)-1<=first.start()<=m.start(3)+2:parts.append(re.split(r'\s{2,}',following.strip())[0])
  label=direction.strip()+''.join(parts)
  if not label or len(label)>300 or '①' in label:raise ValueError('invalid direction')
  item={'code':direction_code,'name':label,'study_mode':'全日制' if mode=='1' else '非全日制'}
  if any(x['code']==direction_code and x['study_mode']==item['study_mode'] for x in entries[key]['directions']):raise ValueError('duplicate direction')
  entries[key]['directions'].append(item)
 if row_count!=312 or len(entries)!=99 or len({x['department_code'] for x in entries.values()})!=24:raise ValueError('directory size changed; manual review required')
 expected={('013','081200','计算机科学与技术'),('013','083900','网络空间安全'),('013','087600','智能科学与技术'),('001','082500','航空宇航科学与技术')}
 if not expected.issubset({(e['department_code'],e['code'],e['name']) for e in entries.values()}):raise ValueError('catalogue examples differ')
 cs=entries['013-085400']['directions']
 if not any(x['code']=='14' and x['name']=='人工智能' and x['study_mode']=='全日制' for x in cs):raise ValueError('known direction differs')
 if not any(x['code']=='27' and x['name']=='计算机技术（威海校区卓越工程师专项-山东电网）' for x in cs):raise ValueError('wrapped direction differs')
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
