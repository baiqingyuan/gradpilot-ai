import importlib.util
import json
import unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('nju_admissions','scripts/parse_nju_admissions.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
class AdmissionsTests(unittest.TestCase):
 def test_snapshot_has_unique_stable_department_major_keys(self):
  data=json.loads(Path('data/nju-masters-2027.json').read_text());rows=data['entries']
  self.assertEqual(len(rows),171);self.assertEqual(len({r['id'] for r in rows}),171)
  self.assertEqual(len({r['department_code'] for r in rows}),52)
  self.assertEqual(data['pdf_sha256'],module.EXPECTED_SHA)
  self.assertEqual(next(x['name'] for x in rows if x['id']=='nju-2027-018-030207'),'国际关系')
  self.assertEqual(next(x['department'] for x in rows if x['department_code']=='038'),'南京赫尔辛基大气与地球系统科学学院')
 def test_missing_metadata_is_rejected(self):
  with self.assertRaises(ValueError):module.parse_text('南京大学2027年硕士研究生招生目录')
