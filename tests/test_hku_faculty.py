from datetime import date, timedelta
from unittest import TestCase
from unittest.mock import patch

from service import hku_faculty, monitor


def directory(division='computer-science', rows=31, count=31):
    cards = ''.join(
        f'<div><a href="https://www.cs.hku.hk/people/academic-staff/p{i}">'
        f'<div><h6>Prof. Faculty {i}</h6><p>Associate Professor</p>'
        '<div><p>office and email</p></div></div></a></div>'
        for i in range(rows)
    )
    return (
        '<select name="_sft_division[]">'
        f'<option value="{division}" data-sf-count="{count}" selected>Division</option>'
        '</select><div id="search-filter-results-335"><div>'
        f'{cards}</div></div>'
    ).encode()


class HKUFacultyTests(TestCase):
    def test_preserves_only_scoped_directory_fields(self):
        rows = hku_faculty.parse_directory(directory(), 'computer-science')
        self.assertEqual(len(rows), 31)
        self.assertEqual(rows[0]['name'], 'Prof. Faculty 0')
        self.assertEqual(rows[0]['role'], 'Associate Professor')
        self.assertEqual(rows[0]['direction'], '')
        self.assertEqual(rows[0]['source_group'], '计算机科学学部')
        self.assertNotIn('office and email', repr(rows))

    def test_incomplete_unfiltered_and_duplicate_cards_are_rejected(self):
        for body in (
            directory(rows=30),
            directory(division='ai-data-science'),
            directory().replace(b'/p1"', b'/p0"'),
        ):
            with self.assertRaises(ValueError):
                hku_faculty.parse_directory(body, 'computer-science')

    def test_unverified_external_link_falls_back_to_official_directory(self):
        body = directory().replace(b'https://www.cs.hku.hk/people/academic-staff/p0', b'https://example.edu/p0')
        row = hku_faculty.parse_directory(body, 'computer-science')[0]
        self.assertEqual(row['profile_url'], hku_faculty.directory_url('computer-science'))

    def test_refresh_keeps_both_existing_snapshots_when_one_directory_fails(self):
        with (patch.dict('os.environ', {'SUPABASE_SECRET_KEY': 'test-key'}),
              patch.object(hku_faculty, 'allowed', return_value=True),
              patch.object(hku_faculty.time, 'sleep'),
              patch.object(hku_faculty, 'fetch', side_effect=[directory(), b'<html></html>']),
              patch.object(hku_faculty, 'database_call') as write):
            with self.assertRaises(ValueError):
                hku_faculty.run()
            write.assert_not_called()

    def test_monitored_admissions_and_fee_pages_rotate(self):
        start = date(2026, 11, 18)
        seen = [monitor.hku_sources(start + timedelta(days=day))[0]
                for day in range(len(monitor.HKU_ADMISSION_SOURCES))]
        self.assertCountEqual(seen, monitor.HKU_ADMISSION_SOURCES)
