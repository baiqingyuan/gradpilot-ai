import os
import unittest
from unittest.mock import patch

from service import must_faculty


def directory():
    rows = ''.join(
        '<li class="hover-scale-1"><div class="name-hover">'
        f'<a href="">{index}测试老师{"*" if index < 51 else ""}</a></div>'
        '<div class="italic">助理教授</div></li>'
        for index in range(62)
    )
    return ('<h1>计算机科学与工程学院 硕士及博士学位导师</h1>'
            f'<div>{must_faculty.SUPERVISION_RULE}</div>'
            f'<ul id="personnel-detail"><li><ul>{rows}</ul></li></ul>').encode()


class MustFacultyTests(unittest.TestCase):
    def test_official_asterisk_has_explicit_meaning_and_missing_profiles_fall_back(self):
        rows = must_faculty.parse_directory(directory(), '1447')
        self.assertEqual(len(rows), 62)
        self.assertEqual(sum('可指导博士及硕士' in row['role'] for row in rows), 51)
        self.assertNotIn('*',rows[0]['name'])
        self.assertEqual(rows[0]['profile_url'],must_faculty.directory_url('1447'))
        with self.assertRaises(ValueError):
            must_faculty.parse_directory(directory().replace(b'*</a>',b'</a>'), '1447')
        with self.assertRaises(ValueError):
            must_faculty.parse_directory(directory().replace(must_faculty.SUPERVISION_RULE.encode(),b''), '1447')
        with self.assertRaises(ValueError):
            must_faculty.parse_directory(directory()[:-5], '1447')
        safe = 'https://fie.must.edu.mo/id-1447/person/view/id-1234.html?locale=zh_CN'
        self.assertEqual(must_faculty.canonical_profile(safe,'1447'), safe)
        self.assertEqual(must_faculty.canonical_profile(safe.replace('.mo/', '.mo.test/'),'1447'),
                         must_faculty.directory_url('1447'))

    def test_research_tags_are_bound_to_the_verified_name_and_labelled_section(self):
        body = b'''<main><div class="name">Teacher One</div>
<div class="resume-detail"><p><strong>Research Area</strong></p>
<p>Computer Vision</p><p>Large Language Models</p>
<p><strong>Working Experience</strong></p>
<p>Computer Graphics and Blockchain</p></div></main>'''
        self.assertEqual(must_faculty.parse_interests(body,'Teacher One'),'大语言模型；计算机视觉')
        with self.assertRaises(ValueError):
            must_faculty.parse_interests(body,'Teacher Two')

    def test_refresh_keeps_database_unchanged_if_one_roster_fails(self):
        with (
            patch.object(must_faculty, 'retrieve', side_effect=[b'valid', ValueError('failed')]),
            patch.object(must_faculty, 'parse_directory', return_value=[]),
            patch.object(must_faculty, 'database_call') as write,
            patch.dict(os.environ, {'SUPABASE_SECRET_KEY':'test-only'}),
        ):
            with self.assertRaises(ValueError):
                must_faculty.refresh()
            write.assert_not_called()
