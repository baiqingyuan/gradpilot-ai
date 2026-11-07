import unittest
from service.scu_faculty import index_links, profile_fields

class FacultyTests(unittest.TestCase):
 def test_index_only_accepts_known_official_profile_paths(self):
  names=['张三','李四','王五','赵六','孙七']
  body=''.join(f'<a href="/info/1237/{i}.htm">{name}</a>' for i,name in enumerate(names))
  body+='<a href="https://evil.example/info/1237/6.htm">周八</a><a href="/info/9999/7.htm">吴九</a>'
  self.assertEqual(len(index_links(body.encode())),5)
 def test_fails_closed_on_unexpected_index(self):
  with self.assertRaises(ValueError):index_links(b'<html>error</html>')
 def test_checks_profile_identity_and_research_field(self):
  body='<table><tr><td>姓名</td><td>张三</td></tr><tr><td>研究方向</td><td>机器学习</td></tr></table>'.encode()
  self.assertEqual(profile_fields(body,'张三'),'机器学习')
  with self.assertRaises(ValueError):profile_fields(body,'李四')
  with self.assertRaises(ValueError):profile_fields('<table><tr><td>姓名</td><td>xx</td></tr></table>'.encode(),'xx')
