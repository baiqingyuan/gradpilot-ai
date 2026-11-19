import os
import unittest
from unittest.mock import patch

from service import cityu_macau_faculty as faculty


def page(number=1, *, total=7, count=10, prefix=0):
    pagination = ''.join(
        f'<li class="{"active " if i==number else ""}hidden-phone"><a href="?p={i}">{i}</a></li>'
        for i in range(1,total+1)
    )
    if number < total:
        pagination += '<li><a class="next" href="?p=2">下一頁</a></li>'
    cards = ''.join(
        f'<div class="title text-center"><a href="{faculty.SOURCE}/{prefix+i}">教師{prefix+i} 助理教授</a></div>'
        for i in range(1,count+1)
    )
    return (f'<title>{faculty.DIRECTORY_TITLE}</title>{cards}'
            f'<div class="pagination text-center"><ul>{pagination}</ul></div>').encode()


class MacauCityUFacultyTests(unittest.TestCase):
    def test_checks_page_size_and_identity(self):
        count, rows = faculty.parse_page(page(),1)
        self.assertEqual(count,7)
        self.assertEqual(len(rows),10)
        self.assertEqual(rows[0]['name'],'教師1')
        self.assertEqual(rows[0]['role'],'助理教授')
        self.assertEqual(len(faculty.parse_page(page(7,count=3),7)[1]),3)
        for body,number in [(page(),2),(page(count=8),1),
                            (page().replace(b'fds.cityu.edu.mo',b'fakesite.invalid'),1)]:
            with self.assertRaises(ValueError):
                faculty.parse_page(body,number)

    def test_research_stops_before_blank_paragraph_and_ignores_cv(self):
        body=(f'<title>王老師教授 - {faculty.FACULTY_NAME}</title>'
              '<p><strong>研究方向：</strong></p>'
              '<ul><li>多模態大模型</li><li>智能體</li></ul>'
              '<p>&nbsp;</p>'
              '<p><strong><span>研究及出版</span></strong></p>'
              '<p>差分隱私</p>').encode()
        self.assertEqual(faculty.parse_research(body,'王老師'),'多模态大模型；智能体')
        with self.assertRaises(ValueError):
            faculty.parse_research(body,'另一人')

    def test_database_write_is_skipped_when_pagination_changes(self):
        with (
            patch.object(faculty,'retrieve',side_effect=[page(),page(2,total=8,prefix=10)]),
            patch.object(faculty,'database_call') as write,
            patch.dict(os.environ,{'SUPABASE_SECRET_KEY':'test-only'}),
        ):
            with self.assertRaisesRegex(ValueError,'pagination changed'):
                faculty.refresh()
            write.assert_not_called()
