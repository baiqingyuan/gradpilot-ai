"""Refresh the University of Macau's FIC computing faculty directories."""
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

ORIGIN = 'https://fic.um.edu.mo'
DIRECTORIES = {
    'csc': ('計算機科學系', (34, 72), ('Chair Professors', 'Distinguished Professors', 'Professors',
            'Associate Professors', 'Assistant Professors', 'Senior Instructors',
            'Emeritus Chair Professor', 'Emeritus Professor')),
    'aix': ('人工智能系', (15, 46), ('Professors', 'Associate Professors', 'Assistant Professors')),
}
ROLES = {
    'Chair Professors': '讲座教授', 'Distinguished Professors': '杰出教授',
    'Professors': '教授', 'Associate Professors': '副教授', 'Assistant Professors': '助理教授',
    'Senior Instructors': '高级导师', 'Emeritus Chair Professor': '荣休讲座教授', 'Emeritus Professor': '荣休教授',
}
# Only match terms appearing in the row's explicitly labelled research text.
TOPICS = {
    r'\b(?:large language models?|llms?|multimodal llm)\b': '大语言模型',
    r'\bretrieval augmented generation\b': '检索增强生成',
    r'\bagents?\b': '智能体',
    r'\b(?:genai|aigc|ai-generated content)\b': '生成式人工智能',
    r'\b(?:ai security|adversarial machine learning|trustworth(?:y|iness))\b': '可信与安全',
    r'\b(?:information security|usable security|privacy|fraud detection|forensics?)\b': '信息安全与隐私',
    r'\bnatural language processing\b': '自然语言处理',
    r'\bmachine translation\b': '机器翻译',
    r'\bcomputer vision\b': '计算机视觉',
    r'\b(?:image processing|image analysis|remot[e] sensing imaging)\b': '图像处理',
    r'\bpattern (?:recognition|analysis)\b': '模式识别',
    r'\b(?:cloud computing|mobile/cloud computing)\b': '云计算',
    r'\b(?:distributed systems?|distributed algorithms)\b': '分布式系统与算法',
    r'\b(?:blockchains?|decentralized finance)\b': '区块链',
    r'\b(?:fintech|financial technology|financial engineering)\b': '金融科技',
    r'\b(?:big data|data analytics)\b': '大数据与数据分析',
    r'\b(?:datas? mining|web mining)\b': '数据挖掘',
    r'\bdatabases?\b': '数据库',
    r'\binformation retrieval\b': '信息检索',
    r'\bfederated learning\b': '联邦学习',
    r'\bmachine learning\b': '机器学习',
    r'\bdeep learning\b': '深度学习',
    r'\b(?:edge ai|edge computing|on-device learning)\b': '边缘智能',
    r'\b(?:robot learning|robotic manipulation|embodied ai)\b': '机器人学习与具身智能',
    r'\b(?:autonomous vehicles|autonomous driving|self-driving cars)\b': '自动驾驶',
    r'\b(?:optimization|optimisation)\b': '优化',
    r'\b(?:internet of things|iot)\b': '物联网',
    r'\b(?:wireless communications?|networking|computer networks)\b': '通信与网络',
    r'\b(?:scientific and engineering computing|scientific computing)\b': '科学计算',
    r'\b(?:human-computer interaction|human interfaces|multi-touch)\b': '人机交互',
    r'\b(?:visualization|visualisation)\b': '可视化',
    r'\bcomputer graphics\b': '计算机图形学',
    r'\bvirtual reality\b': '虚拟现实',
    r'\bformal methods\b': '形式化方法',
    r'\b(?:concurrent programming|transactional systems)\b': '并发与事务系统',
    r'\b(?:embedded systems|real time scheduling)\b': '嵌入式与实时系统',
    r'\b(?:gpu|high-performance software)\b': '高性能计算',
    r'\b(?:algorithmic game theory|dynamic data structure|theoretical computer science)\b': '理论计算机与算法',
    r'\b(?:medical image analysis|ai in healthcare|digital biomarkers)\b': '计算医学与数字健康',
    r'\b(?:brain imaging|cognition)\b': '认知与脑成像研究',
    r'\b(?:ai for science|ai for biology|ai for chemistry)\b': 'AI for Science',
    r'\b(?:ict in education|it in education|virtual learning environments?)\b': '教育技术',
    r'\b(?:information systems|decision support systems|business intelligence)\b': '信息系统',
    r'\b(?:statistical learning|uncertainty estimation)\b': '统计学习',
    r'\b(?:signal processing|visual slam|spatial intelligence)\b': '信号处理与空间感知',
}

def directory_url(department):
    return f'{ORIGIN}/{department}/acadstaff/'


class StaffTable(HTMLParser):
    def __init__(self):
        super().__init__()
        self.active = False
        self.complete = False
        self.row = None
        self.field = None
        self.rows = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'table':
            if self.active or (self.complete and attrs.get('id') == 'stafflist'):
                raise ValueError('unexpected faculty table')
            self.active = attrs.get('id') == 'stafflist'
        if not self.active:
            return
        if tag == 'tr':
            if self.row is not None:
                raise ValueError('unclosed faculty row')
            self.row = {'raw': [], 'heading': [], 'name': [], 'research': [], 'sections': [], 'href': ''}
        if self.row is None:
            return
        classes = attrs.get('class', '').split()
        field = ('heading' if tag == 'h4' else 'name' if 'staffname' in classes else
                 'research' if 'research' in classes else None)
        if field:
            if self.field or self.row[field]:
                raise ValueError('overlapping or duplicate faculty field')
            self.field = (tag, field)
            if field == 'name':
                self.row['href'] = attrs.get('href', '')
        if tag == 'br':
            self.handle_data(' ')

    def handle_data(self, text):
        if self.row is not None:
            self.row['raw'].append(text)
            if self.field:
                self.row[self.field[1]].append(text)

    def handle_endtag(self, tag):
        if self.field and self.field[0] == tag:
            if self.field[1] == 'research':
                self.row['sections'].append(' '.join(''.join(self.row['research']).split()))
                self.row['research'] = []
            self.field = None
        if not self.active:
            return
        if tag == 'tr':
            if self.row is None or self.field:
                raise ValueError('unclosed faculty row fields')
            self.rows.append(self.row)
            self.row = None
        elif tag == 'table':
            if self.row is not None:
                raise ValueError('unclosed faculty table')
            self.active = False
            self.complete = True


def safe_profile(raw, source):
    candidate = urlsplit(urljoin(source, raw))
    if candidate.scheme != 'https' or candidate.query or candidate.fragment:
        return source
    if candidate.netloc in ('fic.um.edu.mo', 'feg.um.edu.mo'):
        allowed_path = r'/people/[\w-]+/'
    elif candidate.netloc == 'ccbs.iaibs.um.edu.mo':
        allowed_path = r'/professor/[\w-]+/'
    else:
        return source
    return candidate.geturl() if re.fullmatch(allowed_path, candidate.path, flags=re.ASCII) else source


def parse_directory(document, department):
    label, (low, high), expected_groups = DIRECTORIES[department]
    body = document.decode('utf-8-sig')
    if label not in body:
        raise ValueError('wrong FIC department')
    parser = StaffTable()
    parser.feed(body)
    parser.close()
    if not parser.complete or parser.active:
        raise ValueError('missing or truncated FIC faculty table')
    source = directory_url(department)
    counts, entries, names, profiles = {}, [], set(), set()
    group = ''
    for row in parser.rows:
        heading, name, raw = (' '.join(''.join(row[key]).split()) for key in ('heading', 'name', 'raw'))
        known_interests = [part for part in row['sections'] if part.casefold().startswith('research interests:')]
        if heading:
            if heading not in expected_groups or heading in counts or name or row['sections']:
                raise ValueError('unexpected FIC faculty group')
            group = heading
            counts[group] = 0
            continue
        if not raw:
            continue
        if (not group or not 3 <= len(name) <= 100 or name.casefold() in names
                or not re.fullmatch(r"[\w.,'’ÁÉ -]+", name, flags=re.UNICODE)
                or len(known_interests) != 1):
            raise ValueError('invalid or duplicate FIC faculty entry')
        profile = safe_profile(row['href'], source)
        if profile != source and profile in profiles:
            raise ValueError('duplicate FIC faculty profile')
        profiles.add(profile)
        names.add(name.casefold())
        counts[group] += 1
        topics = [topic for pattern, topic in TOPICS.items() if re.search(pattern, known_interests[0], re.I)]
        entries.append({
            'name': re.sub(r', (?:Ph\.D\.|DPhil\.|Ed\.D\.|M\.Sc\.)$', '', name),
            'role': ROLES[group], 'direction': '；'.join(topics[:8]),
            'profile_url': profile, 'source_group': ROLES[group],
        })
    if (tuple(counts) != expected_groups or not all(counts.values()) or not low <= len(entries) <= high
            or sum(bool(x['direction']) for x in entries) < len(entries) * 0.8):
        raise ValueError('incomplete FIC faculty roster or research interests')
    if len({x['name'].casefold() for x in entries}) != len(entries):
        raise ValueError('duplicate FIC names after normalization')
    return entries


def refresh(preview=False):
    token = os.environ.get('SUPABASE_SECRET_KEY', '').strip()
    if not preview and not token:
        raise ValueError('SUPABASE_SECRET_KEY is not configured')
    snapshots = []
    for department in DIRECTORIES:
        url = directory_url(department)
        if not allowed(url):
            raise ValueError('official page access rules could not be confirmed')
        time.sleep(4)
        entries = parse_directory(fetch(url), department)
        snapshots.append({
            'source_key': f'um-{department}-faculty', 'source_url': url, 'entries': entries,
            'retrieved_at': datetime.now(timezone.utc).isoformat(),
        })
    if preview:
        print(json.dumps(snapshots, ensure_ascii=False, indent=2))
        return
    database_call(database_url(), token, 'official_supervisor_snapshots?on_conflict=source_key',
                  method='POST', data=snapshots, merge_duplicates=True)
    for snapshot in snapshots:
        print(f"{snapshot['source_key']}: refreshed {len(snapshot['entries'])} entries")


if __name__ == '__main__':
    try:
        refresh('--preview' in sys.argv)
    except Exception as exc:
        print(f'UM faculty refresh failed: {exc}', file=sys.stderr)
        sys.exit(1)
