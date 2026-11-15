import json
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import urlsplit,parse_qs
from service import sustech_faculty as s

def page(current=1,pages=3):
 count=15 if current<pages else 9;rows=[]
 for n in range((current-1)*15,(current-1)*15+count):
  rows.append(f'<li><a href="/faculty/{3000+n}.html"><h3 class="t-name">教师{chr(0x4e00+n)}</h3><p><span>职位</span>副教授</p><p><span>邮箱</span>ignore@example.com</p><p><span>办公室</span>不采集</p></a></li>')
 links=''.join(f'<a href="{s.INDEX}?page={i}" class="{ "active" if i==current else ""}">{i}</a>' for i in range(1,pages+1))
 if current<pages:links+=f'<a class="next" href="{s.page_url(current+1)}">下一页</a>'
 return ('<div class="teacherlist"><ul>'+''.join(rows)+'</ul></div><div class="pages"><ul>'+links+'</ul></div>').encode()

class SUSTechFacultyTests(unittest.TestCase):
 def test_preserves_names_and_titles_without_contacts_or_inferred_research(self):
  rows,pages=s.parse_page(page(),1);self.assertEqual((len(rows),pages),(15,3))
  self.assertEqual(rows[0]['role'],'副教授');self.assertEqual(rows[0]['direction'],'')
  self.assertEqual(set(rows[0]),{'name','profile_url','direction','role','source_group'})
  self.assertNotIn('@',json.dumps(rows))
 def test_school_portal_query_is_bounded_and_external_sites_fall_back(self):
  url='https://faculty.sustech.edu.cn/?tagid=baiyh&go=2';self.assertEqual(s.profile_url(url),url)
  for url in ('https://person.github.io/','http://faculty.sustech.edu.cn/person/','https://faculty.sustech.edu.cn/?tagid=x&next=https://evil.example'):
   self.assertEqual(s.profile_url(url),s.INDEX)
  for url in ('javascript:alert(1)','https://name:password@faculty.sustech.edu.cn/person/'):
   with self.assertRaises(ValueError):s.profile_url(url)
 def test_missing_name_wrong_active_page_and_external_pagination_are_rejected(self):
  for body in (page().replace('教师一'.encode(),b''),page(current=2),page().replace(s.page_url(2).encode(),b'https://evil.example/next')):
   with self.assertRaises(ValueError):s.parse_page(body,1)
 def test_collects_all_pages_and_rejects_duplicate_names(self):
  def fetch(url,*args):
   if url.endswith('robots.txt'):raise HTTPError(url,404,'missing',{},None)
   p=int(parse_qs(urlsplit(url).query).get('page',['1'])[0]);return page(p)
  with patch.object(s,'fetch',side_effect=fetch),patch.object(s.time,'sleep'):self.assertEqual(len(s.collect()),39)
  def duplicate(url,*args):
   body=fetch(url,*args)
   if 'page=2' in url:body=body.replace(('教师'+chr(0x4e00+15)).encode(),'教师一'.encode())
   return body
  with patch.object(s,'fetch',side_effect=duplicate),patch.object(s.time,'sleep'):
   with self.assertRaises(ValueError):s.collect()
 def test_robots_denial_stops_before_directory_fetch(self):
  with patch.object(s,'fetch',return_value=b'User-agent: *\nDisallow: /') as get,patch.object(s.time,'sleep'):
   with self.assertRaises(ValueError):s.collect()
   self.assertEqual(get.call_count,1)
 def test_seed_scope_matches_the_full_time_column(self):
  d=json.loads(Path('data/sustech-cse-full-time.json').read_text());rows=d['entries'];self.assertEqual(len(rows),39);self.assertEqual(d['source_url'],s.INDEX)
  self.assertEqual(sum(r['profile_url']==s.INDEX for r in rows),17);self.assertTrue(all(not r['direction'] for r in rows));self.assertTrue(any(r['name']=='宋雪萌' for r in rows))

if __name__=='__main__':unittest.main()
