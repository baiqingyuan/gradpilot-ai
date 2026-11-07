import unittest
from service.oxford_faculty import parse_index

def fixture():
 # Identical display names are allowed; each profile must be a distinct URL.
 rows=''.join(f'<li class="personIndex"><a href="/people/Person.{i}"><span itemprop="name">Jane Doe</span></a></li>' for i in range(50))
 return ('<ul>'+rows+'</ul>').encode()
class OxfordTests(unittest.TestCase):
 def test_official_directory_without_inferred_directions(self):
  rows=parse_index(fixture());self.assertEqual(len(rows),50);self.assertEqual(rows[0]['name'],'Jane Doe')
  self.assertEqual(rows[0]['direction'],'');self.assertEqual(rows[0]['role'],'')
 def test_rejects_short_or_external_index(self):
  with self.assertRaises(ValueError):parse_index(b'<html>maintenance</html>')
  with self.assertRaises(ValueError):parse_index(fixture().replace(b'/people/Person.0',b'https://evil.example/people/Person.0'))
 def test_duplicate_profile_is_rejected(self):
  with self.assertRaises(ValueError):parse_index(fixture().replace(b'/people/Person.1',b'/people/Person.0',1))
