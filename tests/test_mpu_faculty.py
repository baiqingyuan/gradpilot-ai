import json
import unittest
from unittest.mock import patch

from service import mpu_faculty


def roster_row(index, **overrides):
    row = dict(cod='FCA', cname=f'測試教師 {index}', pname=f'Test {index}', catname_c='講師',
               staff_cat_c_list='講師', typecname_list='', staff_no=str(index))
    return {**row, **overrides}


def roster_bytes(rows):
    contents = ',\n'.join(json.dumps(row, ensure_ascii=False, separators=(',', ':')) for row in rows)
    return ('siteapifca20261119:123abcd\n'+contents).encode()


class MpuFacultyTests(unittest.TestCase):
    def test_contact_source_is_pinned_to_the_public_faculty_feed(self):
        for url in ('https://info.mpu.edu.mo/mpuweb/contact_list-ac.asp?dept_id=fca&token=123abcd0',
                    'https://example.org/mpuweb/contact_list-ac.asp?dept_id=fca&token=123abcd0'):
            component = {'type':'ContactList','props':{'apiUrl':url}}
            with patch.object(mpu_faculty, 'official_content', return_value=[component]):
                if url.startswith('https://info.mpu.edu.mo/'):
                    self.assertEqual(mpu_faculty.contact_url(b''), url)
                else:
                    with self.assertRaises(ValueError):
                        mpu_faculty.contact_url(b'')

    def test_duplicate_assignments_are_merged_and_private_fields_ignored(self):
        rows = [roster_row(i, email='fixture@example.org') for i in range(50)]
        rows.append(roster_row(0, typecname_list='計算機', staff_cat_c_list='課程主任 (講師)'))
        people = mpu_faculty.parse_contacts(roster_bytes(rows))
        self.assertEqual(len(people), 50)
        self.assertIn('課程主任', people[0]['role'])
        self.assertNotIn('email', people[0])
        with self.assertRaises(ValueError):
            mpu_faculty.parse_contacts(roster_bytes(rows)[:-1])
        with self.assertRaises(ValueError):
            mpu_faculty.parse_contacts(roster_bytes(rows[:6]))

    def test_research_parse_failure_keeps_the_previous_database_snapshot(self):
        with (patch.dict('os.environ', {'SUPABASE_SECRET_KEY':'fixture'}),
              patch.object(mpu_faculty, 'contact_url', return_value='public directory fixture'),
              patch.object(mpu_faculty, 'retrieve', return_value=b'fixture'),
              patch.object(mpu_faculty, 'parse_contacts', return_value=[]),
              patch.object(mpu_faculty, 'add_research', side_effect=ValueError('invalid research table')),
              patch.object(mpu_faculty, 'database_call') as write):
            with self.assertRaises(ValueError):
                mpu_faculty.refresh()
            write.assert_not_called()
