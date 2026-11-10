import json
import unittest
from pathlib import Path
from service.shu_faculty import INDEX, KEY, parse_index

def fixture():
 sections=[('教授（研究员）','1461'),('副教授（副研究员）','1471'),('讲师','1481'),('实验系列','1491')]
 out=['<div class="jsml">']
 for title,code in sections:
  out.append('<div class="ml-lt"><h3>'+title+'</h3><ul>')
  out.extend(f'<li><a href="../info/{code}/{i}.htm">张三</a></li>' for i in range(20))
  out.append('</ul></div>')
 return (''.join(out)+'</div>').encode()
class SHUFacultyTests(unittest.TestCase):
 def test_extracts_only_official_links_and_leaves_unknown_direction_blank(self):
  data=fixture().replace(b'../info/1461/0.htm',b'https://external.example/0',1)
  entries=parse_index(data)
  self.assertEqual(len(entries),80)
  self.assertEqual(entries[0]['direction'],'')
  self.assertEqual(entries[0]['profile_url'],INDEX)
  self.assertTrue(entries[1]['profile_url'].startswith('https://cs.shu.edu.cn/info/'))
 def test_rejects_bad_layout_and_unsafe_local_paths(self):
  for body in (fixture().replace('实验系列'.encode(),'其他'.encode()),fixture().replace(b'../info/1461/0.htm',b'../other/0.htm',1),fixture().replace(b'../info/1461/1.htm',b'../info/1461/0.htm',1)):
   with self.subTest(body=body[:20]),self.assertRaises(ValueError):parse_index(body)
 def test_initial_snapshot_scope(self):
  data=json.loads(Path('data/shu-cs-faculty.json').read_text())
  self.assertEqual((data['source_key'],data['source_url']),(KEY,INDEX))
  self.assertEqual(len(data['entries']),98)
  self.assertEqual(sum(x['profile_url']==INDEX for x in data['entries']),13)
  self.assertTrue(any(x['name']=='骆祥峰' and x['profile_url']==INDEX for x in data['entries']))
  self.assertTrue(any(x['name']=='方昱春' and x['profile_url'].endswith('/1461/40381.htm') for x in data['entries']))
  self.assertTrue(all(not x['direction'] for x in data['entries']))
if __name__=='__main__':unittest.main()
