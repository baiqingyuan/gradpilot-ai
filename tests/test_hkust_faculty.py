import unittest
from service.hkust_faculty import HEADERS, parse_directory


def directory(category='Regular', count=53, area='Artificial Intelligence'):
    header = ''.join(f'<th>{column}</th>' for column in HEADERS)
    rows = ''.join(
        f'<tr><td><a href="profile/t{i}">Faculty {i}<br>教師</a></td>'
        '<td>Professor</td><td>private@example.edu</td><td>1234</td><td>Office</td>'
        f'<td><span title="{area}">AI</span></td></tr>'
        for i in range(count)
    )
    return (
        f'<li id="selected"><a>{category}</a></li><table class="table">'
        f'<thead><tr>{header}</tr></thead><tbody>{rows}</tbody></table>'
    ).encode()


class HKUSTFacultyTests(unittest.TestCase):
    def test_exports_only_public_academic_fields_and_bilingual_areas(self):
        rows = parse_directory(directory())
        self.assertEqual(len(rows), 53)
        self.assertEqual(rows[0]['name'], 'Faculty 0 教師')
        self.assertEqual(rows[0]['direction'], '人工智能（Artificial Intelligence）')
        self.assertEqual(rows[0]['role'], 'Professor')
        self.assertNotIn('private@example.edu', repr(rows))
        self.assertNotIn('1234', repr(rows))

    def test_rejects_wrong_category_partial_rows_and_unknown_area(self):
        for body in (directory(category='Visiting'), directory(count=8), directory(area='Unknown')):
            with self.assertRaises(ValueError):
                parse_directory(body)

    def test_rejects_duplicate_and_external_profile_links(self):
        for link in (b'profile/t0', b'https://example.org/t1'):
            with self.assertRaises(ValueError):
                parse_directory(directory().replace(b'profile/t1"', link + b'"', 1))
