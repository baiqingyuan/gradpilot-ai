import json
import unittest
from pathlib import Path
from service.buaa_faculty import parse_index

def fixture():
 rows=[{'treename':'全体教师','title':'张三','url':f'../info/1131/{i}.htm','showAbstract':'研究方向：机器学习。联系方式：private@example.edu。'} for i in range(120)]
 return ('<script>var ret = '+json.dumps(rows,ensure_ascii=False)+';</script>').encode()
class BuaaTests(unittest.TestCase):
 def test_extracts_official_profile_and_explicit_field_only(self):
  rows=parse_index(fixture());self.assertEqual(len(rows),120);self.assertEqual(rows[0]['direction'],'机器学习');self.assertEqual(rows[0]['role'],'')
  self.assertNotIn('private@example.edu',str(rows))
 def test_preserves_directory_only_and_leaves_truncated_direction_blank(self):
  text=fixture().decode().replace('../info/1131/0.htm','javascript::',1).replace('研究方向：机器学习。','研究方向：尚未完结…',1)
  rows=parse_index(text.encode());self.assertEqual(len(rows),120);self.assertEqual(rows[0]['profile_url'],'https://scse.buaa.edu.cn/szdw/qtjs.htm');self.assertEqual(rows[0]['direction'],'')
  text=fixture().decode().replace('研究方向：机器学习。','研究方向：尚未完结…',1)
  self.assertEqual(parse_index(text.encode())[0]['direction'],'')
 def test_published_snapshot_has_complete_scope(self):
  data=json.loads(Path('data/buaa-cs-faculty.json').read_text())
  self.assertEqual(data['source_key'],'buaa-cs-faculty-v2')
  self.assertEqual(len(data['entries']),170)
  self.assertEqual(sum(x['profile_url']==data['source_url'] for x in data['entries']),51)
  self.assertTrue(any(x['name']=='百晓' and x['direction']=='模式识别、计算机视觉、图像处理等' for x in data['entries']))
 def test_rejects_bad_or_duplicate_profile(self):
  with self.assertRaises(ValueError):parse_index(fixture().replace(b'../info/1131/0.htm',b'https://evil.example/0.htm'))
  with self.assertRaises(ValueError):parse_index(fixture().replace(b'../info/1131/1.htm',b'../info/1131/0.htm',1))
  with self.assertRaises(ValueError):parse_index(b'<html>maintenance</html>')
