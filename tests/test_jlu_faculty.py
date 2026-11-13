import json
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from service import jlu_faculty as jlu
def page(start,next_href=None,total=10):
 cards=''.join(f'<li><a class="name" href="/info/1359/{i}.htm">教师{chr(0x4e00+i)}</a><p class="info">email: private@example.com</p><p class="yjfx"><span>研究方向：</span>机器学习</p></li>' for i in range(start,start+5))
 next_part=f'<span class="p_next"><a href="{next_href}">下页</a></span>' if next_href else ''
 return (f'<ul class="teach-list">{cards}</ul><span class="p_t">共{total}条</span>'+next_part).encode()
class JLUFacultyTests(unittest.TestCase):
 def test_reads_both_pages_without_collecting_contacts(self):
  def fetch(url,*args):
   if url.endswith('robots.txt'):raise HTTPError(url,404,'Not Found',None,None)
   return page(0,'zpzpjs/1.htm') if url==jlu.INDEX else page(5)
  with patch.object(jlu,'fetch',side_effect=fetch),patch.object(jlu.time,'sleep'):
   records=jlu.collect()
  self.assertEqual(len(records),10);self.assertEqual(records[-1]['name'],'教师三')
  self.assertTrue(all(x['direction']=='机器学习' and '@' not in str(x) for x in records))
 def test_rejects_unsafe_pagination_and_missing_pages(self):
  with self.assertRaises(ValueError):jlu.parse_page(page(0,'https://evil.example/a'),jlu.INDEX)
  with patch.object(jlu,'fetch',return_value=page(0)),patch.object(jlu.time,'sleep'):
   with self.assertRaises(ValueError):jlu.collect()
 def test_source_snapshot_has_complete_count(self):
  d=json.loads(Path('data/jlu-cs-tenure-track.json').read_text());self.assertEqual(len(d['entries']),15)
  self.assertTrue(any(x['name']=='张子健' and '大语言模型' in x['direction'] for x in d['entries']))
  self.assertTrue(any(x['name']=='崔佳旭' for x in d['entries']))
if __name__=='__main__':unittest.main()
