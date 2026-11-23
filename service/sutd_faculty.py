"""Refresh the ISTD faculty roster and its official research-area classifications."""
import json
import os
import re
import sys
from datetime import datetime, timezone
from html import unescape
from time import sleep
from urllib.parse import urlencode

try:
    from service.monitor import allowed, database_call, database_url, fetch
except ModuleNotFoundError:
    from monitor import allowed, database_call, database_url, fetch

SOURCE = 'https://www.sutd.edu.sg/istd/people/faculty/full-time/'
KEY = 'sutd-istd-faculty'
TITLE = 'Full-time - Information Systems Technology and Design (ISTD) | SUTD'
PROFILE = re.compile(r'https://www\.sutd\.edu\.sg/istd/profile/[a-z0-9][a-z0-9-]{1,100}/')
AREAS = {
    '547': ('Artificial and Augmented Intelligence', '人工智能与增强智能'),
    '1686': ('Computing Theory', '计算理论'),
    '30': ('Data Science', '数据科学'),
    '16': ('Interactive Computing', '交互计算'),
    '1711': ('Networked and Autonomous Systems', '网络化与自主系统'),
    '568': ('Secure Computing', '网络安全与安全计算'),
    '566': ('Software Design', '软件设计'),
    '1735': ('Visual Computing', '视觉计算'),
}
PAGE_SIZE = 12


def plain(markup):
    return ' '.join(unescape(re.sub(r'<[^>]+>', ' ', markup)).split())


def parse_page(body, expected_page=1, area=''):
    html = body.decode('utf-8-sig')
    title = re.search(r'<title[^>]*>(.*?)</title>', html, re.S|re.I)
    if not title or plain(title[1])!=TITLE or '</html>' not in html.lower():
        raise ValueError('unexpected or truncated SUTD faculty page')
    filters = re.findall(r'<input\b(?=[^>]*\bname="research-area")[^>]*>',html,re.I)
    selected = [match[1] for tag in filters
                if re.search(r'\bchecked(?:\s|=|/?>)',tag) and (match:=re.search(r'\bvalue="(\d+)"',tag))]
    if selected!=([area] if area else []):
        raise ValueError('SUTD faculty filter did not apply')
    filter_markup=' '.join(filters)
    readable=plain(html)
    if any(not re.search(r'\bvalue="'+code+r'"', filter_markup) or unescape(label) not in readable
           for code,(label,_) in AREAS.items()):
        raise ValueError('SUTD faculty research choices changed')
    count = re.findall(r'>\s*(\d+)\s+result\(s\)\s*<',html)
    if len(set(count))!=1 or not 1<=int(count[0])<=100:
        raise ValueError('SUTD faculty result count did not match')
    count = int(count[0])
    total = (count+PAGE_SIZE-1)//PAGE_SIZE
    active = re.findall(r'<span\b[^>]*\bclass="[^"]*page-numbers\s+current[^"]*"[^>]*>\s*(\d+)\s*</span>',html)
    if not 1<=expected_page<=total or (total>1 and active!=[str(expected_page)]):
        raise ValueError('SUTD faculty page number did not match')
    rows = []
    for link in re.finditer(r'<a\b[^>]*\bhref="([^"]+)"[^>]*>(.*?)</a>', html, re.S|re.I):
        heading = re.search(r'<h6\b[^>]*>(.*?)</h6>',link[2],re.S|re.I)
        if not heading or not PROFILE.fullmatch(unescape(link[1])):
            continue
        name = plain(heading[1])
        roles = [plain(x) for x in re.findall(r'<p\b[^>]*class="font-body2 text-body2 break-words mt-6"[^>]*>(.*?)</p>',link[2],re.S)]
        if not 2<=len(name)<=100 or not roles or len('；'.join(roles))>300 or '@' in name+' '.join(roles):
            raise ValueError('invalid SUTD academic role or name')
        rows.append(dict(name=name,role='；'.join(roles),direction='',profile_url=unescape(link[1]),
                         source_group='信息系统技术与设计学部全职师资'))
    if len(rows)!=min(PAGE_SIZE,count-PAGE_SIZE*(expected_page-1)):
        raise ValueError('incomplete SUTD faculty page')
    return count,rows


def load_pages(rules, area=''):
    rows = []
    page = 1
    while True:
        query = {}
        if area:
            query['research-area'] = area
        if page>1:
            query['paged'] = page
        url = SOURCE+('?' + urlencode(query) if query else '')
        if not allowed(url,rules):
            raise ValueError('official page access rules could not be confirmed')
        sleep(3)
        count,part = parse_page(fetch(url),page,area)
        if page==1:
            total=count
        if count!=total:
            raise ValueError('SUTD faculty list changed while paging')
        rows.extend(part)
        if len(rows)==total:
            break
        page+=1
    if len({row['profile_url'] for row in rows})!=total:
        raise ValueError('duplicate SUTD faculty profile')
    return rows


def refresh(preview=False):
    token = os.environ.get('SUPABASE_SECRET_KEY','').strip()
    if not preview and not token:
        raise ValueError('SUPABASE_SECRET_KEY is not configured')
    rules={}
    entries=load_pages(rules)
    if not 35<=len(entries)<=75:
        raise ValueError('unexpected SUTD ISTD base faculty count')
    by_profile={row['profile_url']:row for row in entries}
    topics={url:[] for url in by_profile}
    for code,(_,label) in AREAS.items():
        for matched in load_pages(rules,code):
            url=matched['profile_url']
            if url not in by_profile or matched['name']!=by_profile[url]['name']:
                raise ValueError('SUTD research area and roster identity did not match')
            topics[url].append(label)
    for url,person in by_profile.items():
        person['direction']='；'.join(topics[url])
    if sum(bool(person['direction']) for person in entries)<len(entries)*0.5:
        raise ValueError('incomplete SUTD research classifications')
    snapshot=dict(source_key=KEY,source_url=SOURCE,retrieved_at=datetime.now(timezone.utc).isoformat(),entries=entries)
    if preview:
        print(json.dumps(snapshot,ensure_ascii=False,indent=2))
        return
    database_call(database_url(),token,'official_supervisor_snapshots?on_conflict=source_key',
                  method='POST',data=snapshot,merge_duplicates=True)
    print(f'{KEY}: refreshed {len(entries)} entries')


if __name__=='__main__':
    try:
        refresh('--preview' in sys.argv)
    except (ValueError,KeyError,TypeError) as exc:
        print(f'SUTD faculty refresh validation failed: {exc}',file=sys.stderr)
        sys.exit(1)
    except Exception:
        print('SUTD faculty refresh failed during retrieval or storage.',file=sys.stderr)
        sys.exit(1)
