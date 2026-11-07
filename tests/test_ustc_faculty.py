import unittest
from service.ustc_faculty import parse_pages

NAMES=['张三','李四','王五','赵六','孙七','周八','吴九','郑十','陈一','陈二','陈三','陈四','陈五','陈六','陈七','陈八','陈九','陈十','陈甲','陈乙']
def page(start):
 rows=[]
 for i in range(start,start+10):
  rows.append(f'<li class="news n{i}"><div class="news_title"><a href="/2020/0426/c23235a{i}/page.htm">{NAMES[i]}</a></div><div class="news_tel">private@example.edu</div><div class="news_email">机器学习</div></li>')
 return ('<ul>'+''.join(rows)+'</ul><em class="all_count">20</em><em class="all_pages">2</em>').encode()
class UstcTests(unittest.TestCase):
 def test_complete_directory_has_research_directions_but_no_emails_or_claims(self):
  rows=parse_pages([page(0),page(10)])
  self.assertEqual(len(rows),20);self.assertEqual(rows[0]['direction'],'机器学习');self.assertEqual(rows[0]['role'],'')
  self.assertNotIn('private@example.edu',str(rows))
 def test_changed_pagination_or_missing_page_fails_closed(self):
  with self.assertRaises(ValueError):parse_pages([page(0)])
  with self.assertRaises(ValueError):parse_pages([page(0),page(10).replace(b'>20</em>',b'>21</em>')])
 def test_external_profile_or_duplicate_fails_closed(self):
  with self.assertRaises(ValueError):parse_pages([page(0).replace(b'/2020/0426/c23235a0/page.htm',b'https://evil.example/x'),page(10)])
  with self.assertRaises(ValueError):parse_pages([page(0),page(0)])
 def test_associate_directory_uses_its_own_official_column(self):
  from service.ustc_faculty import ASSOCIATE_INDEX
  first=page(0).replace(b'c23235a',b'c23239a')
  second=page(10).replace(b'c23235a',b'c23239a')
  self.assertEqual(len(parse_pages([first,second],ASSOCIATE_INDEX,'23239')),20)
  with self.assertRaises(ValueError):parse_pages([first,second])
