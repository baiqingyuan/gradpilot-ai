"""Refresh City University of Macau's Faculty of Data Science academic directory."""
import json
import os
import re
import sys
import time
from datetime import datetime, timezone
from html import unescape

try:
    from service.monitor import allowed, database_call, database_url, fetch
except ModuleNotFoundError:
    from monitor import allowed, database_call, database_url, fetch

SOURCE = 'https://fds.cityu.edu.mo/members'
KEY = 'cityum-fds-faculty'
FACULTY_NAME = '澳門城市大學 數據科學學院'
DIRECTORY_TITLE = f'師資隊伍 - {FACULTY_NAME}'
# Profile identifiers are specific to the Chinese directory. The English IDs can refer to different people.
RESEARCH_PROFILES = ('336', '143', '147', '188', '144', '227', '339', '293', '338',
                     '175', '340', '238', '531', '540', '292')
RESEARCH_TAGS = (
    (r'多模[態态]大模型', '多模态大模型'),
    (r'基[礎础]模型', '基础模型'),
    (r'空[間间]智能|\bslam\b', '空间智能'),
    (r'智能[體体]', '智能体'),
    (r'具身', '具身智能'),
    (r'[機机]器人', '机器人'),
    (r'genai|aigc|生成式人工智能', '生成式人工智能'),
    (r'人工智能安全|安全人工智能|aigc[內内]容安全', '人工智能安全'),
    (r'[隱隐]私[計计]算', '隐私计算'),
    (r'[隱隐]私保[護护]', '隐私保护'),
    (r'差分[隱隐]私|differential privacy', '差分隐私'),
    (r'[網网][絡络]空[間间]安全|跨境[數数][據据]安全', '数据与网络安全'),
    (r'[區区][塊块][鏈链]', '区块链'),
    (r'密[碼码][學学]', '应用密码学'),
    (r'[計计]算[機机][視视][覺觉]', '计算机视觉'),
    (r'[圖图]像[處处]理', '图像处理'),
    (r'模式[識识][別别]', '模式识别'),
    (r'[機机]器[學学][習习]', '机器学习'),
    (r'深度[學学][習习]', '深度学习'),
    (r'檢索|检索', '信息检索'),
    (r'大[數数][據据]的分析|大[數数][據据]分析', '大数据分析'),
    (r'可[視视]化', '数据可视化'),
    (r'聚[類类]分析', '聚类分析'),
    (r'[預预][測测]分析', '预测分析'),
    (r'game theory|博弈[論论]', '博弈论'),
    (r'遙感|遥感', '遥感数据处理'),
    (r'智慧[醫医][療疗]|[醫医][療疗]人工智能|[醫医][學学]影像|生物[醫医][藥药]人工智能', '医疗人工智能'),
    (r'[類类][腦脑]智能', '类脑智能'),
    (r'情感智能', '情感计算'),
    (r'社[會会][計计]算', '社会计算'),
    (r'[複复][雜杂][網网][絡络]', '复杂网络'),
)


def plain(html):
    return ' '.join(unescape(re.sub(r'<[^>]+>', ' ', html)).replace('\u200b', '').split())


def title(text):
    found = re.search(r'<title[^>]*>([^<]+)</title>', text, re.I)
    return plain(found[1]) if found else ''


def parse_page(body, expected_page):
    text = body.decode('utf-8-sig')
    if title(text) != DIRECTORY_TITLE:
        raise ValueError('unexpected Macau CityU directory title')
    nav = re.findall(r'<div\s+class="pagination text-center">\s*<ul>(.*?)</ul>', text, re.S)
    if len(nav) != 1:
        raise ValueError('unrecognised Macau CityU faculty pagination')
    active = re.findall(r'<li\s+class="active hidden-phone">\s*<a[^>]*>\s*(\d+)\s*</a>', nav[0])
    numbers = [int(n) for n in re.findall(r'<a[^>]*>\s*(\d+)\s*</a>', nav[0])]
    if (active != [str(expected_page)] or not 6 <= len(numbers) <= 10
            or numbers != list(range(1, len(numbers)+1))
            or ('class="next"' in nav[0]) != (expected_page < len(numbers))):
        raise ValueError('invalid Macau CityU page number or next link')
    anchors = re.findall(r'<div\s+class="title text-center">\s*<a\s+href="([^"]+)">([^<]+)</a>\s*</div>', text)
    if (expected_page < len(numbers) and len(anchors) != 10) or not 1 <= len(anchors) <= 10:
        raise ValueError('incomplete Macau CityU faculty page')
    rows = []
    for url, label in anchors:
        match = re.fullmatch(r'(.+?)\s*((?:助理|副)?教授(?:\s*\(研究\))?|講師)(?:\s+(.+))?', plain(label))
        if not re.fullmatch(re.escape(SOURCE)+r'/[1-9][0-9]{0,5}', url) or not match:
            raise ValueError('invalid Macau CityU faculty card')
        name, role, assignment = match.groups()
        if not re.fullmatch(r"[\w .’'-]{2,80}", name) or (assignment and not re.fullmatch(r'[\w /、]{2,40}', assignment)):
            raise ValueError('invalid Macau CityU faculty name or title')
        rows.append({'name': name, 'role': role + (' · '+assignment if assignment else ''),
                     'direction': '', 'profile_url': url, 'source_group': '数据科学学院师资队伍'})
    return len(numbers), rows


def parse_research(body, name):
    text = body.decode('utf-8-sig')
    if not title(text).startswith(name) or not title(text).endswith(' - '+FACULTY_NAME):
        raise ValueError('Macau CityU profile identity did not match')
    heading = list(re.finditer(r'<p[^>]*>\s*<strong[^>]*>\s*研究方向[:：]?\s*</strong>\s*</p>',text))
    if len(heading) != 1:
        raise ValueError(f'Macau CityU research section unavailable for {name}')
    # A blank paragraph ends the section; later headings and publication text are outside it.
    block = re.compile(r'\s*<(p|ul|ol)\b[^>]*>(.*?)</\1>',re.S)
    position = heading[0].end()
    lines = []
    for _ in range(8):
        match = block.match(text,position)
        if not match:
            break
        content = plain(match[2])
        if not content or re.search(r'<(?:strong|b)\b',match[2],re.I):
            break
        if '@' not in content and not re.search(r'<a\s',match[2],re.I):
            lines.append(content)
        position = match.end()
    subject = ' '.join(lines)
    tags = [label for pattern, label in RESEARCH_TAGS if re.search(pattern, subject, re.I)]
    if not tags:
        raise ValueError(f'Macau CityU research tags unavailable for {name}')
    return '；'.join(tags[:8])


def retrieve(url, rules_cache):
    if not allowed(url, rules_cache):
        raise ValueError('official page access rules could not be confirmed')
    time.sleep(4)
    return fetch(url)


def refresh(preview=False):
    token = os.environ.get('SUPABASE_SECRET_KEY', '').strip()
    if not preview and not token:
        raise ValueError('SUPABASE_SECRET_KEY is not configured')
    cache = {}
    total, entries = parse_page(retrieve(SOURCE, cache), 1)
    for page in range(2, total+1):
        page_total, rows = parse_page(retrieve(f'{SOURCE}?p={page}', cache), page)
        if page_total != total:
            raise ValueError('Macau CityU faculty pagination changed during refresh')
        entries.extend(rows)
    if (not 55 <= len(entries) <= 100 or len({r['name'] for r in entries}) != len(entries)
            or len({r['profile_url'] for r in entries}) != len(entries)):
        raise ValueError('incomplete or duplicate Macau CityU directory entries')
    profiles = {row['profile_url']:row for row in entries}
    qualified = [profiles[f'{SOURCE}/{i}'] for i in RESEARCH_PROFILES if f'{SOURCE}/{i}' in profiles]
    if len(qualified) < len(RESEARCH_PROFILES)-2:
        raise ValueError('Macau CityU profile coverage changed')
    for row in qualified:
        row['direction'] = parse_research(retrieve(row['profile_url'],cache),row['name'])
    snapshot = {'source_key': KEY, 'source_url': SOURCE,
                'retrieved_at': datetime.now(timezone.utc).isoformat(), 'entries': entries}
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
        print(f'Macau CityU faculty refresh failed: {exc}',file=sys.stderr)
        sys.exit(1)
