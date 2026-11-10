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

class NankaiAssociateTests(unittest.TestCase):
 def test_associate_directory_and_safe_fallback(self):
  from service.nankai_faculty import ASSOCIATE_INDEX
  data=fixture().decode().replace(' 教授',' 副教授').replace('c13619a','c13620a')
  data=data.replace('/2021/0323/c13620a10001/page.htm','http://cc-backend.nankai.edu.cn/teachers/introduce/example')
  data=data.replace('机器学习、网络安全','党政管理',1)
  rows=parse_index(data.encode(),ASSOCIATE_INDEX,True)
  self.assertEqual(len(rows),39);self.assertEqual(rows[0]['profile_url'],ASSOCIATE_INDEX);self.assertTrue(all(x['profile_url'].startswith('https://') for x in rows))
 def test_snapshot_scope_and_llm_security(self):
  from service.nankai_faculty import ASSOCIATE_INDEX,ASSOCIATE_KEY
  data=json.loads(Path('data/nankai-cs-associate.json').read_text());rows=data['entries']
  self.assertEqual((data['source_key'],data['source_url']),(ASSOCIATE_KEY,ASSOCIATE_INDEX));self.assertEqual(len(rows),43)
  self.assertEqual(sum(bool(x['direction']) for x in rows),42);self.assertEqual(sum(x['profile_url']==ASSOCIATE_INDEX for x in rows),3)
  self.assertTrue(any(x['name']=='李想' and '大模型与智能体安全' in x['direction'] for x in rows));self.assertFalse(any(x['name']=='高琪' for x in rows));self.assertNotIn('@',str(rows))
