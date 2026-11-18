"""Read the official HKUST CSE Regular faculty text table."""
import json
import os
import re
import sys
import time
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib.parse import urljoin

try:
    from service.monitor import allowed, database_call, database_url, fetch
except ModuleNotFoundError:
    from monitor import allowed, database_call, database_url, fetch

INDEX = 'https://cse.hkust.edu.hk/admin/people/faculty/?c=regular&d=textview'
KEY = 'hkust-cse-regular'
HEADERS = ('NAME', 'POSITION', 'EMAIL', 'EXTN.', 'ROOM', 'RESEARCH AREA')
AREAS = {
    'Artificial Intelligence': '人工智能',
    'Cybersecurity': '网络安全',
    'Data, Knowledge and Information Management': '数据、知识与信息管理',
    'Human-Computer Interaction': '人机交互',
    'Networking and Computer Systems': '网络与计算机系统',
    'Software Engineering and Programming Languages': '软件工程与编程语言',
    'Theoretical Computer Science': '理论计算机科学',
    'Vision and Graphics': '计算机视觉与图形学',
}


class Directory(HTMLParser):
    def __init__(self):
        super().__init__()
        self.table = None
        self.row = None
        self.cell = None
        self.tables = []
        self.selected = False
        self.categories = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'li' and attrs.get('id') == 'selected':
            self.selected = True
            self.categories.append('')
        if tag == 'table':
            self.table = [] if 'table' in attrs.get('class', '').split() else None
        if self.table is None:
            return
        if tag == 'tr':
            self.row = []
        elif tag in ('th', 'td') and self.row is not None:
            self.cell = {'text': [], 'links': [], 'areas': [], 'header': tag == 'th'}
        if self.cell is None:
            return
        if tag == 'br':
            self.cell['text'].append(' ')
        elif tag == 'a' and not self.row:
            self.cell['links'].append(attrs.get('href', ''))
        elif tag == 'span' and len(self.row) == 5 and 'title' in attrs:
            self.cell['areas'].append(attrs['title'])

    def handle_data(self, data):
        if self.selected:
            self.categories[-1] += data
        if self.cell is not None and (self.cell['header'] or len(self.row) in (0, 1, 5)):
            self.cell['text'].append(data)

    def handle_endtag(self, tag):
        if tag == 'li':
            self.selected = False
        if self.table is None:
            return
        if tag in ('th', 'td') and self.cell is not None:
            self.cell['text'] = ' '.join(''.join(self.cell['text']).split())
            self.row.append(self.cell)
            self.cell = None
        elif tag == 'tr' and self.row is not None:
            self.table.append(self.row)
            self.row = None
        elif tag == 'table':
            self.tables.append(self.table)
            self.table = None


def parse_directory(body):
    parser = Directory()
    parser.feed(body.decode('utf-8-sig'))
    parser.close()
    tables = [
        table for table in parser.tables
        if table and tuple(cell['text'] for cell in table[0]) == HEADERS
    ]
    if [c.strip() for c in parser.categories] != ['Regular'] or len(tables) != 1:
        raise ValueError('expected one Regular faculty table')
    source_rows = tables[0][1:]
    if not 40 <= len(source_rows) <= 100:
        raise ValueError('unexpected Regular faculty count')
    rows = []
    seen = set()
    for row in source_rows:
        if len(row) != len(HEADERS):
            raise ValueError('unexpected faculty columns')
        name, position = row[0]['text'], row[1]['text']
        links, areas = row[0]['links'], row[5]['areas']
        if not 2 <= len(name) <= 100 or not 2 <= len(position) <= 160:
            raise ValueError('unexpected name or position')
        if len(links) != 1 or not re.fullmatch(r'profile/[A-Za-z0-9_-]+', links[0]) or links[0] in seen:
            raise ValueError('unexpected or duplicate profile link')
        if any(label not in AREAS for label in areas) or (row[5]['text'] and not areas):
            raise ValueError('unknown research area')
        seen.add(links[0])
        rows.append({
            'name': name,
            'profile_url': urljoin(INDEX, links[0]),
            'direction': '；'.join(f'{AREAS[label]}（{label}）' for label in dict.fromkeys(areas)),
            'role': position,
            'source_group': 'Regular（官网栏目）',
        })
    return rows


def run():
    preview = '--preview' in sys.argv
    key = os.environ.get('SUPABASE_SECRET_KEY', '').strip()
    if not preview and not key:
        raise ValueError('SUPABASE_SECRET_KEY is not configured')
    if not allowed(INDEX):
        raise ValueError('faculty directory access rules could not be confirmed')
    time.sleep(5)
    records = parse_directory(fetch(INDEX))
    snapshot = {
        'source_key': KEY,
        'source_url': INDEX,
        'retrieved_at': datetime.now(timezone.utc).isoformat(),
        'entries': records,
    }
    if preview:
        print(json.dumps(snapshot, ensure_ascii=False, indent=2))
        return
    database_call(database_url(), key, 'official_supervisor_snapshots?on_conflict=source_key',
                  method='POST', data=snapshot, merge_duplicates=True)
    print(f'{KEY}: refreshed {len(records)} Regular faculty records')


if __name__ == '__main__':
    try:
        run()
    except Exception as exc:
        print(f'HKUST faculty refresh failed: {exc}', file=sys.stderr)
        sys.exit(1)
