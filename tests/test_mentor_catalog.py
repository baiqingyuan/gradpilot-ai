import unittest
from service.mentor_catalog import parse_directory

def fixture():
 head='<table><tr><th>专业</th><th>序号</th><th>研究方向</th><th>博士指导教师</th><th>硕士指导教师</th></tr>'
 rows=[]
 for i in range(10):
  major='<td>计算机科学与技术</td>' if i==0 else ''
  people=''.join(f'<a href="/info/123/{i*3+j}.htm">张三</a>' for j in range(3))
  rows.append(f'<tr>{major}<td>{i:02}</td><td>人工智能</td><td>{people}<a href="https://evil.example/info/a">张三</a></td><td></td></tr>')
 return (head+''.join(rows)+'</table>').encode()
class MentorCatalogTests(unittest.TestCase):
 def test_parses_official_table_and_rejects_external_urls(self):
  rows=parse_directory(fixture());self.assertEqual(len(rows),30)
  self.assertTrue(all(r['profile_url'].startswith('https://cs.pku.edu.cn/info/') for r in rows))
  self.assertTrue(all(r['direction']=='人工智能' and r['role']=='博士指导教师' for r in rows))
 def test_bad_or_short_page_fails_closed(self):
  with self.assertRaises(ValueError):parse_directory(b'<html>error</html>')
  with self.assertRaises(ValueError):parse_directory(fixture().replace('<td>计算机科学与技术</td>'.encode(),b'',1))
