from datetime import date, timedelta
from unittest import TestCase
from unittest.mock import patch

from service import cuhk_faculty, monitor


def directory(count=79):
    headers = ''.join(f'<th>{head}</th>' for head in cuhk_faculty.HEADERS)
    rows = ''.join(
        f'<tr><td></td><td><a href="/people/faculty/p{i}/">Faculty {i}</a></td>'
        '<td>private.example</td><td>555-0000</td><td>Office C</td>'
        f'<td>{"In Memoriam" if i == 0 else "Associate Professor"}</td>'
        '<td>Artificial Intelligence, Deep Learning</td>'
        '<td>Hidden area</td><td>Hidden interest</td><td></td><td></td></tr>'
        for i in range(count)
    )
    return f'<table id="{cuhk_faculty.TABLE_ID}"><tr>{headers}</tr>{rows}</table>'.encode()


class CUHKFacultyTests(TestCase):
    def test_excludes_memorial_and_hidden_fields_and_preserves_visible_research_areas(self):
        rows = cuhk_faculty.parse_directory(directory())
        self.assertEqual(len(rows), 78)
        self.assertEqual(rows[0]['name'], 'Faculty 1')
        self.assertEqual(rows[0]['direction'], '人工智能（Artificial Intelligence）；深度学习（Deep Learning）')
        self.assertEqual(rows[0]['role'], 'Associate Professor')
        self.assertEqual(rows[0]['profile_url'], 'https://www.cse.cuhk.edu.hk/people/faculty/p1/')
        for excluded in ('private.example', '555-0000', 'Office C', 'Hidden interest', 'Hidden area'):
            self.assertNotIn(excluded, repr(rows))

    def test_unexpected_tables_duplicate_links_and_unreviewed_areas_fail_closed(self):
        for body in (
            directory(8),
            directory().replace(b'footable_150', b'another-list'),
            directory().replace(b'p2/"', b'p1/"'),
            directory().replace(b'Deep Learning', b'Unreviewed category'),
        ):
            with self.assertRaises(ValueError):
                cuhk_faculty.parse_directory(body)

    def test_external_or_insecure_faculty_links_fall_back_to_the_official_list(self):
        for href in ('https://other.example.edu/p1/', 'http://www.cse.cuhk.edu.hk/p1/', 'https://www.cse.cuhk.edu.hk.evil.example/p1/'):
            rows = cuhk_faculty.parse_directory(directory().replace(b'/people/faculty/p1/', href.encode()))
            self.assertEqual(rows[0]['profile_url'], cuhk_faculty.INDEX)

    def test_refresh_parsing_failure_does_not_overwrite_database(self):
        with (patch.dict('os.environ', {'SUPABASE_SECRET_KEY': 'test-not-a-real-key'}),
              patch.object(cuhk_faculty, 'allowed', return_value=True),
              patch.object(cuhk_faculty.time, 'sleep'),
              patch.object(cuhk_faculty, 'fetch', return_value=directory(8)),
              patch.object(cuhk_faculty, 'database_call') as write):
            with self.assertRaises(ValueError):
                cuhk_faculty.run()
            write.assert_not_called()

    def test_all_cuhk_sources_rotate_with_unique_page_keys(self):
        start = date(2026, 11, 18)
        entries = [monitor.cuhk_sources(start+timedelta(days=i))[0]
                   for i in range(len(monitor.CUHK_ADMISSION_SOURCES))]
        self.assertCountEqual(entries, monitor.CUHK_ADMISSION_SOURCES)
        self.assertEqual(len({key for key, _, _ in entries}), len(entries))
        self.assertEqual(len({url for _, _, url in entries}), len(entries))
