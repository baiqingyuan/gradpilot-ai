"""Refresh CityUHK computing department directories from their public HTML."""
import json
import os
import re
import sys
import time
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

try:
    from service.monitor import allowed, database_call, database_url, fetch
except ModuleNotFoundError:
    from monitor import allowed, database_call, database_url, fetch

SOURCES = {
    'cs': {
        'key': 'cityu-cs-faculty',
        'url': 'https://www.cs.cityu.edu.hk/en/people/academic-staff',
        'group': '计算机科学系 Academic Staff',
        'root': 'view-display-id-academic_staff_listing', 'card': 'person-card',
        'fields': {'name': 'name', 'position': 'role', 'interest': 'direction'},
        'count': (38, 85),
    },
    'ds': {
        'key': 'cityu-ds-faculty',
        'url': 'https://www.ds.cityu.edu.hk/en/people/academic-staff',
        'group': '数据科学系 Academic Staff',
        'root': 'itemsContainer', 'card': 'staff-info',
        'fields': {'display-name': 'name', 'staff-title': 'role', 'research-interest': 'direction'},
        'count': (22, 60),
    },
}
PROFILE_HOSTS = {'scholars.cityu.edu.hk', 'www.cityu.edu.hk', 'www.ias.cityu.edu.hk',
                 'www.ds.cityu.edu.hk', 'www.cs.cityu.edu.hk'}
VOID_TAGS = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link',
             'meta', 'param', 'source', 'track', 'wbr'}


class Directory(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.source = source
        self.stack = []
        self.root_depth = None
        self.root_count = 0
        self.card_depth = None
        self.card = None
        self.capture = None
        self.capture_depth = None
        self.rows = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = set(attrs.get('class', '').split())
        if tag in VOID_TAGS:
            if tag == 'br' and self.capture:
                self.handle_data(' ')
            return
        self.stack.append((tag, classes))
        depth = len(self.stack)
        if self.source['root'] in classes or attrs.get('id') == self.source['root']:
            self.root_count += 1
            self.root_depth = depth
        if self.root_depth is None:
            return
        if self.source['card'] in classes:
            if self.card is not None:
                raise ValueError('nested faculty cards')
            self.card_depth = depth
            self.card = {'links': []}
        if self.card is None:
            return

        for css_class, field in self.source['fields'].items():
            if css_class not in classes:
                continue
            if self.capture or field in self.card:
                raise ValueError('unexpected faculty field nesting or repetition')
            self.capture = field
            self.capture_depth = depth
            self.card[field] = []

        if tag == 'a':
            href = attrs.get('href', '')
            if (self.capture == 'name' or any('profile' in c for _, c in self.stack[self.card_depth:])) and href and not href.startswith('mailto:'):
                self.card['links'].append(href)
            elif self.capture == 'direction':
                raise ValueError('link inside faculty research field')

    def handle_data(self, text):
        if self.capture is None:
            return
        # These templates interleave field labels and educational credentials with public fields.
        for tag, classes in self.stack[self.capture_depth:]:
            if tag in ('script', 'style', 'strong', 'em') or 'title' in classes:
                return
        self.card[self.capture].append(text)

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] != tag:
                continue
            depth = i + 1
            if self.capture_depth is not None and depth <= self.capture_depth:
                self.capture = None
                self.capture_depth = None
            if self.card_depth is not None and depth <= self.card_depth:
                if depth != self.card_depth:
                    raise ValueError('incomplete faculty card')
                self.rows.append(self.card)
                self.card_depth = None
                self.card = None
            if self.root_depth is not None and depth <= self.root_depth:
                self.root_depth = None
            del self.stack[i:]
            return


def clean_field(parts):
    return ' '.join(''.join(parts).split())


def profile_url(href, index):
    raw = urljoin(index, href)
    url = urlsplit(raw)
    if (url.scheme == 'https' and url.hostname in PROFILE_HOSTS and url.path not in ('', '/')
            and not url.username and not url.password and not url.port and not url.query and not url.fragment):
        return raw
    return index


def parse_directory(body, department):
    source = SOURCES[department]
    parser = Directory(source)
    parser.feed(body.decode('utf-8-sig'))
    parser.close()
    low, high = source['count']
    if (parser.root_count != 1 or parser.root_depth is not None or parser.card is not None
            or not low <= len(parser.rows) <= high):
        raise ValueError('incomplete or unexpected CityUHK faculty directory')
    rows, seen_names, seen_profiles = [], set(), set()
    for card in parser.rows:
        if not {'name', 'role', 'direction'} <= card.keys() or len(card['links']) > 1:
            raise ValueError('missing or ambiguous faculty fields')
        name, role, direction = (clean_field(card[f]) for f in ('name', 'role', 'direction'))
        if (not 2 <= len(name) <= 100 or not 2 <= len(role) <= 160 or len(direction) > 550
                or name.casefold() in seen_names or re.search(r'@|https?://|mailto:', f'{name} {role} {direction}', re.I)):
            raise ValueError('invalid or duplicate faculty text')
        url = profile_url(card['links'][0], source['url']) if card['links'] else source['url']
        if url != source['url']:
            if url in seen_profiles:
                raise ValueError('duplicate faculty profile')
            seen_profiles.add(url)
        seen_names.add(name.casefold())
        rows.append({'name':name,'role':role,'direction':direction,'profile_url':url,'source_group':source['group']})
    if sum(bool(row['direction']) for row in rows) * 2 < len(rows):
        raise ValueError('too few active research descriptions')
    return rows


def run():
    preview = '--preview' in sys.argv
    key = os.environ.get('SUPABASE_SECRET_KEY', '').strip()
    if not preview and not key:
        raise ValueError('SUPABASE_SECRET_KEY is not configured')
    snapshots = []
    for department, source in SOURCES.items():
        index = source['url']
        if not allowed(index):
            raise ValueError('faculty directory access rules could not be confirmed')
        time.sleep(5)
        rows = parse_directory(fetch(index), department)
        snapshots.append({'source_key':source['key'],'source_url':index,
                          'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':rows})
    if preview:
        print(json.dumps(snapshots, ensure_ascii=False, indent=2))
        return
    database_call(database_url(), key, 'official_supervisor_snapshots?on_conflict=source_key',
                  method='POST', data=snapshots, merge_duplicates=True)
    for snapshot in snapshots:
        print(f"{snapshot['source_key']}: refreshed {len(snapshot['entries'])} entries")


if __name__ == '__main__':
    try:
        run()
    except Exception as exc:
        print(f'CityUHK faculty refresh failed: {exc}', file=sys.stderr)
        sys.exit(1)
