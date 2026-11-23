import unittest

from service import ntu_faculty


def fixture(count=100, duplicate=False, foreign=False):
    cards = []
    for i in range(count):
        slug = 'Test-0' if duplicate else f'Test-{i}'
        host = 'example.com' if foreign and i == 0 else 'dr.ntu.edu.sg'
        biography = ('My research focuses on LLMs and natural language processing.'
                     if i == 0 else 'Previously worked in an office that uses LLMs.')
        cards.append(
            f'<div class="img-card__body"><h3 class="img-card__title">'
            f'<a href="https://{host}/entities/person/{slug}">Asst Prof Scholar {i}</a></h3>'
            '<a href="mailto:example@example.edu">Contact</a>'
            f'<p class="img-card__desc">{biography}</p>'
            '<p class="img-card__desc">Appointments:<br/>'
            'Assistant Professor, College of Computing &amp; Data Science</p>'
            '<p class="img-card__desc">Keywords:<span class="interests">'
            'Artificial and Augmented Intelligence | Cyber Security and Forensics</span></p></div>'
        )
    return (f'<html><title>{ntu_faculty.TITLE}</title>' + ''.join(cards) + '</html>').encode()


class NtuFacultyTests(unittest.TestCase):
    def test_extracts_profiles_and_explicit_topics_without_contact_details(self):
        rows = ntu_faculty.parse_directory(fixture())
        self.assertEqual(100, len(rows))
        self.assertEqual('Assistant Professor', rows[0]['role'])
        self.assertIn('大语言模型', rows[0]['direction'])
        self.assertIn('网络安全', rows[0]['direction'])
        self.assertNotIn('大语言模型', rows[1]['direction'])
        self.assertNotIn('example@example.edu', str(rows))

    def test_rejects_truncation_duplicate_profiles_and_foreign_links(self):
        for body in (fixture(60), fixture()[:-7], fixture(duplicate=True), fixture(foreign=True)):
            with self.assertRaises(ValueError):
                ntu_faculty.parse_directory(body)
