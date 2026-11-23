import json
import unittest

from service import nus_faculty


def fixture(count=180, invalid_url=False):
    labels = list(nus_faculty.AREAS)
    area_map = ',\n'.join(f'{str(i+1)!r}: {label!r}' for i,label in enumerate(labels))
    people = []
    for i in range(count):
        dept = list(nus_faculty.DEPARTMENTS)[i % 2]
        base = 'https://example.org' if invalid_url and not i else 'https://www.comp.nus.edu.sg'
        people.append(
            '{division: "All",\n'
            f'name: "Example {i}",\n'
            'category: \'f\',\n'
            f'deptList: {json.dumps(dept)},\n'
            'appt: ["Associate Professor"],\n'
            f"bio: '{base}/cs/people/person-{i}',\n"
            "area: ['all', '1', '3'],\n"
            'emailImg: "private@example.org",\n'
            '},'
        )
    admin = ('{division: "All",\ncategory: \'s\',\nname: "Fixture administrator",\n},')
    return (f'<html><title>{nus_faculty.TITLE}</title><script>var blog_list = new Vue({{\n'
            'areaHash: {'+area_map+'},\ndirectory: [\n'+admin+'\n'+'\n'.join(people)
            +'\n]});</script></html>').encode()


class NusFacultyTests(unittest.TestCase):
    def test_directory_has_only_academic_records_and_public_subjects(self):
        rows = nus_faculty.parse_directory(fixture())
        self.assertEqual(len(rows), 180)
        self.assertEqual(rows[0]['direction'], '人工智能；网络安全')
        self.assertEqual(set(rows[0]), {'name','role','source_group','profile_url','direction'})
        self.assertNotIn('private@example.org', str(rows))

    def test_rejects_incomplete_or_unofficial_records(self):
        for untrusted in (fixture(15), fixture()[:-7], fixture(invalid_url=True)):
            with self.assertRaises(ValueError):
                nus_faculty.parse_directory(untrusted)

    def test_lab_focus_requires_an_explicit_named_principal_investigator(self):
        person = {'name':'Kenji KAWAGUCHI','profile_url':nus_faculty.LLM_PROFILE,'direction':'人工智能'}
        body = (b'<b>Name: Kenji Kawaguchi</b><p>Research interests in our lab at NUS: '
                b'Large Language Models and Deep Learning</p><h2>ABOUT OUR LAB</h2>')
        with self.assertRaises(ValueError):
            nus_faculty.add_lab_focus([person],body.replace(b'Kenji Kawaguchi',b'Another Person'))
        nus_faculty.add_lab_focus([person],body)
        self.assertEqual(person['direction'],'人工智能；大语言模型；深度学习')
