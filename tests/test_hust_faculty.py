import json
import unittest
from pathlib import Path
from service.hust_faculty import INDEX, KEY, parse_index

def page(cards):
 return ('<div class="bg_xzfc">'+''.join(cards)+'</div>').encode()
def card(i):
 # Distinct valid Chinese names, using real structural patterns rather than live profiles.
 return f'<div class="swiper-slide"><a href="info/1563/{i}.htm"></a><h6>测试{chr(0x4e00+i)}教授</h6><p>研究方向:自然语言处理</p></div>'

class HustHighlightsTests(unittest.TestCase):
 def test_valid_cards_and_source_snapshot(self):
  entries=parse_index(page([card(i) for i in range(20)]))
  self.assertEqual(len(entries),20)
  self.assertEqual(entries[0]['direction'],'自然语言处理')
  self.assertTrue(entries[0]['profile_url'].startswith(INDEX+'info/1563/'))
  snapshot=json.loads(Path('data/hust-cs-highlights.json').read_text())
  self.assertEqual(snapshot['source_key'],KEY);self.assertEqual(snapshot['source_url'],INDEX)
  self.assertEqual(len(snapshot['entries']),40)
  self.assertTrue(any(x['name']=='李剑军' and '大模型' in x['direction'] for x in snapshot['entries']))
 def test_rejects_wrong_source_duplicate_incomplete_or_contact(self):
  cards=[card(i) for i in range(20)]
  for changed in [cards[:-1],cards[:-1]+[cards[0]],cards[:-1]+[card(19).replace('info/1563/19.htm','https://evil.example/a')],cards[:-1]+[card(19).replace('自然语言处理','邮箱: secret@example.com')]]:
   with self.subTest(changed=changed[-1]):
    with self.assertRaises(ValueError):parse_index(page(changed))
  with self.assertRaises(ValueError):parse_index(page(cards)+page(cards))

if __name__=='__main__':unittest.main()
