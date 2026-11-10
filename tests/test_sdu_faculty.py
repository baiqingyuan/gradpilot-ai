import json
import unittest
from pathlib import Path
from service.sdu_faculty import BASE, SOURCES, parse_index

def page(rows,total=10,extra=''):
 return ('<table class="table table-hover">'+''.join(rows)+'</table><span class="p_t">共'+str(total)+'条</span>'+extra).encode()
def row(i,href=None,direction='移动手机安全、机器学习'):
 href=href or f'../info/1070/{i}.htm'
 return '<tr>'+''.join(f'<td><a href="{href}">{v}</a></td>' for v in [f'测试{chr(0x4e00+i)}','教授',direction])+'</tr>'

class SDUFacultyTests(unittest.TestCase):
 def test_expected_table_and_profile_fallback(self):
  rows=[row(i) for i in range(10)];rows[1]=row(1,'https://thirdparty.example/profile')
  entries=parse_index(page(rows),'js')
  self.assertEqual(len(entries),10);self.assertIn('手机安全',entries[0]['direction'])
  self.assertEqual(entries[1]['profile_url'],BASE+'js.htm');self.assertEqual(entries[0]['source_group'],'教授')
 def test_rejects_partial_or_unsafe_rows(self):
  rows=[row(i) for i in range(10)]
  for html in [page(rows,total=11),page(rows,extra='<a class="p_next" href="page2.htm">下页</a>'),page(rows[:-1]+[rows[0]]),page(rows[:-1]+[row(9,direction='联系方式: secret@example.com')])]:
   with self.assertRaises(ValueError):parse_index(html,'js')
 def test_source_snapshots(self):
  counts={'js':33,'fjs':12,'zljs':10,'yjy':7,'fyjy':9}
  for c in SOURCES:
   d=json.loads(Path(f'data/sdu-cs-{c}.json').read_text())
   self.assertEqual(d['source_url'],BASE+c+'.htm');self.assertEqual(len(d['entries']),counts[c])
   self.assertTrue(all(x['source_group']==SOURCES[c][0] and x['direction'] for x in d['entries']))
  p=json.loads(Path('data/sdu-cs-js.json').read_text())
  self.assertTrue(any(x['name']=='任鹏杰' and '大模型' in x['direction'] for x in p['entries']))

if __name__=='__main__':unittest.main()
