from datetime import date, timedelta
from unittest import TestCase
from unittest.mock import patch

from service import cityu_faculty, monitor


def cs_page(count=52):
    cards = ''.join(
        f'<article class="person-card"><div class="profile"><a href="mailto:x@cityu.edu.hk">Email</a>'
        f'<a href="https://scholars.cityu.edu.hk/en/persons/p{i}">Profile</a></div>'
        f'<div class="name">Teacher {i}</div><div class="study">Graduate institution</div>'
        '<div class="position">Assistant Professor</div>'
        '<div class="interest"><div class="title">Research Interests:</div>Computer Vision</div></article>'
        for i in range(count)
    )
    return ('<div class="view-display-id-academic_staff_listing">'+cards+'</div>').encode()


def ds_page():
    cards = ''.join(
        f'<div class="staff-info"><a class="display-name" href="/people/faculty/{i}">Teacher {i}</a>'
        '<div class="staff-title">Professor<br><em>Personal education history</em></div>'
        '<div class="contact-information">555-0123</div>'
        '<div class="research-interest"><strong>Research Interest:</strong>Large Language Models</div></div>'
        for i in range(32)
    )
    return ('<div id="itemsContainer">'+cards+'</div>').encode()


class CityUFacultyTests(TestCase):
    def test_extracts_public_directory_fields_without_contact_or_education(self):
        cs = cityu_faculty.parse_directory(cs_page(), 'cs')
        ds = cityu_faculty.parse_directory(ds_page(), 'ds')
        self.assertEqual((len(cs),len(ds)),(52,32))
        self.assertEqual(cs[0]['direction'], 'Computer Vision')
        self.assertEqual(ds[0]['direction'], 'Large Language Models')
        self.assertEqual(ds[0]['role'], 'Professor')
        self.assertTrue(cs[0]['profile_url'].startswith('https://scholars.cityu.edu.hk/'))
        for excluded in ('555-0123', 'Personal education history', '@cityu.edu.hk', 'Research Interest:'):
            self.assertNotIn(excluded, repr((cs,ds)))

    def test_small_directories_duplicate_links_and_contact_in_field_are_rejected(self):
        for form in (cs_page(5),cs_page().replace(b'persons/p2"',b'persons/p1"'),
                     cs_page().replace(b'Computer Vision',b'person@example.com')):
            with self.assertRaises(ValueError):
                cityu_faculty.parse_directory(form,'cs')

    def test_external_profile_falls_back_to_directory(self):
        page=cs_page().replace(b'https://scholars.cityu.edu.hk/en/persons/p2',b'https://example.edu/person')
        row=cityu_faculty.parse_directory(page,'cs')[2]
        self.assertEqual(row['profile_url'],cityu_faculty.SOURCES['cs']['url'])

    def test_bad_second_source_does_not_overwrite_either_snapshot(self):
        with (patch.dict('os.environ', {'SUPABASE_SECRET_KEY': 'synthetic-test-key'}),
              patch.object(cityu_faculty, 'allowed', return_value=True),
              patch.object(cityu_faculty.time, 'sleep'),
              patch.object(cityu_faculty, 'fetch', side_effect=[cs_page(), b'<html></html>']),
              patch.object(cityu_faculty, 'database_call') as write):
            with self.assertRaises(ValueError):
                cityu_faculty.run()
            write.assert_not_called()

    def test_monitor_rejects_challenges_and_unrelated_pages(self):
        key='cityu-cie-admission'
        monitor.validate_source_page(key,b"<title>Master&#39;s Programme</title><h5>MScCIE</h5>")
        for page in (b'<meta name="robots" content="NOINDEX, NOFOLLOW">',b'<title>Other</title>',
                     b'<title>Master&#39;s Programme</title>'):
            with self.assertRaises(ValueError):
                monitor.validate_source_page(key,page)
        start=date(2026,11,18)
        entries=[monitor.cityu_sources(start+timedelta(days=n))[0] for n in range(len(monitor.CITYU_TITLES))]
        self.assertCountEqual(entries,monitor.CITYU_ADMISSION_SOURCES)
