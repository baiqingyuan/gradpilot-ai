import unittest

from service import sutd_faculty as sutd


def fixture(*,count=12,page=1,area='',profiles=12):
    inputs = ''.join(f'<input name="research-area" value="{code}" '
                     f'{"checked" if area==code else ""}><label>{label}</label>'
                     for code,(label,_) in sutd.AREAS.items())
    cards = ''.join(f'<a href="https://www.sutd.edu.sg/istd/profile/example-{i}/">'
                    f'<h6>Example {i}</h6><p class="font-body2 text-body2 break-words mt-6">'
                    'Professor</p><p>sample@example.org</p></a>' for i in range(profiles))
    return (f'<html><title>{sutd.TITLE}</title>{inputs}'
            f'<div>{count} result(s)</div><div>{count} result(s)</div>'
            f'<span class="page-numbers current">{page}</span>{cards}</html>').encode()


class SutdFacultyTests(unittest.TestCase):
    def test_scoped_academic_fields_and_identified_filter(self):
        count,people = sutd.parse_page(fixture(area='568'),1,'568')
        self.assertEqual(count,12)
        self.assertEqual(len(people),12)
        self.assertEqual(people[0]['role'],'Professor')
        self.assertNotIn('example.org',str(people))

    def test_wrong_filter_page_or_result_count_cannot_replace_snapshot(self):
        bad = [(fixture(),1,'568'),(fixture(count=24),2,''),(fixture(profiles=11),1,'')]
        for body,page,code in bad:
            with self.assertRaises(ValueError):
                sutd.parse_page(body,page,code)
