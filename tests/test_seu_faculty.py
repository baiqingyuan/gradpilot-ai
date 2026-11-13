import json
import unittest
from pathlib import Path
from service.seu_faculty import INDEX,GROUPS,parse_index
def html():
 rows=[]
 for group in GROUPS:
  rows.append(f'<h2>{group}</h2>')
  for i in range(20):rows.append(f'<p class="ry-xm"><a href="https://cs.seu.edu.cn/t{i}/main.htm">教师{chr(0x4e00+i)}</a></p>')
 return '<div id="wp_content_w6_0">'+''.join(rows)+'</div>'
class SEUFacultyTests(unittest.TestCase):
 def test_associations_keep_official_groups(self):
  rows=parse_index(html().encode());self.assertEqual(len(rows),120)
  self.assertEqual(rows[0]['direction'],'网络计算');self.assertEqual(rows[20]['direction'],'数据科学')
 def test_rejects_wrong_groups_duplicate_association_and_external_links(self):
  for s in [html().replace('网络计算','未知分组'),html().replace('/t1/','/t0/').replace('教师丁','教师一'),html().replace('https://cs.seu.edu.cn/t1/main.htm','https://evil.example/profile')]:
   with self.assertRaises(ValueError):parse_index(s.encode())
 def test_seed_retains_homonyms_and_falls_back_from_http_profiles(self):
  d=json.loads(Path('data/seu-faculty-by-research.json').read_text());rows=d['entries']
  self.assertEqual(len(rows),143);self.assertEqual(len({r['direction'] for r in rows}),6)
  wang=[r for r in rows if r['name']=='王帅'];self.assertEqual(len(wang),2);self.assertNotEqual(wang[0]['profile_url'],wang[1]['profile_url'])
  self.assertEqual(sum(r['profile_url']==INDEX for r in rows),3)
if __name__=='__main__':unittest.main()
