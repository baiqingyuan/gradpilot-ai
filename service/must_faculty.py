"""Refresh MUST's computer science staff and its separate degree supervisor roster."""
import json
import os
import re
import sys
import time
from datetime import datetime, timezone
from html import unescape
from html.parser import HTMLParser
from urllib.parse import urlsplit

try:
    from service.monitor import allowed, database_call, database_url, fetch
except ModuleNotFoundError:
    from monitor import allowed, database_call, database_url, fetch

HOST = 'https://fie.must.edu.mo'
LOCALE = '?locale=zh_CN'
DIRECTORIES = {
    '1444': ('must-cse-faculty', '教研团队', 48, 85),
    '1447': ('must-cse-supervisors', '硕士及博士学位导师', 49, 85),
}
SUPERVISION_RULE = '注：职称为助理教授及以上者，可指导相关课程的硕士研究生；姓名加"*"者，可指导相关课程的博士研究生。'
# Fetch a small fixed set of profile pages for which a dedicated research section has been checked.
PROFILE_IDS = ('11446', '1909', '11443', '523', '13213', '548', '1892', '481', '536', '534', '474', '530', '1877',
               '12707', '423', '1567', '13660', '403', '13655')
TOPICS = (
    (r'large language models?|\bllms?\b|大语言模型|大模型', '大语言模型'),
    (r'agentic ai|multi.agent|model.based agent|智能体', '智能体'),
    (r'generative ai|diffusion models|生成式人工智能', '生成式人工智能'),
    (r'multi.?modal|多模态', '多模态信息处理'),
    (r'trustworthy (?:ai|large language models?)|ai security|可信人工智能', '可信人工智能与安全'),
    (r'network security|网络安全', '网络安全'),
    (r'information security|software security|隐私保护|信息安全', '信息与软件安全'),
    (r'artificial intelligen\w*|\bai fundamental\b|人工智能', '人工智能'),
    (r'computer vision|计算机视觉', '计算机视觉'),
    (r'computer graphics|计算机图形', '计算机图形学'),
    (r'image processing|图像处理', '图像处理'),
    (r'pattern recognition|biometrics|模式识别', '模式与生物特征识别'),
    (r'face analysis|sign language recognition|手语识别', '人脸与手语识别'),
    (r'machine learning|机器学习', '机器学习'),
    (r'deep learning|深度学习', '深度学习'),
    (r'reinforcement learning|强化学习', '强化学习'),
    (r'data science|data processing and analysis|big data analytics|数据科学', '数据科学与分析'),
    (r'explainable artificial intelligence|\bxai\b|可解释人工智能', '可解释人工智能'),
    (r'edge intelligence|\baiot\b|边缘智能', '边缘智能'),
    (r'internet of things|\biot\b|物联网', '物联网'),
    (r'optical networks|optical fiber|光纤', '光通信与传感'),
    (r'wireless networks?|wireless (?:communications?|networking)|无线网络', '无线网络'),
    (r'network management|next.generation internet', '网络管理与下一代互联网'),
    (r'software engineering|mining software repositories|软件工程', '软件工程'),
    (r'high performance computing|data.level parallelism|高性能计算', '高性能计算'),
    (r'scientific computing|科学计算', '科学计算'),
    (r'remote sensing|遥感', '遥感数据处理'),
    (r'blockchain|区块链', '区块链'),
    (r'quantum ai|quantum machine learning|量子机器学习', '量子人工智能'),
    (r'federated learning', '联邦学习'),
    (r'graph theory', '图论'),
    (r'\bar/vr\b|virtual reality', '增强现实与虚拟现实'),
    (r'autonomous driving', '自动驾驶'),
    (r'surgery robot', '手术机器人'),
    (r'knowledge.based systems', '知识系统'),
    (r'intelligent information processing|智能信息处理', '智能信息处理'),
)
RESEARCH_HEADINGS = {'research area', 'research areas', 'research interests', '研究方向', '研究兴趣', '研究领域', '研究領域'}


def clean(value):
    return ' '.join(value.split())


def directory_url(group):
    return f'{HOST}/person/id-{group}.html{LOCALE}'


class PersonnelDirectory(HTMLParser):
    def __init__(self):
        super().__init__()
        self.depth = 0
        self.complete = False
        self.card = None
        self.field = None
        self.rows = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = attrs.get('class', '').split()
        if tag == 'ul':
            if self.depth:
                self.depth += 1
            elif attrs.get('id') == 'personnel-detail':
                if self.complete:
                    raise ValueError('repeated MUST faculty directory')
                self.depth = 1
        if not self.depth:
            return
        if tag == 'li' and 'hover-scale-1' in classes:
            if self.card is not None:
                raise ValueError('unclosed MUST faculty card')
            self.card = {'name': [], 'role': [], 'links': []}
        if self.card is None:
            return
        if tag == 'div' and ('name-hover' in classes or 'italic' in classes):
            field = 'name' if 'name-hover' in classes else 'role'
            if self.field or self.card[field]:
                raise ValueError('overlapping MUST faculty fields')
            self.field = field
        if tag == 'a' and self.field == 'name':
            self.card['links'].append(attrs.get('href', ''))

    def handle_data(self, text):
        if self.field:
            self.card[self.field].append(text)

    def handle_endtag(self, tag):
        if tag == 'div' and self.field:
            self.field = None
        if tag == 'li' and self.card is not None:
            if self.field:
                raise ValueError('unclosed MUST faculty field')
            self.rows.append(self.card)
            self.card = None
        if tag == 'ul' and self.depth:
            self.depth -= 1
            if not self.depth:
                self.complete = True


def canonical_profile(url, group):
    link = urlsplit(url)
    if (link.scheme == 'https' and link.netloc == 'fie.must.edu.mo' and link.query == 'locale=zh_CN'
            and not link.fragment and re.fullmatch(rf'/id-{group}/person/view/id-[0-9]+\.html', link.path)):
        return url
    return directory_url(group)


def parse_directory(body, group):
    text = body.decode('utf-8-sig')
    _, title, low, high = DIRECTORIES[group]
    if title not in text or '计算机科学与工程学院' not in text:
        raise ValueError('unexpected MUST roster page')
    if group == '1447' and SUPERVISION_RULE not in unescape(text):
        raise ValueError('MUST supervisor eligibility note changed')
    parser = PersonnelDirectory()
    parser.feed(text)
    parser.close()
    if not parser.complete or parser.card is not None or not low <= len(parser.rows) <= high:
        raise ValueError('missing or truncated MUST faculty roster')
    names, profiles, entries = set(), set(), []
    for row in parser.rows:
        display = clean(''.join(row['name']))
        name = display.removesuffix('*').strip()
        title = clean(''.join(row['role']))
        if (not 2 <= len(name) <= 100 or name in names or not re.fullmatch(r"[\w.'’ -]+", name)
                or not 2 <= len(title) <= 100 or '教授' not in title or '@' in title
                or len(row['links']) != 1 or (group == '1444' and '*' in display)):
            raise ValueError('invalid or duplicate MUST faculty row')
        profile = canonical_profile(row['links'][0], group)
        if profile in profiles and profile != directory_url(group):
            raise ValueError('duplicate MUST faculty profile')
        group_label = '计算机科学与工程学院教研团队'
        role = title
        if group == '1447':
            doctoral = display.endswith('*')
            group_label = '官网标注可指导博士及硕士' if doctoral else '官网标注可指导硕士'
            role = f'{title} · {group_label}'
        entries.append({'name': name, 'role': role, 'direction': '', 'profile_url': profile,
                        'source_group': group_label})
        names.add(name)
        profiles.add(profile)
    if group == '1447' and not 35 <= sum('指导博士' in row['role'] for row in entries) < len(entries):
        raise ValueError('unexpected MUST doctoral eligibility count')
    return entries


def parse_interests(body, name):
    text = body.decode('utf-8-sig')
    person = re.search(r'<div\s+class=["\']name["\']\s*>\s*([^<>]+)</div>', text)
    resume = re.search(r'<div\s+class=["\'][^"\']*\bresume-detail\b[^"\']*["\'][^>]*>(.*?)</main>', text, re.S)
    if not person or clean(unescape(person[1])).rstrip('*').strip() != name or not resume:
        raise ValueError('MUST profile identity could not be verified')
    research = []
    active = False
    for match in re.finditer(r'<(p|li|h[2-4])\b[^>]*>(.*?)</\1>', resume[1], re.S | re.I):
        content = clean(unescape(re.sub(r'<[^>]+>', ' ', match[2])))
        if not content:
            continue
        if content.casefold().rstrip(' :：') in RESEARCH_HEADINGS:
            active = True
            continue
        if not active:
            continue
        if (match[1].lower().startswith('h') or re.search(r'<(?:strong|b)\b', match[2], re.I)
                or len(research) == 16):
            break
        if len(content) <= 380 and '@' not in content and not re.search(r'<a\s', match[2], re.I):
            research.append(content)
    subject = ' '.join(research)
    topics = [label for pattern, label in TOPICS if re.search(pattern, subject, flags=re.I)]
    if not topics:
        raise ValueError(f'MUST profile research section unavailable for {name}')
    return '；'.join(topics[:8])


def retrieve(url, rules_cache):
    if not allowed(url, rules_cache):
        raise ValueError('official page access rules could not be confirmed')
    time.sleep(4)
    return fetch(url)


def refresh(preview=False):
    token = os.environ.get('SUPABASE_SECRET_KEY', '').strip()
    if not preview and not token:
        raise ValueError('SUPABASE_SECRET_KEY is not configured')
    rules_cache = {}
    staff = parse_directory(retrieve(directory_url('1444'), rules_cache), '1444')
    supervisors = parse_directory(retrieve(directory_url('1447'), rules_cache), '1447')
    staff_by_url = {row['profile_url']: row for row in staff}
    topics = {}
    for profile_id in PROFILE_IDS:
        url = f'{HOST}/id-1444/person/view/id-{profile_id}.html{LOCALE}'
        row = staff_by_url.get(url)
        if row:
            topics[row['name']] = parse_interests(retrieve(url, rules_cache), row['name'])
    if len(topics) < len(PROFILE_IDS) - 2:
        raise ValueError('MUST research profile coverage changed')
    collected = datetime.now(timezone.utc).isoformat()
    snapshots = []
    for group, entries in [('1444', staff), ('1447', supervisors)]:
        for row in entries:
            row['direction'] = topics.get(row['name'], '')
        snapshots.append({'source_key': DIRECTORIES[group][0], 'source_url': directory_url(group),
                          'retrieved_at': collected, 'entries': entries})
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
        print(f'MUST faculty refresh failed: {exc}', file=sys.stderr)
        sys.exit(1)
