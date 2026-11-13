import json
import unittest
from pathlib import Path
from service.dlut_faculty import INDEX,COUNTS,parse_index
def fixture():
 rows=[];i=0
 for group,count in COUNTS.items():
  names=[]
  for _ in range(count):
   names.append('教    师'+chr(0x4e00+i));i+=1
  rows.append('<p><strong>'+group+'</strong></p><p>'+(' '*8).join(names)+'</p>')
 return '<div id="vsb_content_1625">'+''.join(rows)+'</div>'
class DLUTRosterTests(unittest.TestCase):
 def test_preserves_name_padding_without_inventing_research(self):
  rows=parse_index(fixture().encode());self.assertEqual(len(rows),47)
  self.assertTrue(all(not x['direction'] and x['profile_url']==INDEX for x in rows))
  self.assertEqual(rows[0]['name'],'教师一');self.assertEqual(rows[0]['source_group'],'软件与理论研究所')
 def test_rejects_ambiguous_spacing_and_count_changes(self):
  for source in [fixture().replace(' '*8,' '),fixture().replace('教    师一','教      师一'),fixture().replace('系统结构研究所','未知研究所')]:
   with self.assertRaises(ValueError):parse_index(source.encode())
 def test_snapshot_contains_reviewed_names_and_no_guessed_profiles(self):
  d=json.loads(Path('data/dlut-cs-roster.json').read_text());self.assertEqual(len(d['entries']),47)
  self.assertTrue(any(x['name']=='林恺' for x in d['entries']));self.assertTrue(any(x['name']=='王凡' for x in d['entries']))
  self.assertTrue(all(x['profile_url']==INDEX and not x['direction'] for x in d['entries']))
if __name__=='__main__':unittest.main()
