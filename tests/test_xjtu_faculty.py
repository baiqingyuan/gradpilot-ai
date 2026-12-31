import json
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError,URLError
from service.xjtu_faculty import INDEX,COLLEGE,parse_page,page_url,collect,fetch_page

def html(page=1,total=7,repeat=False):
 pages=(total+5)//6;count=min(6,total-(page-1)*6)
 rows=[]
 for i in range(count):
  n=i if repeat else (page-1)*6+i
  rows.append(f'<li><a href="https://gr.xjtu.edu.cn/t{n}/zh_CN/index.htm"><h3>教师{chr(0x4e00+n)}</h3><h4>教授 / 博士生导师</h4><p>{COLLEGE}</p><p>截断简介，研究包括人工智能…</p></a></li>')
 return ('<div class="zmjs-list pc_list"><ul>'+''.join(rows)+f'</ul><table><tr><td id="fanye">共&nbsp; {total} 条 {page}/{pages}</td></tr></table></div>').encode()

class XJTUFacultyTests(unittest.TestCase):
 def test_preserves_labels_but_does_not_infer_fields_from_biography(self):
  rows,total,pages=parse_page(html(),1);self.assertEqual((len(rows),total,pages),(6,7,2))
  self.assertEqual(rows[0]['role'],'教授 / 博士生导师');self.assertEqual(rows[0]['direction'],'')
  self.assertNotIn('截断',json.dumps(rows,ensure_ascii=False))
 def test_rejects_wrong_page_missing_card_wrong_college_and_external_link(self):
  samples=[html().replace(b'1/2',b'2/2'),html().replace('<h3>教师一</h3>'.encode(),b''),html().replace(COLLEGE.encode(),'其他学院'.encode(),1),html().replace(b'https://gr.xjtu.edu.cn/t0/',b'https://external.example/t0/'),html().replace(b'https://gr.xjtu.edu.cn/t0/',b'https://evil.example@gr.xjtu.edu.cn/t0/')]
  for body in samples:
   with self.assertRaises(ValueError):parse_page(body,1)
 def test_page_url_is_fixed_and_bounded(self):
  self.assertEqual(page_url(1),INDEX);self.assertTrue(page_url(2).endswith('&PAGENUM=2&pageid=2'))
  for page in (0,41,True,'2'):
   with self.assertRaises(ValueError):page_url(page)
 def test_photo_label_is_removed_without_changing_the_published_name(self):
  rows,_,_=parse_page(html().replace('<h3>教师一</h3>'.encode(),'<h3>教师一 博士[数字照片]</h3>'.encode(),1),1)
  self.assertEqual(rows[0]['name'],'教师一 博士')
 def test_empty_profile_falls_back_to_directory_without_inventing_a_homepage(self):
  rows,_,_=parse_page(html().replace(b'https://gr.xjtu.edu.cn/t0/zh_CN/index.htm',b'',1),1)
  self.assertEqual(rows[0]['profile_url'],INDEX)
  self.assertEqual(rows[0]['direction'],'')
 def test_collection_reads_every_page_and_rejects_repeated_or_changed_totals(self):
  missing=HTTPError(INDEX,404,'missing',{},None)
  with patch('service.xjtu_faculty.fetch',side_effect=[missing,html(),html(2)]),patch('service.xjtu_faculty.time.sleep'):
   self.assertEqual(len(collect()),7)
  for second in (html(2,repeat=True),html(2,total=8)):
   with patch('service.xjtu_faculty.fetch',side_effect=[missing,html(),second]),patch('service.xjtu_faculty.time.sleep'):
    with self.assertRaises(ValueError):collect()
 def test_robots_denial_and_transport_errors_stop_collection(self):
  with patch('service.xjtu_faculty.fetch',return_value=b'User-agent: *\nDisallow: /') as get,patch('service.xjtu_faculty.time.sleep'):
   with self.assertRaises(ValueError):collect()
   self.assertEqual(get.call_count,1)
  with patch('service.xjtu_faculty.fetch',side_effect=HTTPError(INDEX,503,'unavailable',{},None)):
   with self.assertRaises(HTTPError):collect()
 def test_page_retry_is_bounded_and_does_not_retry_certificate_or_http_errors(self):
  with patch('service.xjtu_faculty.fetch',side_effect=[TimeoutError(),b'ok']) as get,patch('service.xjtu_faculty.time.sleep') as sleep:
   self.assertEqual(fetch_page(INDEX,5),b'ok');self.assertEqual(get.call_count,2);sleep.assert_called_once_with(5)
  for exc in (URLError('certificate verification failed'),HTTPError(INDEX,403,'forbidden',{},None)):
   with patch('service.xjtu_faculty.fetch',side_effect=exc) as get,patch('service.xjtu_faculty.time.sleep') as sleep:
    with self.assertRaises((URLError,HTTPError)):fetch_page(INDEX,5)
    self.assertEqual(get.call_count,1);sleep.assert_not_called()
 def test_bundled_snapshot_retains_published_scope_and_no_guessed_directions(self):
  d=json.loads(Path('data/xjtu-cs-homepages.json').read_text());rows=d['entries']
  self.assertEqual(d['source_url'],INDEX);self.assertEqual(len(rows),77)
  self.assertEqual(len({r['profile_url'] for r in rows}),77)
  self.assertEqual(sum(r['profile_url']==INDEX for r in rows),1)
  self.assertTrue(all(r['direction']=='' for r in rows))
  self.assertTrue(any('硕士生导师' in r['role'] for r in rows))

if __name__=='__main__':unittest.main()
