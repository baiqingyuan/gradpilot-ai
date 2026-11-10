import json,unittest
from pathlib import Path
from service.nankai_faculty import INDEX,KEY,parse_index

def fixture():
 cards=[]
 for i in range(40):
  name='测'+chr(0x4e00+i)
  cards.append(f'<div class="img-card"><div class="img-content"><a href="/2021/0323/c13619a{10000+i}/page.htm">{name} 教授</a><p>private@example.com</p><p>机器学习、网络安全</p></div></div>')
 return ('<div id="wp_news_w440">'+''.join(cards)+'</div>').encode()
class NankaiFacultyTests(unittest.TestCase):
 def test_extracts_fields_without_contact_information(self):
  rows=parse_index(fixture());self.assertEqual(len(rows),40);self.assertEqual(rows[0]['direction'],'机器学习、网络安全');self.assertNotIn('@',str(rows))
 def test_contact_only_entry_has_no_direction(self):
  data=fixture().replace('机器学习、网络安全'.encode(),b'private@example.com',1)
  self.assertEqual(parse_index(data)[0]['direction'],'')
 def test_rejects_unexpected_source_or_structure(self):
  for data in (fixture().replace(b'wp_news_w440',b'unknown'),fixture().replace(b'/2021/0323/c13619a10000/page.htm',b'https://evil.example/x'),fixture().replace(b'c13619a10001',b'c13619a10000')):
   with self.subTest(data=data[:30]),self.assertRaises(ValueError):parse_index(data)
 def test_snapshot_scope_and_language_model_example(self):
  data=json.loads(Path('data/nankai-cs-professors.json').read_text());self.assertEqual((data['source_key'],data['source_url']),(KEY,INDEX));self.assertEqual(len(data['entries']),47)
  self.assertEqual(sum(bool(x['direction']) for x in data['entries']),46)
  self.assertTrue(any(x['name']=='沈玮' and '大语言模型' in x['direction'] for x in data['entries']))
  self.assertNotIn('@',str(data['entries']))
if __name__=='__main__':unittest.main()
