"""Refresh the public SMU School of Computing and Information Systems directory."""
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

ORIGIN = 'https://computing.smu.edu.sg'
SOURCE = ORIGIN+'/people/full-time-faculty'
SCHOOL = 'School of Computing and Information Systems'
TITLE = f'Full-time Faculty | {SCHOOL}'
KEY = 'smu-scis-faculty'
SUBJECTS = {
    'Machine Learning & Intelligence': '机器学习与人工智能',
    'Data Management & Mining': '数据管理与数据挖掘',
    'Decision Making & Optimization': '决策与优化',
    'Information Systems Management': '信息系统管理',
    'Technology-Enhanced Learning & Pedagogy': '教育技术',
    'Software Engineering': '软件工程',
    'Analytics & Decision Support': '数据分析与决策支持',
    'Human-Computer Interaction': '人机交互',
    'Cybersecurity': '网络安全',
    'Trustworthiness of Digital Platforms & Devices': '数字平台与设备可信性',
    'Future of Work': '未来工作',
    'Security & Governance of Software/AI Systems': '软件与人工智能安全治理',
    'Urban Mobility & Smart Environment': '城市交通与智慧环境',
    'Social Analytics': '社会数据分析',
    'Multimedia Systems': '多媒体系统',
    'Embodied & Pervasive Systems': '具身与普适计算系统',
    'Ageing & Mental Health': '老龄化与心理健康',
    'Lifestyle & Wellness': '生活方式与健康',
    'Privacy-Preserving Data Sharing & Analytics': '隐私保护数据共享与分析',
    'Biomedical Informatics': '生物医学信息学',
    'Next Generation IT Practices': '信息技术实践',
    'Urban Logistics & Sustainability': '城市物流与可持续性',
    'Misinformation & Disinformation': '虚假信息研究',
    'Homeland Security': '公共安全',
}
TOPICS = (
    (r'\blarge language models?\b|\bllms?\b', '大语言模型'),
    (r'natural language processing|\bnlp\b', '自然语言处理'),
    (r'generative ai|generative artificial intelligence', '生成式人工智能'),
    (r'\bdeep learning\b', '深度学习'),
    (r'\bcomputer vision\b', '计算机视觉'),
    (r'\binformation retrieval\b', '信息检索'),
    (r'\brobotics\b', '机器人'),
    (r'\bcryptography\b', '密码学'),
    (r'\bformal methods\b', '形式化方法'),
    (r'\bdistributed (?:systems|computing)\b', '分布式系统'),
    (r'\boperating systems?\b', '操作系统'),
    (r'\bprivacy\b', '隐私保护'),
)


def parse_directory(body):
    html = body.decode('utf-8-sig')
    title = re.search(r'<title[^>]*>(.*?)</title>', html, re.I|re.S)
    if not title or unescape(title[1]).strip()!=TITLE or '</html>' not in html.lower():
        raise ValueError('unexpected SMU directory page')
    scripts = re.findall(r'<script\b[^>]*class="smu-faculty-instance-settings-json"[^>]*>(.*?)</script>', html, re.S)
    if len(scripts)!=1:
        raise ValueError('SMU faculty data script did not match')
    data = json.loads(scripts[0])
    if data.get('lockedSchools')!=[SCHOOL] or data.get('lockedProfileTypes')!=['Full-time Faculty']:
        raise ValueError('SMU directory filters did not match')
    if not isinstance(data.get('profiles'),list) or not 75<=len(data['profiles'])<=160:
        raise ValueError('partial SMU faculty directory')
    results = []
    for row in data['profiles']:
        name = unescape(row['name']).strip()
        role = ' '.join(unescape(row['designation']).split())
        path = row['profile_url']
        if (SCHOOL not in row['schools'] or 'Full-time Faculty' not in row['profile_types']
                or not re.fullmatch(r'/faculty/profile/[1-9][0-9]{0,7}/[a-z0-9][a-z0-9-]{1,100}',path)
                or not 2<=len(name)<=100 or not 2<=len(role)<=300
                or any(mark in name+role for mark in '<>@\n\r')):
            raise ValueError('invalid SMU academic record')
        labels = []
        for classification in row['research_area_paths']:
            parts = classification.split('|||')
            if len(parts)!=3:
                raise ValueError('invalid SMU faculty subject path')
            if parts[0]==SCHOOL:
                labels.append(SUBJECTS.get(parts[2],parts[2]))
        keywords = row.get('open_research_area','') or ''
        labels.extend(label for pattern,label in TOPICS if re.search(pattern,keywords,re.I))
        results.append({'name':name,'role':role,'direction':'；'.join(dict.fromkeys(labels)),
                        'profile_url':ORIGIN+path,'source_group':'计算与信息系统学院全职师资'})
    if (len({r['profile_url'] for r in results})!=len(results)
            or sum(bool(row['direction']) for row in results)<len(results)*0.85):
        raise ValueError('partial or duplicate SMU faculty subjects')
    return results


def refresh(preview=False):
    token = os.environ.get('SUPABASE_SECRET_KEY','').strip()
    if not preview and not token:
        raise ValueError('SUPABASE_SECRET_KEY is not configured')
    if not allowed(SOURCE):
        raise ValueError('official page access rules could not be confirmed')
    sleep(3)
    entries = parse_directory(fetch(SOURCE))
    snapshot = dict(source_key=KEY,source_url=SOURCE,
                    retrieved_at=datetime.now(timezone.utc).isoformat(),entries=entries)
    if preview:
        print(json.dumps(snapshot,ensure_ascii=False,indent=2))
        return
    database_call(database_url(),token,'official_supervisor_snapshots?on_conflict=source_key',
                  method='POST',data=snapshot,merge_duplicates=True)
    print(f'{KEY}: refreshed {len(entries)} entries')


if __name__=='__main__':
    try:
        refresh('--preview' in sys.argv)
    except (ValueError,KeyError,TypeError):
        print('SMU faculty source failed validation. The previous snapshot remains available.',file=sys.stderr)
        sys.exit(1)
    except Exception:
        print('SMU faculty refresh failed during retrieval or storage.',file=sys.stderr)
        sys.exit(1)
