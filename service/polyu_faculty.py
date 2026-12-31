"""Refresh PolyU COMP and DSAI and attach explicitly listed research group affiliations."""
import json
import os
import re
import sys
import time
from datetime import datetime, timezone
from html import unescape
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

try:
    from service.monitor import allowed, database_call, database_url, fetch
except ModuleNotFoundError:
    from monitor import allowed, database_call, database_url, fetch

ORIGIN = 'https://www.polyu.edu.hk'
COMP_GROUPS = ORIGIN + '/comp/research/research-groups/'
DSAI_AREAS = {
    'machine-learning': ('Machine Learning', '机器学习'),
    'biometrics-and-human-language-processing': ('Biometrics and Human Language Processing', '生物特征识别与人类语言处理'),
    'computer-vision-and-graphics': ('Computer Vision and Graphics', '计算机视觉与图形学'),
    'data-technologies-and-governance': ('Data Technologies and Governance', '数据技术与治理'),
    'statistical-learning-and-optimization-methods': ('Statistical Learning and Optimization Methods', '统计学习与优化'),
    'ai-and-x': ('AI + X (Science, Healthcare, Neuroscience, etc.)', '人工智能与交叉学科'),
}
COMP_AREAS = {
    'Agents, Robotics and Embodied AI (ARE)': '智能体、机器人与具身智能',
    'Cybersecurity, Privacy and Blockchain (CPB)': '网络安全、隐私与区块链',
    'Theoretical foundations of AI & Machine Learning (AI-ML)': '人工智能与机器学习理论',
    'Advanced System Software (SS)': '高级系统软件',
    'Edge Computing and AIoT (ECA)': '边缘计算与智能物联网',
    'Multi-Model Interactions and Communication (MIC)': '多模型交互与通信',
}
COUNTS = {'comp': (60, 120), 'dsai': (20, 60)}


def directory_url(dept):
    return f'{ORIGIN}/{dept}/people/academic-staff/'


def area_url(area):
    return f'{ORIGIN}/dsai/research/research-areas/{area}/'


def clean(text):
    return ' '.join(text.split())


def profile_key(url, department):
    p = urlsplit(url)
    match = re.fullmatch(rf'/(?:en/)?{department}/people/academic-staff/([A-Za-z0-9_-]+)/?', p.path)
    if (match and p.scheme == 'https' and p.netloc == 'www.polyu.edu.hk'
            and not p.username and not p.password and not p.port and not p.query and not p.fragment):
        return match[1].lower()
    return None


class DirectoryCards(HTMLParser):
    def __init__(self):
        super().__init__()
        self.depth = None
        self.card = None
        self.rows = []
        self.field = None
        self.fields = {'ppl-detail-blk__name': 'name', 'ppl-detail-blk__title': 'role'}

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = attrs.get('class', '').split()
        if tag == 'div':
            if 'ppl-detail-blk__top' in classes:
                if self.card is not None:
                    raise ValueError('nested faculty cards')
                self.depth = 1
                self.card = {'links': [], 'name': [], 'role': []}
            elif self.depth is not None:
                self.depth += 1
        if self.card is None:
            return
        if tag == 'a' and 'underline-link' in classes:
            self.card['links'].append(attrs.get('href', ''))
        for name, key in self.fields.items():
            if name in classes:
                if self.field:
                    raise ValueError('overlapping faculty fields')
                self.field = (tag,key)
        if self.field and tag == 'br':
            self.handle_data(' ')

    def handle_data(self, text):
        if self.field:
            self.card[self.field[1]].append(text)

    def handle_endtag(self, tag):
        if self.field and tag == self.field[0]:
            self.field = None
        if tag == 'div' and self.depth is not None:
            self.depth -= 1
            if self.depth == 0:
                if self.field:
                    raise ValueError('unclosed faculty field')
                self.rows.append(self.card)
                self.card = None
                self.depth = None


def parse_directory(body, department):
    parser = DirectoryCards()
    parser.feed(body.decode('utf-8-sig'))
    parser.close()
    low, high = COUNTS[department]
    if parser.card is not None or not low <= len(parser.rows) <= high:
        raise ValueError('incomplete PolyU faculty directory')
    names, profiles = set(), set()
    rows = []
    url = directory_url(department)
    for card in parser.rows:
        name, role = (clean(''.join(card[field])) for field in ('name','role'))
        if (not 2 <= len(name) <= 100 or not 2 <= len(role) <= 300 or name.casefold() in names
                or len(card['links']) != 1 or re.search(r'[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}',name+' '+role)):
            raise ValueError('invalid or duplicate PolyU faculty card')
        profile = urljoin(url,card['links'][0])
        key = profile_key(profile,department)
        if key:
            if key in profiles:
                raise ValueError('duplicate PolyU faculty profile')
            profiles.add(key)
        names.add(name.casefold())
        rows.append({'name':name,'role':role,'direction':'','profile_url':profile if key else url,
                     'source_group':'官网 Academic Staff 栏目'})
    return rows


def parse_comp_leaders(body):
    text = body.decode('utf-8-sig')
    groups = re.split(r'<h2[^>]+class="[^"]*\bhv-text__title\b[^"]*"[^>]*>',text)[1:]
    leaders = {}
    seen_areas = set()
    for group in groups:
        title, end, excerpt = group.partition('</h2>')
        title = re.sub(r'^\d+\.\s*','',clean(unescape(re.sub(r'<[^>]+>', '', title))))
        leader = re.search(r'<strong>\s*Group Leader:\s*<a\s+[^>]+>([^<>]+)</a>\s*</strong>',excerpt)
        if not end or title not in COMP_AREAS or title in seen_areas or not leader:
            raise ValueError('unrecognised PolyU research group')
        name = clean(unescape(leader[1])).casefold()
        if name in leaders:
            raise ValueError('multiple matches for PolyU research group leader')
        seen_areas.add(title)
        leaders[name] = f'{COMP_AREAS[title]}（官网研究组组长）'
    if seen_areas != COMP_AREAS.keys():
        raise ValueError('incomplete PolyU COMP research groups')
    return leaders


def parse_dsai_area(body, area):
    text = body.decode('utf-8-sig')
    title, _ = DSAI_AREAS[area]
    heading = re.search(r'<h1[^>]+class="[^"]*\bplate-title__text\b[^"]*"[^>]*>(.*?)</h1>',text,re.S)
    faculty = re.search(r'<h2[^>]*>\s*Faculty\s*</h2>(.*)',text,re.S)
    if not heading or clean(unescape(re.sub(r'<[^>]+>','',heading[1]))) != title or not faculty:
        raise ValueError('unrecognised PolyU DSAI research area directory')
    section = re.split(r'<h2\b', faculty[1], maxsplit=1)[0]
    if '<table' not in section and '<ul' not in section:
        raise ValueError('unrecognised PolyU DSAI research area directory')
    keys = set()
    for href in re.findall(r'<a\s+[^>]*href="([^"]+)"', section):
        key = profile_key(urljoin(ORIGIN,unescape(href)),'dsai')
        if key:
            keys.add(key)
    if not 3 <= len(keys) <= 40:
        raise ValueError('incomplete PolyU DSAI area directory')
    return keys


def attach_directions(comp, dsai, leaders, memberships):
    matched = set()
    for row in comp:
        name = row['name'].casefold()
        if name in leaders:
            row['direction'] = leaders[name]
            matched.add(name)
    if matched != leaders.keys():
        raise ValueError('PolyU COMP leaders could not be matched to faculty')
    for row in dsai:
        key = profile_key(row['profile_url'],'dsai')
        titles = [translation for area,(_,translation) in DSAI_AREAS.items() if key in memberships[area]]
        if titles:
            row['direction'] = '；'.join(titles)
    if sum(bool(r['direction']) for r in dsai) < 12:
        raise ValueError('too few DSAI programme-area matches')


def retrieve(url):
    if not allowed(url):
        raise ValueError('official page access rules could not be confirmed')
    time.sleep(4)
    return fetch(url)


def run():
    preview = '--preview' in sys.argv
    key = os.environ.get('SUPABASE_SECRET_KEY', '').strip()
    if not preview and not key:
        raise ValueError('SUPABASE_SECRET_KEY is not configured')
    comp = parse_directory(retrieve(directory_url('comp')),'comp')
    dsai = parse_directory(retrieve(directory_url('dsai')),'dsai')
    leaders = parse_comp_leaders(retrieve(COMP_GROUPS))
    memberships = {area:parse_dsai_area(retrieve(area_url(area)),area) for area in DSAI_AREAS}
    attach_directions(comp,dsai,leaders,memberships)
    timestamp = datetime.now(timezone.utc).isoformat()
    snapshots = [{'source_key':f'polyu-{dept}-faculty','source_url':directory_url(dept),
                  'retrieved_at':timestamp,'entries':rows} for dept,rows in [('comp',comp),('dsai',dsai)]]
    if preview:
        print(json.dumps(snapshots,ensure_ascii=False,indent=2))
        return
    database_call(database_url(),key,'official_supervisor_snapshots?on_conflict=source_key',
                  method='POST',data=snapshots,merge_duplicates=True)
    for snapshot in snapshots:
        print(f"{snapshot['source_key']}: refreshed {len(snapshot['entries'])} records")


if __name__ == '__main__':
    try:
        run()
    except Exception as exc:
        print(f'PolyU faculty refresh failed: {exc}',file=sys.stderr)
        sys.exit(1)
