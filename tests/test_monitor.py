import hashlib
import unittest
from unittest.mock import patch
from service.monitor import allowed, classify, content_hash, database_url

class MonitorTests(unittest.TestCase):
 def test_hash_normalizes_whitespace(self):
  self.assertEqual(content_hash(b'a  b\n c'),content_hash(b'a b c'))
  self.assertNotEqual(content_hash(b'a b c'),content_hash(b'a b d'))
 def test_baseline_and_change(self):
  self.assertEqual(classify('new',None),'baseline')
  self.assertEqual(classify('same','same'),'unchanged')
  self.assertEqual(classify('new','old'),'changed')
 def test_robots_disallow_and_allow(self):
  with patch('service.monitor.fetch',return_value=b'User-agent: *\nDisallow: /private\n'):
   self.assertFalse(allowed('https://example.org/private'))
   self.assertTrue(allowed('https://example.org/public'))
 def test_invalid_db_host_rejected(self):
  with patch.dict('os.environ',{'SUPABASE_URL':'https://supabase.co.evil.example'}):
   with self.assertRaises(ValueError): database_url()
