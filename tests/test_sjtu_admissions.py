import json
import unittest
from pathlib import Path
from scripts.parse_sjtu_recommend import HEADER, EXPECTED_SHA, SOURCE, digest, parse_catalogue

class SJTUAdmissionsTest(unittest.TestCase):
 def sample(self):
  header=''.join('<th>'+x+'</th>' for x in HEADER)
  return ('<table><tr>'+header+'</tr>'
   '<tr><td rowspan="2">033</td><td rowspan="2">计算机学院</td><td rowspan="2">100</td>'
   '<td>081200</td><td>计算机科学与技术</td><td>01</td><td>计算机科学与技术方向</td><td>全日制</td></tr>'
   '<tr><td>085400</td><td>电子信息</td><td>04</td><td>人工智能（清源研究院招生）</td><td>全日制</td></tr></table>')
 def test_rowspan_preserves_department_and_direction(self):
  result=parse_catalogue(self.sample())
  self.assertEqual(len(result),2)
  self.assertEqual(result[1]['department'],'计算机学院')
  self.assertEqual(result[1]['directions'][0]['name'],'人工智能（清源研究院招生）')
  self.assertNotIn('quota',result[0])
 def test_changed_structure_rejected(self):
  for html in (self.sample().replace('院系代码','院系号'),self.sample().replace('rowspan="2"','rowspan="3"'),self.sample().replace('<td>085400</td>','<td colspan="2">085400</td>')):
   with self.subTest(html=html),self.assertRaises(ValueError):parse_catalogue(html)
 def test_published_snapshot_matches_pin_and_samples(self):
  data=json.loads(Path('data/sjtu-masters-2027-recommend.json').read_text())
  self.assertEqual(data['source_url'],SOURCE)
  self.assertEqual(digest(data['entries']),EXPECTED_SHA)
  self.assertEqual(len(data['entries']),112)
  self.assertEqual(sum(len(x['directions']) for x in data['entries']),262)
  major=next(x for x in data['entries'] if x['id']=='sjtu-2027-recommend-033-085400')
  self.assertIn({'code':'04','name':'人工智能（清源研究院招生）','study_mode':'全日制'},major['directions'])
if __name__=='__main__': unittest.main()
