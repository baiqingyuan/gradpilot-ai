import json
import os
import re
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from service import bit_faculty as bit

def directory(column='bssds',label='博士生导师'):
 rows=''.join(f'<a class="item fs18" href="{i:032x}.htm">教师{chr(0x4e00+i)}</a>' for i in range(40))
 return f'<div class="sub_033"><h2>{label}</h2><div class="sub_033a"><ul>{rows}</ul></div></div>'.encode()
def profile(name='教师一',direction='多模态大模型、网络安全'):
 return f'<meta name="ArticleTitle" content="{name}"><div class="sub_034"><div class="summary"><p>职称：副教授</p><p>E-mail: ignore@example.com</p></div><div class="right article"><h2>个人信息</h2><p>简介不能作研究方向</p><h2>科研方向</h2><p>{direction}</p><h2>代表性学术成果</h2><p>论文列表不能作研究方向</p></div></div>'.encode()

class BITFacultyTests(unittest.TestCase):
 def test_extracts_only_explicit_research_and_title_without_contacts_or_publications(self):
  self.assertEqual(bit.parse_profile(profile(),'教师一'),('多模态大模型、网络安全','副教授'))
  blank=profile(direction='');self.assertEqual(bit.parse_profile(blank,'教师一')[0],'')
  mixed=profile().replace('<p>多模态大模型、网络安全</p>'.encode(),'<p>多模态大模型、网络安全</p><p>实验室信息 https://example.edu/lab</p>'.encode())
  self.assertEqual(bit.parse_profile(mixed,'教师一')[0],'多模态大模型、网络安全')
 def test_profile_identity_layout_contacts_and_duplicate_sections_require_review(self):
  for b in (profile(name='其他姓名'),profile().replace(b'sub_034',b'unknown'),profile(direction='联系邮箱 test@example.com'),profile().replace('代表性学术成果'.encode(),'科研方向'.encode())):
   with self.assertRaises(ValueError):bit.parse_profile(b,'教师一')
 def test_directory_preserves_column_and_rejects_external_or_duplicate_links(self):
  rows=bit.parse_directory(directory(),'bssds','博士生导师');self.assertEqual(len(rows),40)
  self.assertEqual(rows[0]['role'],'博士生导师（官网栏目）');self.assertEqual(rows[0]['direction'],'')
  for b in (directory().replace(b'00000000000000000000000000000000.htm',b'https://evil.example/profile'),directory().replace('教师丁'.encode(),'教师一'.encode()),directory().replace('博士生导师'.encode(),'未知栏目'.encode())):
   with self.assertRaises(ValueError):bit.parse_directory(b,'bssds','博士生导师')
 def test_rules_denial_does_not_request_directory(self):
  with patch.object(bit,'fetch',return_value=b'User-agent: *\nDisallow: /') as get,patch.object(bit.time,'sleep'):
   with self.assertRaises(ValueError):bit.collect()
   self.assertEqual(get.call_count,1)
 def test_profile_failure_aborts_collection_before_any_database_write(self):
  def fetch(url,*args):
   if url.endswith('robots.txt'):raise HTTPError(url,404,'missing',{},None)
   if url.endswith('index.htm'):return directory(label='博士生导师' if '/bssds/' in url else '硕士生导师')
   if '/sssds/' in url:return profile(name='错配姓名')
   i=int(re.search(r'/([0-9a-f]{32})\.htm$',url).group(1),16)
   return profile(name='教师'+chr(0x4e00+i))
  with patch.object(bit,'fetch',side_effect=fetch),patch.object(bit.time,'sleep'),patch.object(bit,'database_call') as db,patch.dict(os.environ,{'SUPABASE_SECRET_KEY':'unit-test-placeholder'}),patch.object(bit.sys,'argv',['bit_faculty.py']):
   with self.assertRaises(ValueError):bit.run()
   db.assert_not_called()
 def test_snapshot_scope_and_research_fields_match_published_sources(self):
  for key,column,label in bit.SPECS:
   d=json.loads(Path('data/'+key+'.json').read_text());rows=d['entries']
   self.assertEqual(d['source_url'],bit.index_url(column));self.assertEqual(len(rows),80 if column=='bssds' else 72)
   self.assertEqual(len({r['name'] for r in rows}),len(rows));self.assertTrue(all(label in r['role'] for r in rows))
   self.assertTrue(all('@' not in r['direction'] and 'http' not in r['direction'] for r in rows))

if __name__=='__main__':unittest.main()
