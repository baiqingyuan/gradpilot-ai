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

class MonitorRunTests(unittest.TestCase):
 def test_success_blocked_and_fetch_failure_are_recorded_without_false_change(self):
  from service import monitor
  records=[]
  def db(base,key,path,method='GET',data=None):
   if method=='GET': return [{'digest':'a'*64}]
   records.append(data)
  def fetch_page(url,limit=monitor.MAX_BYTES):
   if url.endswith('/broken'): raise OSError('offline')
   return b'new page'
  sources=(('ok','A','https://x.example/ok'),('blocked','B','https://x.example/blocked'),('broken','C','https://x.example/broken'))
  with patch.object(monitor,'SOURCES',sources), patch.object(monitor,'database_call',side_effect=db), patch.object(monitor,'allowed',side_effect=lambda u:not u.endswith('/blocked')), patch.object(monitor,'fetch',side_effect=fetch_page), patch.object(monitor.time,'sleep'), patch.dict('os.environ',{'SUPABASE_URL':'https://testproject.supabase.co','SUPABASE_SECRET_KEY':'fake-test-key'}):
   self.assertEqual(monitor.run(),1)
  self.assertEqual([r['status'] for r in records],['changed','blocked','error'])
  self.assertIsNone(records[1]['digest']); self.assertIsNone(records[2]['digest'])
