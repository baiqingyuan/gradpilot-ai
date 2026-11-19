from datetime import date,timedelta
from unittest import TestCase
from unittest.mock import patch

from service import lingnan_faculty as ln, monitor


def roster():
    headers=''.join(f'<th>{head}</th>' for head in ln.HEADERS)
    rows=[]
    subjects=list(ln.BIOGRAPHY_NAMES.values())
    for group,(_,min_rows) in ln.ACADEMIC_SECTIONS.items():
        rows.append(f'<tr><td colspan="5">{group}</td></tr>')
        for i in range(min_rows):
            name=subjects.pop(0).title() if subjects else f'Staff member {group} {i}'
            rows.append(f'<tr><td>{name}</td><td>Professor</td><td>private@example.test</td>'
                        '<td>Office A</td><td>555-0123</td></tr>')
    rows.append('<tr><td colspan="5">Administrative Staff Members</td></tr>'
                '<tr><td>Private Admin</td><td>Officer</td><td>admin@example.test</td>'
                '<td>Desk</td><td>555-0199</td></tr>')
    return (f'<table class="ck-table-resized"><tr>{headers}</tr>'+''.join(rows)+'</table>').encode()


def biographies():
    return ''.join(f'<h2>Chair Professor</h2><h4>Prof {name}, Division of Artificial Intelligence</h4>'
                   '<p><i>Research Interests: Machine learning; Numerical analysis</i></p>'
                   for name in ln.BIOGRAPHY_NAMES).encode()


class LingnanFacultyTests(TestCase):
    def test_scope_omits_administration_location_and_contact_details(self):
        rows=ln.parse_roster(roster())
        self.assertEqual(len(rows),35)
        self.assertEqual({r['source_group'] for r in rows},{'学院管理','杰出教授','学术人员'})
        for marker in ('private@example.test','Office A','555-0123','Private Admin'):
            self.assertNotIn(marker,repr(rows))

    def test_only_explicit_research_interests_attach_by_vetted_academic_name(self):
        rows=ln.parse_roster(roster())
        ln.apply_interests(rows,ln.parse_interests(biographies()))
        self.assertEqual(sum(bool(r['direction']) for r in rows),6)
        self.assertEqual(rows[0]['direction'],'机器学习；数值分析')
        self.assertEqual(rows[-1]['direction'],'')

    def test_bad_sources_and_unrecognised_affiliations_fail_closed(self):
        with self.assertRaises(ValueError):
            ln.parse_roster(roster().replace(b'Academic Staff Members',b'Unknown'))
        with self.assertRaises(ValueError):
            ln.parse_interests(biographies().replace(b'Division of Artificial Intelligence',b'Another Institution'))
        self.assertEqual(ln.profile_link('https://scholars.ln.edu.hk.evil.example/en/persons/unauthorised/'),ln.SOURCE)
        self.assertEqual(ln.profile_link('https://scholars.ln.edu.hk/en/persons/staff/'),'https://scholars.ln.edu.hk/en/persons/staff/')

    def test_refresh_preserves_previous_snapshot_if_research_page_fails(self):
        with (patch.dict('os.environ',{'SUPABASE_SECRET_KEY':'synthetic-test-key'}),
              patch.object(ln,'retrieve',side_effect=[roster(),b'<html></html>']),
              patch.object(ln,'database_call') as write):
            with self.assertRaises(ValueError):
                ln.run()
            write.assert_not_called()

    def test_lingnan_monitor_rotates_verified_pages(self):
        start=date(2026,11,19)
        observed=[monitor.lingnan_sources(start+timedelta(days=i))[0] for i in range(len(monitor.LINGNAN_TITLES))]
        self.assertCountEqual(observed,monitor.LINGNAN_ADMISSION_SOURCES)
