"""Refresh the academic directory of NTU Singapore's CCDS."""
import json
import os
import re
import sys
from datetime import datetime, timezone
from html import unescape
from time import sleep

try:
    from service.monitor import allowed, database_call, database_url, fetch
except ModuleNotFoundError:
    from monitor import allowed, database_call, database_url, fetch

SOURCE = 'https://www.ntu.edu.sg/computing/our-faculty/faculty-at-ccds'
TITLE = 'Faculty Directory | College of Computing and Data Science | NTU Singapore'
KEY = 'ntu-ccds-faculty'
PROFILE = re.compile(r'https://dr\.ntu\.edu\.sg/entities/person/[A-Za-z0-9][A-Za-z0-9._%-]{1,119}')
KEYWORDS = {
    'Computer Science and Engineering': '计算机科学与工程',
    'Artificial and Augmented Intelligence': '人工智能与增强智能',
    'Information Sciences and Systems': '信息科学与系统',
    'Computational Intelligence': '计算智能',
    'Mathematics': '数学',
    'Computer Vision and Sensing': '计算机视觉与感知',
    'Parallel and Distributed Computing': '并行与分布式计算',
    'Interactive Digital Media': '交互式数字媒体',
    'Cyber Security and Forensics': '网络安全与数字取证',
    'Computing Hardware and Architecture': '计算机硬件与体系结构',
    'Computer Networks and Communications': '计算机网络与通信',
    'Graphics and Interactive Computing': '计算机图形学与交互计算',
    'Robotics and Intelligent Systems': '机器人与智能系统',
    'Hardware and Embedded Systems': '嵌入式系统',
    'Biomedical Informatics and Data Science': '生物医学信息学与数据科学',
    'Internet of Things': '物联网',
    'Machine-Person Interoperability': '人机交互',
    'Linguistics and Multilingual Studies': '语言学与多语研究',
}
NAME_PREFIX = re.compile(r'^(?:Assoc Prof|Asst Prof|Prof|Dr|Mr|Ms|Mrs)\s+')
DIRECTIONS = (
    (r'\blarge language models?\b|\bLLMs?\b', '大语言模型'),
    (r'\bnatural language processing\b|\bNLP\b', '自然语言处理'),
    (r'\bgenerative AI\b', '生成式人工智能'),
    (r'\bmachine learning\b', '机器学习'),
    (r'\bdeep learning\b', '深度学习'),
    (r'\bdata science\b', '数据科学'),
    (r'\bcyber[- ]?security\b', '网络安全'),
)
RESEARCH = re.compile(r'\bresearch (?:interests (?:are in|include|lie in|focus on)|focuses on)\s+([^.!?]{4,220})', re.I)


def plain(markup):
    return ' '.join(unescape(re.sub(r'<[^>]+>', ' ', markup)).split())


def parse_directory(body):
    html = body.decode('utf-8-sig')
    title = re.search(r'<title[^>]*>(.*?)</title>', html, re.I | re.S)
    if not title or plain(title[1]) != TITLE:
        raise ValueError('NTU CCDS directory title did not match')
    # The directory is a single page. Require the footer and each card's
    # title, an official research profile and a CCDS appointment.
    if '</html>' not in html.lower():
        raise ValueError('truncated NTU CCDS directory')
    cards = re.split(r'<div class="img-card__body"\s*>', html)[1:]
    if not 100 <= len(cards) <= 180:
        raise ValueError('unexpected NTU CCDS directory size')
    rows = []
    for card in cards:
        name_link = re.search(r'<h3 class="img-card__title"[^>]*>\s*<a href="([^"]+)"[^>]*>(.*?)</a>\s*</h3>', card, re.S)
        paragraphs = re.findall(r'<p class="img-card__desc"[^>]*>(.*?)</p>', card, re.S)
        if not name_link or len(paragraphs) not in (2, 3) or not PROFILE.fullmatch(name_link[1]):
            raise ValueError('invalid NTU CCDS faculty card')
        name = NAME_PREFIX.sub('', plain(name_link[2]))
        if not re.fullmatch(r"[\w .,()（）’'\u2010\u2011-]{2,100}", name):
            raise ValueError('invalid NTU CCDS academic name')
        appointments = plain(paragraphs[1]).removeprefix('Appointments:').strip()
        roles = re.findall(r'(?:^|[\r\n])\s*([^,\r\n<>]+), College of Computing (?:&amp;|&) Data Science', paragraphs[1])
        if not roles:
            # The first listed appointment can follow a label and break tag.
            roles = re.findall(r'(?:<br\s*/?>|[\r\n])\s*([^,\r\n<>]+), College of Computing (?:&amp;|&) Data Science', paragraphs[1], re.I)
        roles = list(dict.fromkeys(plain(role) for role in roles if plain(role)))
        role = '；'.join(roles) if roles else appointments
        if not 2 <= len(role) <= 300:
            raise ValueError('invalid NTU CCDS academic role')
        focus = []
        if len(paragraphs) == 3:
            keywords = re.search(r'<span class="interests"[^>]*>(.*?)</span>', paragraphs[2], re.S)
            if not keywords or not plain(paragraphs[2]).startswith('Keywords:'):
                raise ValueError('invalid NTU CCDS research keywords')
            focus = [KEYWORDS.get(term, term) for term in plain(keywords[1]).split(' | ') if term]
        claim = RESEARCH.search(plain(paragraphs[0]))
        if claim:
            focus.extend(label for pattern, label in DIRECTIONS if re.search(pattern, claim[1], re.I))
        rows.append({'name': name, 'role': role, 'direction': '；'.join(dict.fromkeys(focus)),
                     'profile_url': name_link[1], 'source_group': '计算与数据科学学院师资目录'})
    if (len({row['profile_url'] for row in rows}) != len(rows)
            or sum(bool(row['direction']) for row in rows) < len(rows)*0.85):
        raise ValueError('duplicate profiles or incomplete NTU CCDS directions')
    return rows


def refresh(preview=False):
    token = os.environ.get('SUPABASE_SECRET_KEY', '').strip()
    if not preview and not token:
        raise ValueError('SUPABASE_SECRET_KEY is not configured')
    if not allowed(SOURCE):
        raise ValueError('official page access rules could not be confirmed')
    sleep(3)
    entries = parse_directory(fetch(SOURCE))
    snapshot = {'source_key': KEY, 'source_url': SOURCE,
                'retrieved_at': datetime.now(timezone.utc).isoformat(), 'entries': entries}
    if preview:
        print(json.dumps(snapshot, ensure_ascii=False, indent=2))
        return
    database_call(database_url(), token, 'official_supervisor_snapshots?on_conflict=source_key',
                  method='POST', data=snapshot, merge_duplicates=True)
    print(f'{KEY}: refreshed {len(entries)} entries')


if __name__ == '__main__':
    try:
        refresh('--preview' in sys.argv)
    except Exception as exc:
        print(f'NTU CCDS faculty refresh failed: {exc}', file=sys.stderr)
        sys.exit(1)
