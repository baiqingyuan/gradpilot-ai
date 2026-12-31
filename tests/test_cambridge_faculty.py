import unittest
from service.cambridge_faculty import INDEX, parse_index

def fixture(count=30):
 rows=[]
 for i in range(count):
  href=f'https://www.cst.cam.ac.uk/people/name{i}' if i%2==0 else f'https://www.cst.cam.ac.uk/~name{i}/'
  rows.append(f'<tr id="name{i}"><td class="name"><a href="{href}">Doe, Jane</a></td><td class="room">SN12</td><td class="phone">7-60000</td><td class="crsid">name{i}</td></tr>')
 return ('<table class="directory"><tbody>'+''.join(rows)+f'</tbody></table><p><span class="count"><span id="count">{count}</span> people listed</span></p>').encode()

class CambridgeTests(unittest.TestCase):
 def test_retains_official_directory_names_and_never_invents_directions(self):
  rows=parse_index(fixture());self.assertEqual(len(rows),30);self.assertEqual(rows[0]['name'],'Doe, Jane')
  self.assertEqual(rows[0]['direction'],'');self.assertEqual(rows[0]['profile_url'],'https://www.cst.cam.ac.uk/people/name0')
  self.assertEqual(rows[1]['profile_url'],'https://www.cst.cam.ac.uk/~name1/')
  self.assertNotIn('7-60000',str(rows));self.assertTrue(INDEX.endswith('/people/academic.html'))
 def test_rejects_changed_count_and_external_profile(self):
  with self.assertRaises(ValueError):parse_index(fixture().replace(b'>30</span> people',b'>31</span> people'))
  with self.assertRaises(ValueError):parse_index(fixture().replace(b'https://www.cst.cam.ac.uk/people/name0',b'https://evil.example/name0'))
 def test_rejects_duplicate_profile(self):
  with self.assertRaises(ValueError):parse_index(fixture().replace(b'https://www.cst.cam.ac.uk/~name1/',b'https://www.cst.cam.ac.uk/people/name0',1))
