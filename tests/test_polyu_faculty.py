from unittest import TestCase
from unittest.mock import patch

from service import polyu_faculty, monitor


def directory(count=29):
    return ''.join(
        f'<div class="ppl-detail-blk__top"><a class="underline-link" href="/dsai/people/academic-staff/p{i}/">'
        f'<span class="ppl-detail-blk__name">Prof. Scientist {i}</span>'
        '<p class="ppl-detail-blk__title">Associate Professor</p></a>'
        '<p>private@example.edu</p></div>' for i in range(count)
    ).encode()


def group_html():
    return ''.join(
        f'<h2 class="hv-text__title"><span>{i+1}. {title}</span></h2>'
        f'<div><strong>Group Leader: <a href="some-link">Prof. Teacher {i}</a></strong></div>'
        for i,title in enumerate(polyu_faculty.COMP_AREAS)
    ).encode()


def area_html(title='Machine Learning'):
    links=''.join(f'<a href="/en/dsai/people/academic-staff/p{i}">Researcher {i}</a>' for i in range(20))
    return f'<h1 class="plate-title__text">{title}</h1><h2>Faculty</h2><p> </p><table>{links}</table>'.encode()


def area_list_html(title='Machine Learning'):
    left=''.join(f'<li><a href="/en/dsai/people/academic-staff/p{i}">Researcher {i}</a></li>' for i in range(10))
    right=''.join(f'<li><a href="https://www.polyu.edu.hk/dsai/people/academic-staff/p{i}/">Researcher {i}</a></li>' for i in range(10,20))
    return (
        f'<h1 class="plate-title__text">\n {title}\n </h1>'
        '<h2 style="margin-bottom: 3.7pt;">Faculty</h2><p style="margin-bottom: 3.7pt;">&nbsp;</p>'
        f'<table><tbody><tr><td><ul>{left}</ul></td><td><ul>{right}<li><a href="/en/dsai/people/academic-staff/p19"></a></li></ul></td></tr></tbody></table>'
    ).encode()


class PolyUFacultyTests(TestCase):
    def test_directory_contains_only_public_academic_fields(self):
        rows=polyu_faculty.parse_directory(directory(),'dsai')
        self.assertEqual(len(rows),29)
        self.assertEqual(rows[0]['role'],'Associate Professor')
        self.assertEqual(rows[0]['profile_url'],'https://www.polyu.edu.hk/dsai/people/academic-staff/p0/')
        self.assertNotIn('private@example.edu',repr(rows))

    def test_topics_match_only_known_group_leads_and_official_profile_keys(self):
        dirs=polyu_faculty.parse_directory(directory(),'dsai')
        leaders=polyu_faculty.parse_comp_leaders(group_html())
        comp=[{'name':f'Prof. Teacher {i}','direction':''} for i in range(7)]
        area=polyu_faculty.parse_dsai_area(area_html(),'machine-learning')
        self.assertEqual(polyu_faculty.parse_dsai_area(area_list_html(),'machine-learning'), area)
        all_areas={key:area if key=='machine-learning' else set() for key in polyu_faculty.DSAI_AREAS}
        polyu_faculty.attach_directions(comp,dirs,leaders,all_areas)
        self.assertIn('组长',comp[0]['direction'])
        self.assertFalse(comp[6]['direction'])
        self.assertEqual(dirs[0]['direction'],'机器学习')
        self.assertFalse(dirs[28]['direction'])

    def test_partial_directory_wrong_group_and_repeat_profile_are_rejected(self):
        with self.assertRaises(ValueError):
            polyu_faculty.parse_directory(directory(3),'dsai')
        with self.assertRaises(ValueError):
            polyu_faculty.parse_comp_leaders(group_html().replace(b'Group Leader:',b'Member:'))
        with self.assertRaises(ValueError):
            polyu_faculty.parse_dsai_area(area_html('Wrong field'),'machine-learning')
        with self.assertRaises(ValueError):
            polyu_faculty.parse_dsai_area(area_html().replace(b'/en/dsai/people/academic-staff/',b'https://evil.example/'),'machine-learning')

    def test_fetch_failure_does_not_write_partial_snapshots(self):
        with (patch.dict('os.environ',{'SUPABASE_SECRET_KEY':'synthetic-test-key'}),
              patch.object(polyu_faculty,'retrieve',side_effect=[directory(80),b'challenge']),
              patch.object(polyu_faculty,'database_call') as write):
            with self.assertRaises(ValueError):
                polyu_faculty.run()
            write.assert_not_called()

    def test_monitor_rejects_known_polyu_source_when_the_title_is_missing(self):
        with self.assertRaises(ValueError):
            monitor.validate_source_page('polyu-tpg-catalogue',b'<p>Request blocked</p>')
