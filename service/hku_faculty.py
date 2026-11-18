"""Refresh the two computing divisions from HKU's official filtered directory."""
import json
import os
import re
import sys
import time
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib.parse import urlsplit

try:
    from service.monitor import allowed, database_call, database_url, fetch
except ModuleNotFoundError:
    from monitor import allowed, database_call, database_url, fetch

DIRECTORY = 'https://www.cds.hku.hk/about/academic-staff/'
DIVISIONS = {
    'computer-science': ('hku-cds-cs', '计算机科学学部'),
    'ai-data-science': ('hku-cds-ai', '人工智能与数据科学学部'),
}
PROFILE_HOSTS = {'www.cs.hku.hk', 'cs.hku.hk', 'www.ai.hku.hk', 'ai.hku.hk'}
RESULTS_ID = 'search-filter-results-335'
DIVISION_SELECT = '_sft_division[]'


class StaffDirectory(HTMLParser):
    def __init__(self):
        super().__init__()
        self.reading_filters = False
        self.selected = []
        self.result_sets = 0
        self.result_depth = 0
        self.cards = []
        self.card = None
        self.field = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'select':
            self.reading_filters = attrs.get('name') == DIVISION_SELECT
        if tag == 'option' and self.reading_filters and 'selected' in attrs:
            self.selected.append((attrs.get('value'), attrs.get('data-sf-count')))

        if tag == 'div':
            if attrs.get('id') == RESULTS_ID:
                self.result_sets += 1
                self.result_depth = 1
            elif self.result_depth:
                self.result_depth += 1

        if not self.result_depth:
            return
        if tag == 'a':
            if self.card is not None:
                raise ValueError('nested faculty card links')
            self.card = {'url': attrs.get('href', ''), 'name': [], 'role': []}
        elif self.card is not None:
            if tag == 'h6':
                self.field = 'name'
            elif tag == 'p' and self.card['name'] and not self.card['role']:
                self.field = 'role'

    def handle_data(self, data):
        if self.field and self.card is not None:
            self.card[self.field].append(data)

    def handle_endtag(self, tag):
        if tag == 'select':
            self.reading_filters = False
        if not self.result_depth:
            return
        if tag == 'a' and self.card is not None:
            self.cards.append(self.card)
            self.card = None
            self.field = None
        elif tag in ('h6', 'p'):
            self.field = None
        elif tag == 'div':
            self.result_depth -= 1


def directory_url(division):
    return f'{DIRECTORY}?_sft_division={division}'


def parse_directory(body, division):
    _, label = DIVISIONS[division]
    parser = StaffDirectory()
    parser.feed(body.decode('utf-8-sig'))
    parser.close()
    count = len(parser.cards)
    if (parser.result_sets != 1 or parser.card is not None or
            not 20 <= count <= 65 or parser.selected != [(division, str(count))]):
        raise ValueError('incomplete or unfiltered HKU faculty directory')

    seen_names, seen_links = set(), set()
    rows = []
    for card in parser.cards:
        name = ' '.join(''.join(card['name']).split())
        role = ' '.join(''.join(card['role']).split())
        url = urlsplit(card['url'])
        if (not 2 <= len(name) <= 100 or not 2 <= len(role) <= 100 or
                name.casefold() in seen_names or card['url'] in seen_links or
                url.scheme != 'https' or not url.hostname or url.username or url.password or url.port):
            raise ValueError('invalid or duplicate HKU faculty card')
        official_profile = (url.hostname in PROFILE_HOSTS and not url.query and not url.fragment
                            and re.fullmatch(r'/(?:index\.php/)?people/academic-staff/[\w-]+/?', url.path, re.ASCII))
        seen_names.add(name.casefold())
        seen_links.add(card['url'])
        rows.append({
            'name': name,
            'profile_url': card['url'] if official_profile else directory_url(division),
            'direction': '',
            'role': role,
            'source_group': label,
        })
    return rows


def run():
    preview = '--preview' in sys.argv
    key = os.environ.get('SUPABASE_SECRET_KEY', '').strip()
    if not preview and not key:
        raise ValueError('SUPABASE_SECRET_KEY is not configured')

    snapshots = []
    for division, (source_key, _) in DIVISIONS.items():
        url = directory_url(division)
        if not allowed(url):
            raise ValueError('faculty directory access rules could not be confirmed')
        time.sleep(5)
        entries = parse_directory(fetch(url), division)
        snapshots.append({
            'source_key': source_key,
            'source_url': url,
            'retrieved_at': datetime.now(timezone.utc).isoformat(),
            'entries': entries,
        })
    if preview:
        print(json.dumps(snapshots, ensure_ascii=False, indent=2))
        return
    database_call(database_url(), key, 'official_supervisor_snapshots?on_conflict=source_key',
                  method='POST', data=snapshots, merge_duplicates=True)
    for snapshot in snapshots:
        print(f"{snapshot['source_key']}: refreshed {len(snapshot['entries'])} records")


if __name__ == '__main__':
    try:
        run()
    except Exception as exc:
        print(f'HKU faculty refresh failed: {exc}', file=sys.stderr)
        sys.exit(1)
