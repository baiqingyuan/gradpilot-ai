import unittest
from unittest.mock import patch

from service import run_all_faculty_refresh as refresh


class FacultyRefreshTests(unittest.TestCase):
    def test_jobs_cover_every_registered_faculty_script(self):
        scripts = {script for _, script, _ in refresh.JOBS}
        self.assertIn('mentor_catalog.py', scripts)
        self.assertIn('polyu_faculty.py', scripts)
        self.assertIn('hust_faculty.py', scripts)
        self.assertEqual(len(refresh.JOBS), len({key for key, _, _ in refresh.JOBS}))
        self.assertGreaterEqual(len(refresh.JOBS), 39)

    def test_blocked_timeout_and_layout_failures_are_classified(self):
        self.assertEqual(refresh.classify_failure('ECNU faculty refresh failed: HTTP Error 412: Precondition Failed')[0], 'blocked')
        self.assertEqual(refresh.classify_failure('Cambridge faculty refresh failed: <urlopen error [Errno 101] Network is unreachable>')[0], 'blocked')
        self.assertEqual(refresh.classify_failure('PolyU faculty refresh failed: unrecognised PolyU DSAI research area directory')[0], 'needs_review')
        self.assertEqual(refresh.classify_failure('HIT faculty refresh failed: HTTP Error 301: Moved Permanently')[0], 'error')

    def test_one_school_failure_does_not_stop_the_rest(self):
        calls = []
        def runner(key, script, args):
            calls.append(key)
            if key == 'ecnu':
                return {'school': key, 'status': 'blocked', 'detail': 'HTTP Error 412'}
            return {'school': key, 'status': 'ok', 'detail': 'refreshed'}
        with patch.object(refresh, 'write_step_summary'):
            self.assertEqual(refresh.run('all', runner=runner), 0)
        self.assertEqual(calls[0], refresh.JOBS[0][0])
        self.assertIn('ecnu', calls)
        self.assertEqual(len(calls), len(refresh.JOBS))

    def test_only_runs_one_school(self):
        calls = []
        def runner(key, script, args):
            calls.append((key, script, args))
            return {'school': key, 'status': 'ok', 'detail': 'refreshed'}
        with patch.object(refresh, 'write_step_summary'):
            self.assertEqual(refresh.run('nankai-associate', runner=runner), 0)
        self.assertEqual(calls, [('nankai-associate', 'nankai_faculty.py', ('--associate',))])

    def test_all_failures_return_nonzero(self):
        def runner(key, script, args):
            return {'school': key, 'status': 'error', 'detail': 'offline'}
        with patch.object(refresh, 'write_step_summary'):
            self.assertEqual(refresh.run('hku', runner=runner), 1)
