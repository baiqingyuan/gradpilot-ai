import json,unittest
from pathlib import Path
from scripts.parse_bnu_2027 import parse_department,digest,EXPECTED_SHA

def page():
 header=['专业代码、名称及研究方向','学习方式','招生人数','初试科目','复试科目','备注']
 rows=[header,['040人工智能学院','','','','','学院备注'],['081200计算机科学与技术','','','','','专业备注'],['01计算机体系结构与先进网络','全日制','','','','推免条件'],['06退役大学生士兵专项','全日制','','','','仅招收统考生']]
 return '2027年北京师范大学硕士研究生招生专业目录<table>'+''.join('<tr>'+''.join('<td>'+v+'</td>' for v in row)+'</tr>' for row in rows)+'</table>'
class BNUTests(unittest.TestCase):
 def test_preserves_major_department_and_direction_notes(self):
  entries=parse_department(page(),'ssxx_yxsm-040.html','040人工智能学院');self.assertEqual(len(entries),1)
  self.assertEqual(entries[0]['department_note'],'学院备注');self.assertEqual(entries[0]['note'],'专业备注');self.assertEqual(entries[0]['directions'][1]['note'],'仅招收统考生')
 def test_rejects_missing_header_and_direction_before_major(self):
  with self.assertRaises(ValueError):parse_department(page().replace('初试科目','科目'),'ssxx_yxsm-040.html','040人工智能学院')
  with self.assertRaises(ValueError):parse_department(page().replace('081200计算机科学与技术','01误填方向'),'ssxx_yxsm-040.html','040人工智能学院')
 def test_published_snapshot_and_known_conditional_direction(self):
  x=json.loads(Path('data/bnu-masters-2027.json').read_text());self.assertEqual(digest(x['entries']),EXPECTED_SHA)
  self.assertEqual(len(x['entries']),180);self.assertEqual(sum(len(e['directions']) for e in x['entries']),480);self.assertEqual(len(set(e['department_code'] for e in x['entries'])),33)
  a=next(e for e in x['entries'] if e['id']=='bnu-ai-masters-2027-085410');self.assertIn('仅招收推免生',a['directions'][1]['note'])
  b=next(e for e in x['entries'] if e['id']=='bnu-masters-2027-042-045101');self.assertEqual(b['directions'][0]['code'],'0101')
if __name__=='__main__':unittest.main()
