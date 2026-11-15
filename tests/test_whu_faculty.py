import json
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from service.whu_faculty import GROUPS,CATEGORIES,INDEX,parse_index,profile_link,collect

def html():
 rows=[]
 for g,group in enumerate(GROUPS):
  rows.append(f'<h3 class="teacher-column">{group}</h3>')
  for c,category in enumerate(CATEGORIES):
   rows.append(f'<h4>{category}</h4><ul class="li-xinxi">')
   for i in range(10):
    name='教师'+chr(0x4e00+c*10+i)
    rows.append(f'<li><div class="name"><a href="../info/1019/{g*100+c*10+i}.htm">{name}</a></div><div class="sex">不采集</div><div class="zhichen">教授</div><div class="research ">多模态大模型、计算机视觉</div></li>')
   rows.append('</ul>')
 return ''.join(rows)

class WHUFacultyTests(unittest.TestCase):
 def test_preserves_source_fields_and_groups_without_contact_or_gender(self):
  rows=parse_index(html().encode());self.assertEqual(len(rows),120)
  self.assertEqual(rows[0]['source_group'],'计算机科学系 · 正高级教师')
  self.assertEqual(rows[0]['direction'],'多模态大模型、计算机视觉')
  self.assertEqual(set(rows[0]),{'name','profile_url','direction','role','source_group'})
 def test_rejects_changed_structure_missing_fields_and_duplicate_names(self):
  for text in (html().replace('智能科学系','未知分组'),html().replace('副高级教师','未知职级'),html().replace('class="research "','class="missing"',1),html().replace('教师丁','教师一',1),html().replace('../info/1019/0.htm','https://evil.example/person',1),html().replace('</ul>','',1)):
   with self.subTest(text=text[:60]):
    with self.assertRaises(ValueError):parse_index(text.encode())
 def test_links_fall_back_without_rewriting_http_or_accepting_unknown_hosts(self):
  self.assertEqual(profile_link('http://jszy.whu.edu.cn/test/zh_CN/index.htm'),INDEX)
  self.assertEqual(profile_link('https://xiaoyuanxie.github.io/'),INDEX)
  for url in ('javascript:alert(1)','https://cs.whu.edu.cn@evil.example/info/1019/1.htm','https://jszy.whu.edu.cn:444/name','https://jszy.whu.edu.cn/name?next=evil','https://external.example/name'):
   with self.assertRaises(ValueError):profile_link(url)
 def test_robots_denial_stops_before_directory_request(self):
  with patch('service.whu_faculty.fetch',return_value=b'User-agent: *\nDisallow: /'),patch('service.whu_faculty.time.sleep') as sleep:
   with self.assertRaises(ValueError):collect()
   sleep.assert_not_called()
 def test_robots_errors_do_not_allow_crawl(self):
  with patch('service.whu_faculty.fetch',side_effect=HTTPError(INDEX,503,'unavailable',{},None)):
   with self.assertRaises(HTTPError):collect()
 def test_published_snapshot_matches_verified_scope_and_safe_profile_fallbacks(self):
  snapshot=json.loads(Path('data/whu-cs-faculty.json').read_text());rows=snapshot['entries']
  self.assertEqual(snapshot['source_url'],INDEX);self.assertEqual(len(rows),157)
  self.assertEqual(sum(bool(r['direction']) for r in rows),157)
  self.assertEqual(sum(r['profile_url']==INDEX for r in rows),43)
  self.assertTrue(any('大模型' in r['direction'] for r in rows))
  self.assertEqual({r['source_group'].split(' · ')[0] for r in rows},set(GROUPS))

if __name__=='__main__':unittest.main()
