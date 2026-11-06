"""Build a non-admissions institution directory from the Ministry of Education lists.
Usage: python scripts/build_moe_catalog.py MOE_2026.xlsx 211_2005.html 985_2006.html OUT.json
"""
import json,re,sys
from openpyxl import load_workbook
from lxml import html

def ministry_names(path):
 doc=html.parse(path)
 for table in doc.xpath('//table'):
  cells=[''.join(td.xpath('.//text()')).strip() for td in table.xpath('.//td')]
  if '北京大学' in cells:return [x for x in cells if x]
 raise ValueError('official list table not found')

def build(xlsx, two_path,nine_path):
 two=ministry_names(two_path);nine=ministry_names(nine_path)
 assert len(two)==112 and len(nine)==39
 rows=load_workbook(xlsx,read_only=True,data_only=True).active.iter_rows(values_only=True)
 out=[];province=''
 for row in rows:
  n,name,code,admin,city,level,note=row[:7]
  if isinstance(n,str) and re.search(r'（\d+所）',n):province=n.split('（')[0]
  if not isinstance(n,int) or level!='本科':continue
  name=str(name).strip(); tags=[]
  if name in two:tags.append('211（2005名单）')
  # The local government reference explicitly lists these separate campuses.
  if name in {'中国矿业大学（北京）','中国石油大学（北京）','中国石油大学（华东）','中国地质大学（北京）','中国地质大学（武汉）'}:tags.append('211（政府参考名单）')
  if name in nine:tags.append('985（2006名单）')
  out.append({'id':'moe:'+str(code),'name':name,'country':'中国内地','subregion':province,'city':str(city or ''),'aliases':[],'website':'','tags':tags,'source':'moe-2026'})
 assert len(out)==1412
 unmatched211=sorted(set(two)-{x['name'] for x in out}); unmatched985=sorted(set(nine)-{x['name'] for x in out})
 for name in sorted(set(unmatched211+unmatched985)):
  tags=(['211（2005名单）'] if name in unmatched211 else [])+(['985（2006名单）'] if name in unmatched985 else [])
  out.append({'id':'moe-history:'+name,'name':name,'country':'中国内地','subregion':'待核实','city':'','aliases':[],'website':'','tags':tags,'source':'moe-history'})
 return out,unmatched211,unmatched985
if __name__=='__main__':
 out,unmatched211,unmatched985=build(*sys.argv[1:4]);open(sys.argv[4],'w',encoding='utf-8').write(json.dumps(out,ensure_ascii=False,separators=(',',':')));print('records:',len(out),'unmatched historical 211:',unmatched211,'unmatched historical 985:',unmatched985)
