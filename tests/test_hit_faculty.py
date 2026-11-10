import json
import unittest
from pathlib import Path
from service.hit_faculty import INDEX, KEYS, parse_index

def fixture():
 counts=[60,28,32,56,16,4];titles=list(KEYS);out=[];offset=0
 for page in range(2):
  out.append(f'<div id="wp_content_w6_{page}">')
  for j in (range(2) if page==0 else range(2,6)):
   title=titles[j];out.append('<h1>'+title+'</h1><table>')
   if j!=5:out.append('<tr><td colspan="4">研究中心</td></tr>')
   for n in range(counts[j]//4):
    cells=''.join('<td>测'+chr(0x4e00+offset+n*4+k)+'</td>' for k in range(4))
    out.append('<tr>'+cells+'</tr>')
   offset+=counts[j];out.append('</table>')
  out.append('</div>')
 return ''.join(out).encode()
class HITFacultyTests(unittest.TestCase):
 def test_separates_departments_and_keeps_directory_only_links(self):
  result=parse_index(fixture());self.assertEqual([len(x['entries']) for x in result.values()],[60,28,32,56,16,4])
  self.assertTrue(all(x['profile_url']==INDEX and not x['direction'] for p in result.values() for x in p['entries']))
 def test_rejects_missing_department_or_malformed_row(self):
  for body in (fixture().replace('人工智能学院'.encode(),'智能研究院'.encode()),fixture().replace(b'colspan="4"',b'colspan="3"',1)):
   with self.subTest(body=body[:20]),self.assertRaises(ValueError):parse_index(body)
 def test_snapshot_counts_and_school_membership(self):
  expected=[70,35,41,75,23,2];all_entries=[]
  for key,count in zip(KEYS.values(),expected):
   data=json.loads(Path('data/'+key+'.json').read_text());self.assertEqual(data['source_url'],INDEX);self.assertEqual(len(data['entries']),count);all_entries.extend(data['entries'])
  self.assertEqual(len(all_entries),246)
  ai=json.loads(Path('data/hit-ai-faculty.json').read_text())['entries']
  self.assertTrue(any(x['name']=='车万翔' and x['source_group']=='社会计算与交互机器人研究中心' for x in ai))
  cs=json.loads(Path('data/hit-cs-faculty.json').read_text())['entries']
  self.assertTrue(any(x['name']=='蔡则苏' and x['source_group']=='智能机器人研究中心' for x in cs))
  editor=json.loads(Path('data/hit-editor-faculty.json').read_text())['entries']
  self.assertTrue(all(x['source_group']=='' for x in editor))
if __name__=='__main__':unittest.main()
