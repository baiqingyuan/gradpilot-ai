import json
import unittest
from pathlib import Path
from service.xmu_faculty import parse_index,BASE
def card(i,info='研究方向：计算机视觉',url=None):
 return f'<div class="pic-item"><a href="{url or "../info/1062/"+str(i)+".htm"}"><div class="sz-name">测试{chr(0x4e00+i)}</div><div class="sz-info">{info}</div></a></div>'
def page(cards,total=3,extra=''):
 return (''.join(cards)+f'<span class="p_t">共{total}条</span>'+extra).encode()
class XMUFacultyTests(unittest.TestCase):
 def test_extracts_only_explicit_fields_and_official_profile(self):
  rows=parse_index(page([card(1),card(2,'博士、助理教授'),card(3,url='https://external.example/profile')]),'js')
  self.assertEqual(rows[0]['direction'],'计算机视觉');self.assertEqual(rows[1]['direction'],'')
  self.assertEqual(rows[2]['profile_url'],BASE+'js.htm');self.assertEqual(rows[0]['source_group'],'教授')
 def test_rejects_pagination_count_mismatch_duplicates_and_contacts(self):
  cards=[card(i) for i in range(3)]
  for body in [page(cards,total=4),page(cards,extra='<a class="p_next">下页</a>'),page([cards[0],cards[0],cards[2]]),page([cards[0],cards[1],card(2,'研究方向：邮箱: secret@example.com')])]:
   with self.assertRaises(ValueError):parse_index(body,'js')
 def test_seed_counts_and_known_direction(self):
  for c,count,fields in [('js',21,19),('fjs',22,21),('zljs',9,5)]:
   d=json.loads(Path(f'data/xmu-cs-{c}.json').read_text());self.assertEqual(d['source_url'],BASE+c+'.htm')
   self.assertEqual(len(d['entries']),count);self.assertEqual(sum(bool(e['direction']) for e in d['entries']),fields)
  self.assertTrue(any(e['name']=='李晓东' and '大模型' in e['direction'] for e in d['entries']))
if __name__=='__main__':unittest.main()
