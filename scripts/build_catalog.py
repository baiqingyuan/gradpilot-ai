"""Merge MOE 2026 records and ROR v2.15 active education organization records.
ROR CC0; it is a research-organization registry, not an accreditation database.
"""
import json,sys
from collections import Counter
from pathlib import Path

def clean(s):return ' '.join(str(s or '').split())
def stream_array(path):
 decoder=json.JSONDecoder();buf='';started=False;ended=False
 with open(path,encoding='utf-8') as src:
  while not ended:
   chunk=src.read(1024*1024);eof=not chunk;buf+=chunk
   while True:
    buf=buf.lstrip()
    if not started:
     if not buf:break
     if buf[0]!='[':raise ValueError('expected JSON array')
     buf=buf[1:];started=True;continue
    buf=buf.lstrip(' \t\r\n,')
    if not buf:break
    if buf[0]==']':ended=True;buf=buf[1:];break
    try:obj,end=decoder.raw_decode(buf)
    except json.JSONDecodeError:
     if eof:raise
     break
    yield obj;buf=buf[end:]
   if eof and not ended:raise ValueError('truncated JSON')

def main(moe_path,ror_path,out_path):
 records=json.loads(Path(moe_path).read_text())
 original=stream_array(ror_path)
 by_name={x['name']:x for x in records if x['source']=='moe-2026'}
 stats=Counter()
 for r in original:
  if r.get('status')!='active' or 'education' not in r.get('types',[]):continue
  names=[clean(n.get('value')) for n in r.get('names',[]) if clean(n.get('value'))]
  label=next((clean(n.get('value')) for n in r.get('names',[]) if 'ror_display' in n.get('types',[])),names[0] if names else '')
  loc=next((loc.get('geonames_details') or {} for loc in r.get('locations',[]) if (loc.get('geonames_details') or {}).get('country_code')),None)
  if not label or not loc:stats['skipped_no_name_or_country']+=1;continue
  code=loc['country_code']; website=next((clean(l.get('value')) for l in r.get('links',[]) if l.get('type')=='website' and clean(l.get('value')).startswith(('https://','http://'))),'')
  matched={n for n in names if n in by_name} if code=='CN' else set()
  if len(matched)==1:
   d=by_name[matched.pop()];d['aliases']=sorted(set(d['aliases']+names)-{d['name']});d['website']=website;d['ror']=r.get('id','');stats['merged_cn']+=1;continue
  if code=='CN':
   # Avoid flooding the official mainland university list with unmatched ROR research entities.
   stats['omitted_unmatched_cn']+=1;continue
  entry={'id':r['id'],'ror':r['id'],'name':label,'country':code,'subregion':clean(loc.get('country_subdivision_name')),'city':clean(loc.get('name')),'aliases':sorted(set(names)-{label}),'website':website,'tags':[],'source':'ror'}
  records.append(entry);stats[code]+=1
 Path(out_path).write_text(json.dumps(records,ensure_ascii=False,separators=(',',':')))
 print('total',len(records),'regions',len([x for x in stats if len(x)==2]))
 print('US GB AU',*[f'{x}:{stats[x]}' for x in ['US','GB','AU']]);print('merged CN',stats['merged_cn'],'unmatched CN excluded',stats['omitted_unmatched_cn'])
if __name__=='__main__':main(*sys.argv[1:4])
