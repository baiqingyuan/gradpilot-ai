import importlib.util
import json
import unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('hit_admissions','scripts/parse_hit_admissions.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
class AdmissionsTests(unittest.TestCase):
 def test_snapshot_has_unique_department_and_major(self):
  data=json.loads(Path('data/hit-masters-2027-exam.json').read_text());rows=data['entries']
  self.assertEqual(len(rows),99);self.assertEqual(len({r['id'] for r in rows}),99)
  self.assertEqual(len({r['department_code'] for r in rows}),24)
  self.assertEqual(data['pdf_sha256'],module.EXPECTED_SHA)
  self.assertEqual(next(x['name'] for x in rows if x['id']=='hit-2027-exam-001-082500'),'航空宇航科学与技术')
  self.assertEqual(next(x['name'] for x in rows if x['id']=='hit-2027-exam-013-083900'),'网络空间安全')
 def test_directions_keep_labels_and_study_modes(self):
  rows=json.loads(Path('data/hit-masters-2027-exam.json').read_text())['entries']
  self.assertEqual(sum(len(r['directions']) for r in rows),312)
  cs=next(r for r in rows if r['id']=='hit-2027-exam-013-085400')
  self.assertIn({'code':'14','name':'人工智能','study_mode':'全日制'},cs['directions'])
  self.assertIn({'code':'27','name':'计算机技术（威海校区卓越工程师专项-山东电网）','study_mode':'全日制'},cs['directions'])
  self.assertTrue(any(d['study_mode']=='非全日制' for r in rows for d in r['directions']))
 def test_missing_metadata_fails(self):
  with self.assertRaises(ValueError):module.parse_text('2027年硕士招生目录')
