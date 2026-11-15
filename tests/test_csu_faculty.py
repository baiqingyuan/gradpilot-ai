import json
import unittest
from pathlib import Path
from unittest.mock import patch
from service import csu_faculty as csu

def html(extra=''):
 blocks=[]
 for j,letter in enumerate(csu.LETTERS):
  rows=''.join(f'<a href="https://faculty.csu.edu.cn/test{j*7+i}/zh_CN/index.htm" dept="{csu.DEPARTMENTS[(j*7+i)%6]}" title="教授" type="硕导" sex="不采集">教师{chr(0x4e00+j*7+i)}</a>' for i in range(7))
  blocks.append(f'<div class="teachers-select">{letter}</div><div class="teachers-name">{rows}{extra if j==0 else ""}</div>')
 return ''.join(blocks)
class CSUFacultyTests(unittest.TestCase):
 def test_reads_academic_attributes_without_collecting_gender(self):
  rows=csu.parse_directory(html().encode());self.assertEqual(len(rows),140)
  self.assertTrue(all(r['direction']=='' and '硕士生导师' in r['role'] for r in rows))
  self.assertEqual(set(rows[0]),{'name','profile_url','direction','role','source_group'})
 def test_excludes_administrative_and_unattributed_records(self):
  extra=''.join(f'<a href="{csu.INDEX}" dept="{dept}" title="" type="">行政示例{chr(0x4e00+i)}</a>' for i,dept in enumerate(('综合办','业务办','学工办','')))
  self.assertEqual(len(csu.parse_directory(html(extra).encode())),140)
 def test_source_title_error_is_marked_pending_and_department_spelling_is_preserved(self):
  extra=f'<a href="{csu.INDEX}" dept="数据科学与工程系" title="许宁" type="硕导">李钦松</a><a href="{csu.INDEX}" dept="计算机与科学系" title="教授" type="博导">王金鹏</a>'
  rows=csu.parse_directory(html(extra).encode());li=next(r for r in rows if r['name']=='李钦松');wang=next(r for r in rows if r['name']=='王金鹏')
  self.assertIn('职称待核实',li['role']);self.assertNotIn('许宁',li['role']);self.assertEqual(wang['source_group'],'计算机与科学系（官网原文）')
 def test_rejects_unknown_attributes_duplicates_and_incomplete_alphabetic_groups(self):
  for s in (html().replace('网络空间安全系','未知系'),html().replace('title="教授"','title="未知职称"',1),html().replace('教师丁','教师一',1),html().replace('https://faculty.csu.edu.cn/test0/zh_CN/index.htm','https://evil.example/profile'),html().replace('teachers-select','missing',1)):
   with self.assertRaises(ValueError):csu.parse_directory(s.encode())
  self.assertEqual(csu.profile_url('http://faculty.csu.edu.cn/person/zh_CN/index.htm'),csu.INDEX)
 def test_robots_denial_stops_before_requesting_directory(self):
  with patch.object(csu,'fetch',return_value=b'User-agent: *\nDisallow: /') as get,patch.object(csu.time,'sleep'):
   with self.assertRaises(ValueError):csu.collect()
   self.assertEqual(get.call_count,1)
 def test_bundled_scope_filters_offices_and_retains_source_anomaly_notes(self):
  d=json.loads(Path('data/csu-computing-directory.json').read_text());rows=d['entries']
  self.assertEqual(d['source_url'],csu.INDEX);self.assertEqual(len(rows),145);self.assertEqual(sum(r['profile_url']==csu.INDEX for r in rows),118)
  self.assertTrue(all(r['source_group'] not in ('综合办','业务办','学工办','') for r in rows))
  self.assertTrue(all(not r['direction'] for r in rows))

if __name__=='__main__':unittest.main()
