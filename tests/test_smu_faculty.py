import json
import unittest

from service import smu_faculty


def fixture(total=75, wrong_department=False, duplicate=False):
    school = smu_faculty.SCHOOL
    profiles = []
    for i in range(total):
        index = 1 if duplicate else i+1
        profiles.append(dict(name=f'Example {i}',designation='Assistant Professor',
                             schools=['Another school'] if wrong_department else [school],
                             profile_types=['Full-time Faculty'],
                             profile_url=f'/faculty/profile/{index}/person-{index}',
                             research_area_paths=[school+'|||Artificial Intelligence and Data Science|||Machine Learning & Intelligence'],
                             open_research_area='Large Language Models' if i==0 else '',
                             email='person@example.edu'))
    data = dict(lockedSchools=[school],lockedProfileTypes=['Full-time Faculty'],profiles=profiles)
    return (f'<html><title>{smu_faculty.TITLE}</title>'
            '<script class="smu-faculty-instance-settings-json" type="application/json">'
            +json.dumps(data)+'</script></html>').encode()


class SmuFacultyTests(unittest.TestCase):
    def test_extracts_only_public_academic_metadata_and_explicit_topics(self):
        rows = smu_faculty.parse_directory(fixture())
        self.assertEqual(len(rows),75)
        self.assertEqual(rows[0]['direction'],'机器学习与人工智能；大语言模型')
        self.assertEqual(rows[1]['direction'],'机器学习与人工智能')
        self.assertNotIn('person@example.edu',str(rows))

    def test_rejects_truncated_or_incorrect_directory(self):
        for bad in (fixture(20),fixture()[:-7],fixture(wrong_department=True),fixture(duplicate=True)):
            with self.assertRaises(ValueError):
                smu_faculty.parse_directory(bad)
