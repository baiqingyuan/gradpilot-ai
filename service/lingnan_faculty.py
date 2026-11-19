"""Read the academic sections of Lingnan University's School of Data Science roster."""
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

SOURCE = 'https://www.ln.edu.hk/sds/the-school-management-board/people'
KEY = 'lingnan-sds-faculty'
INTERESTS_SOURCE = 'https://www.ln.edu.hk/rpg/admission/distinguished-professors-in-lingnan'
# Match the names used in the Graduate School biographies to the central school roster.
BIOGRAPHY_NAMES = {
    'qin si zhao joe': 'professor qin si zhao joe',
    'chan raymond hon fu': 'professor chan raymond hon fu',
    'yao xin': 'professor yao xin',
    'kwong sam tak wu': 'professor kwong sam tak wu',
    'song yongduan': 'professor song yongduan',
    'morel jean-michel': 'professor morel jean-michel henri olivier',
}
TOPICS = {
    'data science and analytics': '数据科学与分析',
    'machine learning': '机器学习',
    'numerical linear algebra': '数值线性代数',
    'numerical analysis': '数值分析',
    'image processing': '图像处理',
    'evolutionary computation': '进化计算',
    'intelligent optimisation': '智能优化',
    'ai': '人工智能',
    'evolutionary algorithms': '进化算法',
    'video coding': '视频编码',
    'pattern recognition': '模式识别',
    'neural networks and learning control systems': '神经网络与学习控制',
    'control theory and applications': '控制理论与应用',
    'intelligent robotic systems': '智能机器人系统',
    'image and video processing': '图像与视频处理',
    'remote sensing': '遥感',
}
HEADERS = ('Name','Post','Email','Office','Phone')
ACADEMIC_SECTIONS = {
    'School Management': ('学院管理',2),
    'Distinguished Professors': ('杰出教授',3),
    'Academic Staff Members': ('学术人员',30),
}


class Roster(HTMLParser):
    def __init__(self):
        super().__init__()
        self.table = None
        self.tables = []
        self.row = None
        self.cell = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'table':
            if self.table is not None:
                raise ValueError('nested faculty roster')
            if 'ck-table-resized' in attrs.get('class','').split():
                self.table = []
        if self.table is None:
            return
        if tag == 'tr':
            if self.row is not None:
                raise ValueError('unclosed faculty row')
            self.row = []
        elif tag in ('td','th') and self.row is not None:
            if self.cell is not None:
                raise ValueError('unclosed faculty cell')
            self.cell = {'text': [], 'links': [], 'header':tag=='th','width':attrs.get('colspan','1')}
        elif tag == 'a' and self.cell is not None and not self.row:
            self.cell['links'].append(attrs.get('href',''))
        elif tag == 'br' and self.cell is not None:
            self.cell['text'].append(' ')

    def handle_data(self, text):
        if self.cell is not None and (self.cell['header'] or len(self.row)<2):
            self.cell['text'].append(text)

    def handle_endtag(self, tag):
        if self.table is None:
            return
        if tag in ('th','td') and self.cell is not None:
            self.cell['text'] = ' '.join(''.join(self.cell['text']).split())
            self.row.append(self.cell)
            self.cell = None
        elif tag == 'tr' and self.row is not None:
            if self.cell is not None:
                raise ValueError('unclosed faculty cell')
            self.table.append(self.row)
            self.row = None
        elif tag == 'table':
            if self.row is not None:
                raise ValueError('unclosed faculty row')
            self.tables.append(self.table)
            self.table = None


def profile_link(raw):
    link = urljoin(SOURCE,raw)
    url = urlsplit(link)
    if url.scheme!='https' or url.username or url.password or url.port or url.query or url.fragment:
        return SOURCE
    if ((url.hostname=='scholars.ln.edu.hk' and re.fullmatch(r'/en/persons/[\w-]+/?',url.path))
            or (url.hostname=='www.ln.edu.hk' and re.fullmatch(r'/po/people/professor-[\w-]+/?',url.path))):
        return link
    return SOURCE


def parse_roster(body):
    reader = Roster()
    reader.feed(body.decode('utf-8-sig'))
    reader.close()
    tables = [table for table in reader.tables
              if table and tuple(c['text'] for c in table[0])==HEADERS]
    if len(tables)!=1 or reader.table is not None:
        raise ValueError('unrecognised Lingnan faculty roster')
    names, profiles = set(), set()
    records = []
    section = ''
    counts = {}
    for row in tables[0][1:]:
        if len(row)==1 and row[0]['width']=='5':
            section = row[0]['text']
            if section=='Administrative Staff Members':
                break
            if section not in ACADEMIC_SECTIONS or section in counts:
                raise ValueError('unrecognised or repeated academic section')
            counts[section] = 0
            continue
        if section not in ACADEMIC_SECTIONS or len(row)!=len(HEADERS):
            raise ValueError('incomplete Lingnan academic row')
        name, role = (c['text'] for c in row[:2])
        links = row[0]['links']
        if (not name or not 2<=len(role)<=300 or name.casefold() in names or len(links)>1
                or re.search(r'[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}',name+' '+role)):
            raise ValueError('invalid or duplicate Lingnan faculty row')
        profile = profile_link(links[0]) if links else SOURCE
        if profile!=SOURCE:
            canonical=profile.rstrip('/').lower()
            if canonical in profiles:
                raise ValueError('duplicate Lingnan faculty profile')
            profiles.add(canonical)
        names.add(name.casefold())
        counts[section] += 1
        records.append({'name':name,'role':role,'direction':'','profile_url':profile,
                        'source_group':ACADEMIC_SECTIONS[section][0]})
    if (section!='Administrative Staff Members'
            or any(counts.get(name,0)<minimum for name,(_,minimum) in ACADEMIC_SECTIONS.items())
            or len(records)>100):
        raise ValueError('incomplete Lingnan school faculty sections')
    return records


def parse_interests(body):
    text = body.decode('utf-8-sig')
    profiles = re.split(r'<h2\b[^>]*>',text)[1:]
    interests = {}
    for profile in profiles:
        title = re.search(r'<h4\b[^>]*>(.*?)</h4>',profile,re.S)
        if not title:
            continue
        heading = ' '.join(unescape(re.sub(r'<[^>]+>','',title[1])).split())
        display, _, affiliation = heading.partition(',')
        key = re.sub(r'^Prof\.?\s+','',display,flags=re.I).casefold()
        if key not in BIOGRAPHY_NAMES:
            continue
        if not re.search(r'Division of (Artificial Intelligence|Industrial Data Science)',affiliation):
            raise ValueError('unexpected Lingnan research affiliation')
        area = re.search(r'<i\b[^>]*>\s*Research Interests:\s*(.*?)</i>',profile,re.S)
        name = BIOGRAPHY_NAMES[key]
        if not area or name in interests:
            raise ValueError('missing or repeated official research interests')
        labels = [TOPICS[topic] for item in unescape(area[1]).split(';')
                  if (topic := ' '.join(item.casefold().split()).rstrip('.')) in TOPICS]
        if not labels:
            raise ValueError('Lingnan research terms changed')
        interests[name] = '；'.join(dict.fromkeys(labels))
    if interests.keys()!=set(BIOGRAPHY_NAMES.values()):
        raise ValueError('incomplete Lingnan faculty research bios')
    return interests


def apply_interests(records, interests):
    matched = set()
    for row in records:
        name = row['name'].casefold()
        if name in interests:
            row['direction'] = interests[name]
            matched.add(name)
    if matched!=interests.keys():
        raise ValueError('Lingnan biographies could not be matched to the roster')


def retrieve(url):
    if not allowed(url):
        raise ValueError('official page access rules could not be confirmed')
    time.sleep(4)
    return fetch(url)


def run():
    preview = '--preview' in sys.argv
    token = os.environ.get('SUPABASE_SECRET_KEY','').strip()
    if not preview and not token:
        raise ValueError('SUPABASE_SECRET_KEY is not configured')
    entries = parse_roster(retrieve(SOURCE))
    apply_interests(entries,parse_interests(retrieve(INTERESTS_SOURCE)))
    snapshot = {'source_key':KEY,'source_url':SOURCE,
                'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':entries}
    if preview:
        print(json.dumps(snapshot,ensure_ascii=False,indent=2))
        return
    database_call(database_url(),token,'official_supervisor_snapshots?on_conflict=source_key',
                  method='POST',data=snapshot,merge_duplicates=True)
    print(f'{KEY}: refreshed {len(entries)} entries')


if __name__=='__main__':
    try:
        run()
    except Exception as exc:
        print(f'Lingnan faculty refresh failed: {exc}',file=sys.stderr)
        sys.exit(1)
