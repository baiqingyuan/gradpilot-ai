"""Refresh the academic subset of the NUS Computing public directory."""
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

SOURCE = 'https://www.comp.nus.edu.sg/about/faculty/'
KEY = 'nus-computing-faculty'
LLM_SOURCE = 'https://ml.comp.nus.edu.sg/LLM.html'
LLM_PROFILE = 'https://www.comp.nus.edu.sg/cs/people/kenji'
TITLE = 'Faculty & Staff - NUS Computing'
DEPARTMENTS = {
    'Computer Science': '计算机科学系',
    'Department of Information Systems and Data Analysis': '信息系统与分析系',
}
AREAS = {
    'Artificial Intelligence': '人工智能',
    'Algorithms & Theory': '算法与理论',
    'Security': '网络安全',
    'Data Science & Business Analytics': '数据科学与商业分析',
    'Healthcare Informatics': '健康信息学',
    'Digital Transformation, Platforms & Innovation': '数字化转型与平台创新',
    'Computational Biology': '计算生物学',
    'FinTech': '金融科技',
    'Computational Social Science': '计算社会科学',
    'Intelligent Systems': '智能系统',
    'Database': '数据库',
    'Media': '媒体计算',
    'Systems & Networking': '计算机系统与网络',
    'Programming Languages & Software Engineering': '编程语言与软件工程',
}
PROFILE = re.compile(r'https://www\.comp\.nus\.edu\.sg/(?:cs|disa)/people/[A-Za-z0-9][A-Za-z0-9_-]{0,70}/?')
STRING = r'"(?:[^"\\\r\n]|\\.)*"'
ACADEMIC_ROLE = re.compile(r'Professor|Lecturer|Fellow')


def field(block, name, shape):
    match = re.search(r'(?m)^[ \t]*'+name+r':[ \t]*('+shape+r')\s*,', block)
    if not match:
        raise ValueError(f'NUS directory field missing: {name}')
    return match[1]


def parse_directory(body):
    html = body.decode('utf-8-sig')
    title = re.search(r'<title[^>]*>(.*?)</title>', html, re.I | re.S)
    if not title or unescape(title[1]).strip() != TITLE or '</html>' not in html.lower():
        raise ValueError('unexpected or truncated NUS directory')
    # The site sends Vue data in an inline script. Read the limited public
    # academic fields directly and never execute JavaScript from the response.
    scripts = re.findall(r'<script\b[^>]*>(.*?)</script>', html, re.S | re.I)
    candidates = [script for script in scripts if 'blog_list = new Vue' in script and 'areaHash:' in script]
    if len(candidates) != 1:
        raise ValueError('NUS directory data block did not match')
    directory = candidates[0]
    mapping = re.search(r'areaHash:\s*\{(.*?)\}', directory, re.S)
    if not mapping:
        raise ValueError('NUS direction labels did not match')
    labels = dict(re.findall(r"^\s*'(\d+)':\s*'([^'\r\n]+)'", mapping[1], re.M))
    if not set(AREAS) <= set(labels.values()):
        raise ValueError('NUS direction codes changed')
    records = re.split(r'(?m)^[ \t]*\{[ \t]*division:[ \t]*', directory)[1:]
    entries = []
    for record in records:
        if not re.match(r'"All"\s*,', record) or field(record, 'category', r"'[asf]'") != "'f'":
            continue
        name = unescape(json.loads(field(record, 'name', STRING))).strip()
        roles = [unescape(json.loads(role)).strip()
                 for role in re.findall(STRING, field(record, 'appt', r'\[[^\]]*\]'))]
        # The same dataset contains administrative and research-support posts.
        if not any(ACADEMIC_ROLE.search(role) for role in roles):
            continue
        department = json.loads(field(record, 'deptList', STRING))
        bio = field(record, 'bio', r"'[^'\r\n]*'")[1:-1]
        if (department not in DEPARTMENTS or not 2 <= len(name) <= 120
                or any(c in name for c in '<>@\n\r')
                or (bio and not PROFILE.fullmatch(bio))):
            raise ValueError('invalid academic name, department or profile link')
        codes = re.findall(r"'(\d+)'", field(record, 'area', r'\[[^\]]*\]'))
        if any(code not in labels for code in codes):
            raise ValueError('NUS academic direction code not found')
        direction = '；'.join(dict.fromkeys(AREAS.get(labels[code], labels[code]) for code in codes))
        entries.append({'name':name,'role':'；'.join(dict.fromkeys(roles)),
                        'direction':direction,'profile_url':bio or SOURCE,
                        'source_group':DEPARTMENTS[department]})
    if not (180 <= len(entries) <= 310 and len({p['name'] for p in entries}) == len(entries)
            and sum(bool(p['direction']) for p in entries) >= len(entries)*0.6
            and all(2 <= len(p['role']) <= 300 and '@' not in p['role'] for p in entries)
            and set(p['source_group'] for p in entries) == set(DEPARTMENTS.values())):
        raise ValueError('partial or duplicate NUS academic directory')
    return entries


def add_lab_focus(entries, body):
    html = body.decode('utf-8-sig')
    visible = ' '.join(unescape(re.sub(r'<[^>]+>', ' ', html)).split())
    members = [entry for entry in entries if entry['profile_url'].rstrip('/') == LLM_PROFILE]
    statement = re.search(r'Research interests in our lab at NUS:\s*([^:]{1,110}?)(?:ABOUT OUR LAB|$)', visible, re.I)
    if (len(members) != 1 or members[0]['name'].casefold() != 'kenji kawaguchi'
            or 'name: kenji kawaguchi' not in visible.casefold() or not statement
            or not re.search(r'large language models?', statement[1], re.I)):
        raise ValueError('NUS LLM lab identity or research heading did not match')
    member = members[0]
    tags = ['大语言模型']
    if re.search(r'deep learning', statement[1], re.I):
        tags.append('深度学习')
    member['direction'] = '；'.join(filter(None, [member['direction'], *tags]))


def refresh(preview=False):
    token = os.environ.get('SUPABASE_SECRET_KEY', '').strip()
    if not preview and not token:
        raise ValueError('SUPABASE_SECRET_KEY is not configured')
    rules = {}
    bodies = []
    for url, limit in ((SOURCE, 3*1024*1024), (LLM_SOURCE, 128*1024)):
        if not allowed(url, rules):
            raise ValueError('official page access rules could not be confirmed')
        sleep(3)
        bodies.append(fetch(url, limit))
    entries = parse_directory(bodies[0])
    add_lab_focus(entries, bodies[1])
    snapshot = {'source_key':KEY,'source_url':SOURCE,
                'retrieved_at':datetime.now(timezone.utc).isoformat(),'entries':entries}
    if preview:
        print(json.dumps(snapshot,ensure_ascii=False,indent=2))
        return
    database_call(database_url(),token,'official_supervisor_snapshots?on_conflict=source_key',
                  method='POST',data=snapshot,merge_duplicates=True)
    print(f'{KEY}: refreshed {len(entries)} entries')


if __name__ == '__main__':
    try:
        refresh('--preview' in sys.argv)
    except Exception as exc:
        print(f'NUS Computing faculty refresh failed: {exc}',file=sys.stderr)
        sys.exit(1)
