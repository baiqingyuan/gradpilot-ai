import json
import os
import unittest
from unittest.mock import patch

from service import macau_faculty


def roster(*, profile='/people/test/', research='Computer Vision, retrieval augmented generation',
           group='Professors'):
    return f'''人工智能系
<table id="stafflist">
  <tr><td colspan="2"><h4>{group}</h4></td></tr>
  <tr><td></td><td>
    <a class="staffname" href="{profile}">Example WONG, Ph.D.</a>
    <p>Ignored contact: example@um.edu.mo</p>
    <div class="research"><strong>Research Group:</strong> Blockchain</div>
    <div class="research"><strong>Research interests:</strong><br>{research}</div>
  </td></tr>
  <tr><td>&nbsp;</td></tr>
</table>'''.encode()


class MacauFacultyTests(unittest.TestCase):
    def setUp(self):
        self.source = macau_faculty.directory_url('aix')
        self.directory = {'aix': ('人工智能系', (1, 2), ('Professors',))}
        self.spec = patch.object(macau_faculty, 'DIRECTORIES', self.directory)
        self.spec.start()
        self.addCleanup(self.spec.stop)

    def test_only_labelled_research_and_official_profile_are_kept(self):
        [row] = macau_faculty.parse_directory(roster(), 'aix')
        self.assertEqual(row['name'], 'Example WONG')
        self.assertEqual(row['profile_url'], 'https://fic.um.edu.mo/people/test/')
        self.assertIn('计算机视觉', row['direction'])
        self.assertIn('检索增强生成', row['direction'])
        self.assertNotIn('区块链', row['direction'])
        self.assertNotIn('@um.edu.mo', json.dumps(row))

    def test_abnormal_or_truncated_directory_is_rejected(self):
        for body in (roster()[:-10], roster(group='Administrative Staff'),
                     roster().replace(b'Research interests:', b'Awards:')):
            with self.subTest(body=body):
                with self.assertRaises(ValueError):
                    macau_faculty.parse_directory(body, 'aix')

    def test_untrusted_profile_falls_back_to_official_directory(self):
        [row] = macau_faculty.parse_directory(roster(profile='https://fic.um.edu.mo.evil.test/people/x/'), 'aix')
        self.assertEqual(row['profile_url'], self.source)

    def test_refresh_does_not_write_if_one_department_fails(self):
        with (
            patch.object(macau_faculty, 'DIRECTORIES', {'csc': (), 'aix': ()}),
            patch.object(macau_faculty, 'allowed', side_effect=[True, False]),
            patch.object(macau_faculty, 'fetch', return_value=b'valid html'),
            patch.object(macau_faculty, 'parse_directory', return_value=[{'name':'Faculty 1'}]),
            patch.object(macau_faculty.time, 'sleep'),
            patch.object(macau_faculty, 'database_call') as write,
            patch.dict(os.environ, {'SUPABASE_SECRET_KEY':'test-only'}),
        ):
            with self.assertRaises(ValueError):
                macau_faculty.refresh()
            write.assert_not_called()
