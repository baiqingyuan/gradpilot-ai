"""Refresh the academic staff listed by MPU's Faculty of Applied Sciences."""
import json
import os
import re
import sys
from datetime import datetime, timezone
from html import unescape

try:
    from service.cityu_macau_faculty import retrieve
    from service.monitor import database_call, database_url
except ModuleNotFoundError:
    from cityu_macau_faculty import retrieve
    from monitor import database_call, database_url

SOURCE = 'https://fca.mpu.edu.mo/zh-hant/about/academic-staff'
STRENGTHS = 'https://fca.mpu.edu.mo/zh-hant/research/strengths'
KEY = 'mpu-fas-faculty'
CONTACT_URL = r'https://info\.mpu\.edu\.mo/mpuweb/contact_list-ac\.asp\?dept_id=fca&token=[a-f0-9]{8}'
PROFILE_URL = r'https://fca-portal\.mpu\.edu\.mo/profile/[a-zA-Z0-9][a-zA-Z0-9._-]{0,50}'
TAGS = (
    (r'大[語语]言模型|大模型|\bllms?\b', '大语言模型'),
    (r'智能[體体]|\bai agents?\b', 'AI 智能体'),
    (r'模型安全', '人工智能模型安全'),
    (r'[網网][路絡络]安全|cybersecurity', '网络安全'),
    (r'多媒[體体]安全|多媒[體体]取[證证]', '多媒体安全'),
    (r'[數数][字位]水印', '数字水印'),
    (r'密[碼码][學学]', '密码学'),
    (r'多模[態态]', '多模态'),
    (r'人工智[能慧]|\bai\b', '人工智能'),
    (r'[機机]器[學学][習习]|machine learning', '机器学习'),
    (r'深度[學学][習习]|deep learning', '深度学习'),
    (r'[強强]化[學学][習习]', '强化学习'),
    (r'自然[語语]言[處处]理|\bnlp\b', '自然语言处理'),
    (r'[機机]器翻[譯译]|[輔辅]助翻[譯译]', '机器翻译'),
    (r'[語语]音', '语音处理'),
    (r'[計计]算[機机][視视][覺觉]|computer vision', '计算机视觉'),
    (r'[圖图]像[處处]理|image processing', '图像处理'),
    (r'[醫医][學学](?:[圖图]像|影像)|[醫医][療疗]影像', '医学影像'),
    (r'模式[識识][別别]', '模式识别'),
    (r'大[數数][據据]', '大数据'),
    (r'[數数][據据][挖採采]掘', '数据挖掘'),
    (r'[數数][據据]分析', '数据分析'),
    (r'資料庫|[數数][據据][庫库]', '数据库'),
    (r'物[聯联][網网]|\biot\b', '物联网'),
    (r'[區区][塊块][鏈链]', '区块链'),
    (r'形式[語语]言|形式化|形式方法', '形式方法'),
    (r'算法|演算法|[優优]化', '算法与优化'),
    (r'量子[計计]算', '量子计算'),
    (r'通信|通訊', '通信技术'),
    (r'信[號号][處处]理', '信号处理'),
    (r'[軟软][件體体]工程', '软件工程'),
    (r'[機机]器人|robotics', '机器人'),
    (r'人[機机]交互|人[機机]互[動动]', '人机交互'),
    (r'[虛虚][擬拟][現现][實实]|擴增實境', '虚拟现实与增强现实'),
    (r'智慧城市|城市[計计]算', '城市计算'),
    (r'智能康[養养]|智慧康[養养]', '智慧康养'),
    (r'教育科技|教育技[術术]|[輔辅]助[學学][習习]', '教育技术'),
    (r'人工智能[藥药]物[發发][現现]', '人工智能药物发现'),
)


def text_content(markup):
    return ' '.join(unescape(re.sub(r'<[^>]+>', ' ', markup)).split())


def official_content(body, title, layout):
    html = body.decode('utf-8-sig')
    if f'<title>{title} | 澳門理工大學</title>' not in html:
        raise ValueError('unexpected MPU faculty page title')
    # The public pages embed their CMS data in Next.js script segments.
    for script in re.findall(r'<script[^>]*>self\.__next_f\.push\((\[.*?)\)</script>', html, re.S):
        segment = json.loads(script)
        if len(segment) != 2 or segment[0] != 1 or f'"type":"{layout}"' not in segment[1]:
            continue
        payload, _ = json.JSONDecoder().raw_decode(segment[1][segment[1].index('{"root":'):])
        content = payload.get('content', [])
        if len(content) == 1 and content[0]['type'] == layout:
            return content[0]['props']
    raise ValueError('MPU content structure did not match')


def components(value, name):
    if isinstance(value, dict):
        if value.get('type') == name:
            yield value['props']
        for child in value.values():
            yield from components(child, name)
    elif isinstance(value, list):
        for child in value:
            yield from components(child, name)


def contact_url(body):
    content = official_content(body, '學術人員', 'FCAAboutAcademicStaffLayout')
    lists = list(components(content, 'ContactList'))
    if len(lists) != 1 or not re.fullmatch(CONTACT_URL, lists[0].get('apiUrl', '')):
        raise ValueError('MPU contact source did not match')
    return lists[0]['apiUrl']


def parse_contacts(body):
    header, _, records = body.decode('utf-8-sig').partition('\n')
    # The university supplies comma-separated objects without array brackets, and
    # unrelated fields can contain invalid JSON escapes. Read only the listed fields.
    if (not re.fullmatch(r'siteapifca\d{8}:[0-9a-fA-F]{7,8}', header.strip())
            or not records.lstrip().startswith('{"cod":') or not records.rstrip().endswith('}')):
        raise ValueError('MPU contact format did not match')
    by_id = {}
    for record in re.split(r',\s*(?=\{"cod":)', records.strip()):
        fields = {}
        for key in ('cod', 'cname', 'pname', 'catname_c', 'staff_cat_c_list', 'typecname_list', 'staff_no'):
            found = re.findall(r'"'+key+r'":"((?:\\.|[^"\\])*)"', record)
            if len(found) != 1:
                raise ValueError('missing or ambiguous MPU contact field')
            fields[key] = ' '.join(found[0].replace(r'\n', ' ').split())
        if fields['cod'] == 'CAI':
            continue
        name = fields['cname'] or fields['pname']
        identity = fields['staff_no']
        role = fields['catname_c']
        if (fields['cod'] != 'FCA' or not re.fullmatch(r'\d+', identity)
                or not re.fullmatch(r"[\w .,'’-]{2,100}", name)
                or not re.fullmatch(r'(?:客座)?(?:(?:副|助理)?教授|講師)', role)):
            raise ValueError('unexpected MPU name, department or role')
        if identity not in by_id:
            by_id[identity] = {'name': name, 'roles': [], 'direction': '', 'profile_url': SOURCE,
                               'source_group': '应用科学学院官网学术人员'}
        row = by_id[identity]
        if row['name'] != name:
            raise ValueError('inconsistent MPU contact identity')
        assignment = fields['typecname_list']
        listed_role = fields['staff_cat_c_list']
        for label in (role, f'{assignment} · {listed_role}' if assignment else listed_role):
            if not re.fullmatch(r'[\w ,()/／、·-]{2,145}', label):
                raise ValueError('invalid MPU academic role')
            if label not in row['roles']:
                row['roles'].append(label)
    if not 50 <= len(by_id) <= 100 or len({row['name'] for row in by_id.values()}) != len(by_id):
        raise ValueError('incomplete or ambiguous MPU faculty roster')
    entries = list(by_id.values())
    for row in entries:
        row['role'] = '；'.join(row.pop('roles'))
        if len(row['role']) > 300:
            raise ValueError('too many MPU academic roles')
    return entries


def add_research(entries, body):
    content = official_content(body, '研究領域', 'FCAResearchStrengthsLayout')
    by_name = {item['name']: item for item in entries}
    directions = {}
    tables = 0
    for editor in components(content, 'RichEditor'):
        markup = editor.get('content')
        if not isinstance(markup, str) or '<table' not in markup or '研究方向' not in markup:
            continue
        tables += 1
        for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', markup, re.I | re.S):
            cells = re.findall(r'<td\b[^>]*>(.*?)</td>', row, re.I | re.S)
            if not cells:
                continue
            if len(cells) != 3:
                raise ValueError('unexpected MPU research table columns')
            name = text_content(cells[0])
            if name not in by_name:
                continue
            person = by_name[name]
            profile = re.search(r'href="('+PROFILE_URL+r')"', cells[0])
            if profile:
                if person['profile_url'] not in (SOURCE, profile[1]):
                    raise ValueError('conflicting MPU profile links')
                person['profile_url'] = profile[1]
            subject = text_content(cells[2])
            tags = directions.setdefault(name, set())
            tags.update(label for pattern, label in TAGS if re.search(pattern, subject, re.I))
    for person in entries:
        tags = directions.get(person['name'], set())
        person['direction'] = '；'.join(label for _, label in TAGS if label in tags)
        if tags and person['profile_url'] == SOURCE:
            person['profile_url'] = STRENGTHS
    if tables < 8 or sum(bool(row['direction']) for row in entries) < 26:
        raise ValueError('incomplete MPU published research coverage')


def refresh(preview=False):
    token = os.environ.get('SUPABASE_SECRET_KEY', '').strip()
    if not preview and not token:
        raise ValueError('SUPABASE_SECRET_KEY is not configured')
    rules = {}
    entries = parse_contacts(retrieve(contact_url(retrieve(SOURCE, rules)), rules))
    add_research(entries, retrieve(STRENGTHS, rules))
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
    except (ValueError, KeyError, TypeError):
        # Do not print raw directory content or its public API's query parameters.
        print('MPU faculty refresh failed validation. The previous snapshot remains available.', file=sys.stderr)
        sys.exit(1)
    except Exception:
        print('MPU faculty refresh failed during retrieval or storage.', file=sys.stderr)
        sys.exit(1)
