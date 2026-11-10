import json
import unittest
from pathlib import Path
from service.ecnu_faculty import INDEX,KEY,parse_index

def fixture():
 rows=[]
 for i in range(56):
  name='测'+chr(0x4e00+i)
  href=f'https://faculty.ecnu.edu.cn/_s16/test{i}/main.psp' if i<30 else '/_redirect?siteId=499&amp;columnId=24531&amp;articleId=12345'
  rows.append(f'<li><a href="{href}"><img src="x"></a><a href="{href}">{name}</a><p>邮箱：private@example.com</p></li>')
 return ('<div id="wp_news_w6"><ul>'+''.join(rows)+'</ul></div>').encode()
class ECNUFacultyTests(unittest.TestCase):
 def test_official_profiles_and_unverified_redirects(self):
  rows=parse_index(fixture());self.assertEqual(len(rows),56);self.assertEqual(sum(x['profile_url']==INDEX for x in rows),26)
  self.assertTrue(all(not x['direction'] for x in rows));self.assertNotIn('private@example.com',str(rows))
 def test_rejects_format_and_unsafe_links(self):
  for html in (fixture().replace(b'wp_news_w6',b'other'),fixture().replace(b'https://faculty.ecnu.edu.cn/_s16/test0/main.psp',b'https://evil.example/x'),fixture().replace(b'test1/main.psp',b'test0/main.psp')):
   with self.subTest(html=html[:100]),self.assertRaises(ValueError):parse_index(html)
 def test_published_counts_and_examples(self):
  data=json.loads(Path('data/ecnu-cs-faculty.json').read_text());self.assertEqual((data['source_key'],data['source_url']),(KEY,INDEX))
  self.assertEqual(len(data['entries']),76);self.assertEqual(sum(x['profile_url']==INDEX for x in data['entries']),32)
  self.assertTrue(any(x['name']=='宋思程' and x['profile_url'].startswith('https://faculty.ecnu.edu.cn/') for x in data['entries']))
  self.assertTrue(any('（兼）' in x['name'] for x in data['entries']))
if __name__=='__main__':unittest.main()
