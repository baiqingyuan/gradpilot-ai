import unittest
from service.cambridge_faculty import parse_index

def fixture():
 rows=''.join(f'<tr><td class="views-field views-field-title"><a href="/people/name{i}">Jane Doe (emeritus)</a></td><td>private@example.edu</td></tr>' for i in range(30))
 return ('<table>'+rows+'</table><div class="view-footer">30 people</div>').encode()
class CambridgeTests(unittest.TestCase):
 def test_retains_emeritus_and_never_invents_directions(self):
  rows=parse_index(fixture());self.assertEqual(len(rows),30);self.assertEqual(rows[0]['name'],'Jane Doe (emeritus)')
  self.assertEqual(rows[0]['direction'],'');self.assertNotIn('private@example.edu',str(rows))
 def test_rejects_changed_count_and_external_profile(self):
  with self.assertRaises(ValueError):parse_index(fixture().replace(b'30 people',b'31 people'))
  with self.assertRaises(ValueError):parse_index(fixture().replace(b'/people/name0',b'https://evil.example/name0'))
 def test_rejects_duplicate_profile(self):
  with self.assertRaises(ValueError):parse_index(fixture().replace(b'/people/name1',b'/people/name0',1))
