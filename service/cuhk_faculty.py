"""Read the public CUHK CSE By Name faculty table without contact fields."""
import json
import os
import sys
import time
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

try:
    from service.monitor import allowed, database_call, database_url, fetch
except ModuleNotFoundError:
    from monitor import allowed, database_call, database_url, fetch

INDEX = 'https://www.cse.cuhk.edu.hk/people/faculty/'
KEY = 'cuhk-cse-faculty'
TABLE_ID = 'footable_150'
HEADERS = (
    '', 'Name', 'Email (@cse.cuhk.edu.hk)', 'Phone', 'Office', 'Position', 'Research Area',
    'Peripheral Research Area (Hidden)', 'Research Interests (Hidden)', 'Social Media', 'FullName',
)
PUBLIC_COLUMNS = (1, 5, 6)
AREAS = {
    'Applications': '应用',
    'Artificial Intelligence': '人工智能',
    'Bioinformatics': '生物信息学',
    'Computer Architecture': '计算机体系结构',
    'Computer Engineering': '计算机工程',
    'Computer Theory': '计算机理论',
    'Computer Vision': '计算机视觉',
    'Data and Software Engineering': '数据与软件工程',
    'Data Engineering': '数据工程',
    'Deep Learning': '深度学习',
    'Human Computer Interaction': '人机交互',
    'Internet Engineering': '互联网工程',
    'Intersection of systems and Embedded AI': '系统与嵌入式人工智能',
    'Machine Learning': '机器学习',
    'Medical Image': '医学影像',
    'Networks': '计算机网络',
    'Networks and Systems': '网络与系统',
    'Quantum Communication': '量子通信',
    'Quantum Computing': '量子计算',
    'Rich Media': '富媒体',
    'Robotics': '机器人',
}


class FacultyTable(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_table = False
        self.table_count = 0
        self.row = None
        self.cell = None
        self.rows = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'table':
            if self.in_table:
                raise ValueError('nested faculty tables')
            self.in_table = attrs.get('id') == TABLE_ID
            self.table_count += int(self.in_table)
            return
        if not self.in_table:
            return
        if tag == 'tr':
            if self.row is not None:
                raise ValueError('unclosed faculty row')
            self.row = []
        elif tag in ('th', 'td') and self.row is not None:
            if self.cell is not None or attrs.get('colspan', '1') != '1' or attrs.get('rowspan', '1') != '1':
                raise ValueError('unexpected faculty cell layout')
            self.cell = {'tag': tag, 'text': [], 'links': []}
        elif tag == 'a' and self.cell is not None and len(self.row) == 1:
            self.cell['links'].append(attrs.get('href', ''))

    def handle_data(self, data):
        if self.cell is not None and (self.cell['tag'] == 'th' or len(self.row) in PUBLIC_COLUMNS):
            self.cell['text'].append(data)

    def handle_endtag(self, tag):
        if not self.in_table:
            return
        if tag in ('th', 'td') and self.cell is not None:
            if self.cell['tag'] != tag:
                raise ValueError('unexpected faculty cell closing tag')
            self.cell['text'] = ' '.join(''.join(self.cell['text']).split())
            self.row.append(self.cell)
            self.cell = None
        elif tag == 'tr' and self.row is not None:
            if self.cell is not None:
                raise ValueError('unclosed faculty cell')
            self.rows.append(self.row)
            self.row = None
        elif tag == 'table':
            if self.row is not None:
                raise ValueError('unclosed faculty row')
            self.in_table = False


def official_profile(href):
    if not href:
        return INDEX
    resolved = urljoin(INDEX, href)
    url = urlsplit(resolved)
    if (url.scheme == 'https' and url.hostname and url.hostname.endswith('.cuhk.edu.hk')
            and url.hostname.isascii() and not url.username and not url.password and not url.port
            and url.path not in ('', '/') and not url.query and not url.fragment):
        return resolved
    return INDEX


def parse_directory(body):
    parser = FacultyTable()
    parser.feed(body.decode('utf-8-sig'))
    parser.close()
    if (parser.table_count != 1 or parser.in_table or not 60 <= len(parser.rows) - 1 <= 120
            or tuple(cell['text'] for cell in parser.rows[0]) != HEADERS):
        raise ValueError('incomplete or unexpected CUHK faculty table')
    rows, names, profiles = [], set(), set()
    for cells in parser.rows[1:]:
        if len(cells) != len(HEADERS) or any(c['tag'] != 'td' for c in cells):
            raise ValueError('unexpected faculty row columns')
        name, role, raw_areas = (cells[i]['text'] for i in PUBLIC_COLUMNS)
        links = cells[1]['links']
        if not (2 <= len(name) <= 100 and 2 <= len(role) <= 100) or name.casefold() in names or len(links) > 1:
            raise ValueError('invalid or duplicate CUHK faculty entry')
        names.add(name.casefold())
        if role.casefold() == 'in memoriam':
            continue
        profile = official_profile(links[0] if links else '')
        if profile != INDEX:
            if profile in profiles:
                raise ValueError('duplicate CUHK faculty profile')
            profiles.add(profile)
        areas = dict.fromkeys(area.strip() for area in raw_areas.split(',') if area.strip())
        if any(area not in AREAS for area in areas):
            raise ValueError('unreviewed CUHK research area')
        rows.append({
            'name': name,
            'profile_url': profile,
            'direction': '；'.join(f'{AREAS[area]}（{area}）' for area in areas),
            'role': role,
            'source_group': '按姓名排列的官网教师目录',
        })
    if len(rows) < 58 or sum(bool(row['direction']) for row in rows) * 2 < len(rows):
        raise ValueError('faculty entries or research areas fell below the expected range')
    return rows


def run():
    preview = '--preview' in sys.argv
    key = os.environ.get('SUPABASE_SECRET_KEY', '').strip()
    if not preview and not key:
        raise ValueError('SUPABASE_SECRET_KEY is not configured')
    if not allowed(INDEX):
        raise ValueError('faculty directory access rules could not be confirmed')
    time.sleep(5)
    entries = parse_directory(fetch(INDEX))
    snapshot = {
        'source_key': KEY,
        'source_url': INDEX,
        'retrieved_at': datetime.now(timezone.utc).isoformat(),
        'entries': entries,
    }
    if preview:
        print(json.dumps(snapshot, ensure_ascii=False, indent=2))
        return
    database_call(database_url(), key, 'official_supervisor_snapshots?on_conflict=source_key',
                  method='POST', data=snapshot, merge_duplicates=True)
    print(f'{KEY}: refreshed {len(entries)} faculty records')


if __name__ == '__main__':
    try:
        run()
    except Exception as exc:
        print(f'CUHK faculty refresh failed: {exc}', file=sys.stderr)
        sys.exit(1)
