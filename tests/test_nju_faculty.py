import unittest
from service.nju_faculty import parse_index

def fixture():
 names=['张三','李四','王五','赵六','孙七','周八','吴九','郑十','陈一','陈二','陈三','陈四','陈五','陈六','陈七','陈八','陈九','陈十','陈甲','陈乙','陈丙','陈丁','陈戊','陈己','陈庚','陈辛','陈壬','陈癸','陈子','陈丑']
 rows=''.join(f'<span class="Article_Title"><a href="/ab/cd/c2639a{i}/pagem.htm">{name}（博导）</a></span>' for i,name in enumerate(names))
 return (rows+'<em class="all_count">30</em><em class="all_pages">1</em>').encode()
class NjuTests(unittest.TestCase):
 def test_names_without_invented_directions(self):
  rows=parse_index(fixture());self.assertEqual(len(rows),30);self.assertEqual(rows[0]['name'],'张三');self.assertEqual(rows[0]['direction'],'');self.assertEqual(rows[0]['role'],'')
 def test_invalid_link_and_incomplete_directory_are_rejected(self):
  with self.assertRaises(ValueError):parse_index(fixture().replace(b'/ab/cd/c2639a0/pagem.htm',b'https://evil.example/x'))
  with self.assertRaises(ValueError):parse_index(fixture().replace(b'>30</em>',b'>31</em>'))

 def test_associate_directory_skips_only_the_known_unverified_redirect(self):
  from service.nju_faculty import ASSOCIATE_INDEX
  rows=fixture().replace(b'c2639a',b'c2640a').replace(b'>30</em>',b'>31</em>')
  extra='<span class="Article_Title"><a href="/_redirect?siteId=66&amp;columnId=2640&amp;articleId=51673">马骏</a></span>'.encode()
  self.assertEqual(len(parse_index(rows+extra,ASSOCIATE_INDEX,'2640',10)),30)
  with self.assertRaises(ValueError):parse_index(rows+extra.replace(b'51673',b'51674'),ASSOCIATE_INDEX,'2640',10)
