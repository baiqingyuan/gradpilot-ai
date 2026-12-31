import hashlib
import unittest
from contextlib import ExitStack, contextmanager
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

@contextmanager
def only_monitor_sources(monitor, sources):
 with ExitStack() as stack:
  stack.enter_context(patch.object(monitor,'SOURCES',sources))
  stack.enter_context(patch.object(monitor,'registered_sources',return_value=sources))
  for provider in ('bnu','recommendation','hku','cuhk','cityu','polyu','hkbu','lingnan','eduhk',
                   'um','must','cityum','mpu','ntu','nus','smu','sutd','sydney'):
   stack.enter_context(patch.object(monitor,provider+'_sources',return_value=()))
  yield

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
  with only_monitor_sources(monitor,sources), patch.object(monitor,'database_call',side_effect=db), patch.object(monitor,'allowed',side_effect=lambda u, rules_cache=None:not u.endswith('/blocked')), patch.object(monitor,'fetch',side_effect=fetch_page), patch.object(monitor.time,'sleep'), patch.dict('os.environ',{'SUPABASE_URL':'https://testproject.supabase.co','SUPABASE_SECRET_KEY':'fake-test-key'}):
   self.assertEqual(monitor.run(),0)
  self.assertEqual([r['status'] for r in records],['changed','blocked','error'])
  self.assertIsNone(records[1]['digest']); self.assertIsNone(records[2]['digest'])

 def test_http_403_and_412_are_blocked_and_partial_failure_exits_zero(self):
  from urllib.error import HTTPError
  from service import monitor
  records=[]
  def db(base,key,path,method='GET',data=None,**_kwargs):
   if method=='GET': return [{'digest':'a'*64}]
   records.append(data)
  def fetch_page(url,limit=monitor.MAX_BYTES):
   if url.endswith('/forbidden'): raise HTTPError(url,403,'forbidden',{},None)
   if url.endswith('/precondition'): raise HTTPError(url,412,'precondition',{},None)
   return b'same page'
  sources=(('ok','A','https://x.example/ok'),('forbidden','B','https://x.example/forbidden'),('precondition','C','https://x.example/precondition'))
  with only_monitor_sources(monitor,sources), patch.object(monitor,'database_call',side_effect=db), patch.object(monitor,'allowed',return_value=True), patch.object(monitor,'fetch',side_effect=fetch_page), patch.object(monitor.time,'sleep'), patch.dict('os.environ',{'SUPABASE_URL':'https://testproject.supabase.co','SUPABASE_SECRET_KEY':'fake-test-key'}):
   self.assertEqual(monitor.run(),0)
  self.assertEqual([r['status'] for r in records],['changed','blocked','blocked'])
  self.assertIn('403',records[1]['detail']); self.assertIn('412',records[2]['detail'])

 def test_all_sources_failing_returns_nonzero(self):
  from service import monitor
  def db(base,key,path,method='GET',data=None,**_kwargs):
   if method=='GET': return None
  sources=(('broken','C','https://x.example/broken'),)
  with only_monitor_sources(monitor,sources), patch.object(monitor,'database_call',side_effect=db), patch.object(monitor,'allowed',return_value=True), patch.object(monitor,'fetch',side_effect=OSError('offline')), patch.object(monitor.time,'sleep'), patch.dict('os.environ',{'SUPABASE_URL':'https://testproject.supabase.co','SUPABASE_SECRET_KEY':'fake-test-key'}):
   self.assertEqual(monitor.run(),1)

 def test_registered_sources_include_every_allowlisted_page_once(self):
  from service.monitor import registered_sources, SOURCES, BNU_CODES, RECOMMEND_SOURCES, HKU_ADMISSION_SOURCES, SYDNEY_SOURCES
  rows=registered_sources(); keys=[row[0] for row in rows]
  self.assertEqual(len(keys),len(set(keys)))
  self.assertTrue(set(key for key,_,_ in SOURCES)<=set(keys))
  self.assertTrue({'bnu-2027-dept-'+code for code in BNU_CODES}<=set(keys))
  self.assertTrue({row[0] for row in RECOMMEND_SOURCES}<=set(keys))
  self.assertTrue({row[0] for row in HKU_ADMISSION_SOURCES}<=set(keys))
  self.assertTrue({row[0] for row in SYDNEY_SOURCES}<=set(keys))
  self.assertGreater(len(rows),len(SOURCES)+len(BNU_CODES))

 def test_summary_lists_changed_blocked_and_error_ids(self):
  from service.monitor import monitor_summary
  text=monitor_summary([
   {'source_key':'ok','status':'unchanged'},
   {'source_key':'moved','status':'changed'},
   {'source_key':'walled','status':'blocked'},
   {'source_key':'down','status':'error'},
  ])
  self.assertIn('总计：4',text); self.assertIn('moved',text); self.assertIn('walled',text); self.assertIn('down',text)

 def test_run_fetches_each_hosts_robots_policy_once(self):
  from service import monitor
  fetched=[]
  def fetch_page(url,limit=monitor.MAX_BYTES):
   fetched.append(url)
   if url.endswith('/robots.txt'): return b'User-agent: *\nAllow: /\n'
   return b'page'
  def db(base,key,path,method='GET',data=None):
   if method=='GET': return None
  sources=(('one','A','https://uni.example/a'),('two','B','https://uni.example/b'))
  with only_monitor_sources(monitor,sources), patch.object(monitor,'database_call',side_effect=db), patch.object(monitor,'fetch',side_effect=fetch_page), patch.object(monitor.time,'sleep'), patch.dict('os.environ',{'SUPABASE_URL':'https://testproject.supabase.co','SUPABASE_SECRET_KEY':'fake-test-key'}):
   self.assertEqual(monitor.run(),0)
  self.assertEqual([url for url in fetched if url.endswith('/robots.txt')],['https://uni.example/robots.txt'])

class DiscoveryTests(unittest.TestCase):
 def test_candidates_stay_on_source_domain_and_are_not_invented(self):
  from service.discovery import extract_candidates
  html='''<a href="/notice/123#section">2027年研究生招生公告</a><a href="/notice/123">重复招生公告</a><a href="https://evil.example/a">2027年硕士招生公告</a><a href="http://uni.example/a">2027年研究生招生公告</a><a href="javascript:alert(1)">2027年研究生招生公告</a><a href="/other">联系方式</a>'''.encode()
  rows=extract_candidates('one','大学','https://uni.example/notice/',html)
  self.assertEqual(len(rows),1);self.assertEqual(rows[0]['url'],'https://uni.example/notice/123');self.assertEqual(rows[0]['title'],'2027年研究生招生公告')
 def test_gb18030_and_limit(self):
  from service.discovery import extract_candidates
  html=''.join(f'<a href="/{i}">2027年硕士研究生招生公告{i}</a>' for i in range(40)).encode('gb18030')
  self.assertEqual(len(extract_candidates('one','大学','https://uni.example/list',html)),30)

class DiscoveryIntegrationTests(unittest.TestCase):
 def test_enabled_discovery_also_processes_unchanged_pages(self):
  from service import monitor
  writes=[]
  body=b'<a href="/admission">Graduate Admissions Applications 2027</a>'
  def db(base,key,path,method='GET',data=None,ignore_duplicates=False):
   if method=='GET': return [{'digest':monitor.content_hash(body)}]
   writes.append((path,data,ignore_duplicates))
  sources=(('one','University','https://uni.example/list'),)
  with only_monitor_sources(monitor,sources), patch.object(monitor,'database_call',side_effect=db), patch.object(monitor,'allowed',return_value=True), patch.object(monitor,'fetch',return_value=body), patch.object(monitor.time,'sleep'), patch.dict('os.environ',{'SUPABASE_URL':'https://testproject.supabase.co','SUPABASE_SECRET_KEY':'fake-test-key','ENABLE_SOURCE_DISCOVERY':'true'}):
   self.assertEqual(monitor.run(),0)
  self.assertEqual(writes[0][0],'source_candidates?on_conflict=source_key,url')
  self.assertTrue(writes[0][2]);self.assertEqual(writes[0][1][0]['url'],'https://uni.example/admission')
  self.assertEqual(writes[1][1]['status'],'unchanged')

class BinaryMonitorTests(unittest.TestCase):
 def test_pdf_hash_preserves_whitespace_changes(self):
  self.assertNotEqual(content_hash(b'%PDF-1.4\na  b'),content_hash(b'%PDF-1.4\na b'))

class RobotsRateTests(unittest.TestCase):
 def test_respects_crawl_delay_and_rejects_excessive_wait(self):
  with patch('service.monitor.fetch',return_value=b'User-agent: *\nCrawl-delay: 30\n'), patch('service.monitor.time.sleep') as sleep:
   self.assertTrue(allowed('https://example.org/path'));sleep.assert_called_once_with(30.0)
  with patch('service.monitor.fetch',return_value=b'User-agent: *\nCrawl-delay: 90\n'), patch('service.monitor.time.sleep') as sleep:
   self.assertFalse(allowed('https://example.org/path'));sleep.assert_not_called()

class BNUSchedulingTests(unittest.TestCase):
 def test_all_departments_are_checked_once_in_seven_days(self):
  from datetime import date,timedelta
  from service.monitor import BNU_CODES,bnu_sources
  days=[bnu_sources(date(2026,11,10)+timedelta(days=i)) for i in range(7)]
  self.assertTrue(all(group[0][0]=='bnu-2027-index' for group in days))
  departments=[source[0] for group in days for source in group[1:]]
  self.assertEqual(len(departments),33);self.assertEqual(len(set(departments)),33)
  self.assertEqual(set(departments),{'bnu-2027-dept-'+code for code in BNU_CODES})
  import json
  from pathlib import Path
  data=json.loads(Path('data/bnu-masters-2027.json').read_text())
  self.assertEqual(set(BNU_CODES),{entry['department_code'] for entry in data['entries']})
  self.assertTrue(all(source[2].startswith('https://yz.bnu.edu.cn/content/zyml/2027/') for group in days for source in group))

class RecommendationSchedulingTests(unittest.TestCase):
 def test_each_official_notice_is_scheduled_once_per_week(self):
  from datetime import date,timedelta
  from service.monitor import recommendation_sources, RECOMMEND_SOURCES
  checks=[x for day in range(7) for x in recommendation_sources(date(2026,11,10)+timedelta(days=day))]
  self.assertEqual(set(checks),set(RECOMMEND_SOURCES));self.assertEqual(len(checks),5)
  self.assertTrue(all(item[2].startswith('https://') for item in checks))

class EdUHKMonitorTests(unittest.TestCase):
 def test_provisional_programme_status_change_keeps_same_official_source_identity(self):
  from datetime import date, timedelta
  from service import monitor

  day = date(2026,11,19)
  keys = {monitor.eduhk_sources(day + timedelta(days=i))[0][0] for i in range(5)}
  self.assertEqual(keys, set(monitor.EDUHK_TITLES))
  prefix = 'Master of Science in Cyber Security [MSc(CS)]'
  def body(title):
   return f'<title>{title}</title>'.encode()
  suffix = monitor.AAPSEF_TITLE_SUFFIX
  pending = monitor.source_digest('eduhk-cyber',body(prefix + ' [*Subject to University’s Approval]' + suffix))
  approved = monitor.source_digest('eduhk-cyber',body(prefix + suffix))
  self.assertEqual(classify(approved,pending),'changed')
  with self.assertRaises(ValueError):
   monitor.source_digest('eduhk-cyber',body('Sign In' + suffix))

class MacauMonitorTests(unittest.TestCase):
 def test_rotation_includes_fee_announcement_and_validates_source_pages(self):
  from datetime import date, timedelta
  from service import monitor

  day = date(2026,11,19)
  keys = {monitor.um_sources(day + timedelta(days=i))[0][0] for i in range(6)}
  self.assertEqual(keys, set(monitor.UM_TITLES))
  for key,title in monitor.UM_TITLES.items():
   self.assertTrue(monitor.source_digest(key,f'<title>{title}</title>'.encode()))
   with self.assertRaises(ValueError):
    monitor.source_digest(key,b'<title>Sign In</title>')
  self.assertNotIn('um-fic-admission',monitor.UM_LARGER_PAGES)
  self.assertIn('um-fees',monitor.UM_LARGER_PAGES)

class MustMonitorTests(unittest.TestCase):
 def test_rotation_and_pdf_validation(self):
  from datetime import date, timedelta
  from service import monitor

  day = date(2026,11,19)
  keys = {monitor.must_sources(day + timedelta(days=i))[0][0] for i in range(10)}
  self.assertEqual(keys, set(monitor.MUST_TITLES) | set(monitor.MUST_FEE_FILES))
  for key in monitor.MUST_FEE_FILES:
   self.assertTrue(monitor.source_digest(key,b'%PDF-1.6\n%%EOF\n'))
   with self.assertRaises(ValueError):
    monitor.source_digest(key,b'<title>Maintenance</title>')
   with self.assertRaises(ValueError):
    monitor.source_digest(key,b'%PDF-1.6\n')

 def test_cached_robots_policy_still_applies_to_each_path(self):
  from service import monitor

  cache={}
  with patch.object(monitor,'fetch',return_value=b'User-agent: *\nDisallow: /private\n') as fetch_rules:
   self.assertTrue(monitor.allowed('https://fie.must.edu.mo/public',cache))
   self.assertFalse(monitor.allowed('https://fie.must.edu.mo/private',cache))
   fetch_rules.assert_called_once()

class MacauCityUMonitorTests(unittest.TestCase):
 def test_scan_covers_both_prospectuses_with_bounded_size_and_valid_pdf(self):
  from datetime import date, timedelta
  from service import monitor

  day=date(2026,11,19)
  keys={monitor.cityum_sources(day+timedelta(days=i))[0][0] for i in range(5)}
  self.assertEqual(keys,set(monitor.CITYUM_TITLES) | set(monitor.CITYUM_PROSPECTUSES))
  for key in monitor.CITYUM_PROSPECTUSES:
   self.assertEqual(monitor.SOURCE_BYTE_LIMITS[key],8*monitor.MAX_BYTES)
   self.assertTrue(monitor.source_digest(key,b'%PDF-1.6\n%%EOF\n'))
   with self.assertRaises(ValueError):
    monitor.source_digest(key,b'%PDF-1.6\n')


class MpuMonitorTests(unittest.TestCase):
 def test_rotation_and_page_validation(self):
  from datetime import date, timedelta
  from service import monitor

  day=date(2026,11,19)
  scheduled=[monitor.mpu_sources(day+timedelta(days=i))[0] for i in range(7)]
  self.assertEqual({row[0] for row in scheduled}, set(monitor.MPU_MARKERS))
  for key,_,url in scheduled:
   self.assertTrue(url.startswith('https://www.mpu.edu.mo/'))
   title='<title>Macao Polytechnic University</title>'
   heading,detail=monitor.MPU_MARKERS[key]
   self.assertTrue(monitor.source_digest(key,(title+heading+detail).encode()))
   with self.assertRaises(ValueError):
    monitor.source_digest(key,(title+heading).encode())


class NtuMonitorTests(unittest.TestCase):
 def test_programmes_and_both_admissions_calendars_are_rotated(self):
  from datetime import date, timedelta
  from service import monitor

  day=date(2026,11,23)
  keys={monitor.ntu_sources(day+timedelta(days=i))[0][0] for i in range(len(monitor.NTU_SOURCES))}
  self.assertEqual(keys,{row[0] for row in monitor.NTU_SOURCES})
  self.assertTrue({'ntu-coursework','ntu-research','ntu-phd','ntu-meng'} <= keys)
  for key,_,_,title in monitor.NTU_SOURCES:
   self.assertTrue(monitor.source_digest(key,f'<title>{title}</title>'.encode()))
   with self.assertRaises(ValueError):
    monitor.source_digest(key,b'<title>Service Unavailable</title>')


class NusMonitorTests(unittest.TestCase):
 def test_rolling_schedule_and_expected_programme_section(self):
  from datetime import date, timedelta
  from service import monitor

  day=date(2026,11,23)
  daily=[monitor.nus_sources(day+timedelta(days=n)) for n in range(9)]
  self.assertTrue(all(len(x)==2 for x in daily))
  self.assertEqual({row[0] for pair in daily for row in pair},set(monitor.NUS_SECTIONS))
  for key,_,_,title,section in monitor.NUS_SOURCES:
   html=f'<title>{title}</title>'
   self.assertTrue(monitor.source_digest(key,(html+section).encode()))
   with self.assertRaises(ValueError):
    monitor.source_digest(key,html.encode())


class SmuMonitorTests(unittest.TestCase):
 def test_rotation_and_guard_against_wrong_page(self):
  from datetime import date, timedelta
  from service import monitor

  day=date(2026,11,23)
  schedule=[monitor.smu_sources(day+timedelta(days=n)) for n in range(6)]
  self.assertTrue(all(len(x)==2 for x in schedule))
  self.assertEqual({row[0] for pair in schedule for row in pair},set(monitor.SMU_SECTIONS))
  for key,_,_,title,section in monitor.SMU_SOURCES:
   html=f'<title>{title}</title>'
   self.assertTrue(monitor.source_digest(key,(html+f'<h2>{section}</h2>').encode()))
   with self.assertRaises(ValueError):
    monitor.source_digest(key,html.encode())


class SutdMonitorTests(unittest.TestCase):
 def test_rotation_and_exact_programme_headings(self):
  from datetime import date, timedelta
  from html import escape
  from service import monitor

  day=date(2026,11,23)
  schedule=[monitor.sutd_sources(day+timedelta(days=i)) for i in range((len(monitor.SUTD_SOURCES)+1)//2)]
  self.assertEqual({r[0] for pair in schedule for r in pair}, set(monitor.SUTD_PROGRAMMES))
  for key,_,_,title,heading in monitor.SUTD_SOURCES:
   html=f'<title>{title}</title>'
   monitor.validate_source_page(key,(html+f'<h1>{escape(heading)}</h1>').encode())
   with self.assertRaises(ValueError):
    monitor.validate_source_page(key,(html+'<h1>Another programme</h1>').encode())

class SydneyMonitorTests(unittest.TestCase):
 def test_four_day_window_contains_all_official_sources(self):
  from datetime import date,timedelta
  from service import monitor
  days=[monitor.sydney_sources(date(2026,11,23)+timedelta(days=i)) for i in range(4)]
  self.assertTrue(all(len(day)==2 for day in days))
  self.assertEqual({key for day in days for key,_,_ in day},set(monitor.SYDNEY_MARKERS))

 def test_tracks_dates_in_rich_text_but_ignores_scripts_and_rejects_missing_sections(self):
  from service import monitor
  key='sydney-application-dates'
  title=monitor.SOURCE_TITLES[key]
  def payload(deadline='1 December',script='tracking A',heading='Application closing date'):
   return f'<title>{title}</title><div class="cmp-text"><script>{script}</script><table><tr><th>{heading}</th><td>Semester 1</td><td>{deadline}</td></tr></table></div>'.encode()
  digest=monitor.source_digest(key,payload())
  self.assertEqual(digest,monitor.source_digest(key,payload(script='tracking B')))
  self.assertNotEqual(digest,monitor.source_digest(key,payload(deadline='8 December')))
  with self.assertRaises(ValueError):monitor.source_digest(key,payload(heading='Verify you are a human'))
  with self.assertRaises(ValueError):monitor.source_digest(key,payload()[:-6])
