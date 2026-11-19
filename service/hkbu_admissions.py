"""Extract the selected 2027/28 HKBU taught programme table for change detection."""
import re
from datetime import datetime
from html.parser import HTMLParser

OFFER_URL = 'https://ar.hkbu.edu.hk/tpg-admissions/programmes-on-offer-2027-28-intake'
PROGRAMME_BASE = 'https://ar.hkbu.edu.hk/tpg-admissions/programmes/master-of-science-msc-in-'
PROGRAMMES = {
    'data-analytics-and-artificial-intelligence': 'daai',
    'ai-and-digital-media': 'aidm',
    'ai-for-business': 'aib',
    'data-analytics-and-business-economics': 'dabe',
    'finance-fintech-and-financial-analytics': 'fintech',
    'operational-research-and-business-statistics': 'orbs',
}
HEADERS = ('Programme', 'Study Mode', 'Duration', 'Medium of Instruction', 'Tuition Fee (HK$)',
           'Application Start Date', 'Local Application Deadline', 'Non-local Application Deadline', 'Apply Now')
MODES = {'Full-time': ['全日制'], 'Full-time / Part-time': ['全日制','非全日制']}
MONEY = r'HK\$[1-9]\d{0,2}(?:,\d{3})+'
TABLE_ID = 'programmeTable'


def clean(text):
    return ' '.join(text.split())


class OfferTable(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_table = False
        self.table_count = 0
        self.rows = []
        self.row = None
        self.cell = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'table':
            if self.in_table:
                raise ValueError('nested HKBU offer table')
            if attrs.get('id') == TABLE_ID:
                self.in_table = True
                self.table_count += 1
        if not self.in_table:
            return
        if tag == 'tr':
            if self.row is not None:
                raise ValueError('unclosed HKBU offer row')
            self.row = []
        elif tag in ('th','td') and self.row is not None:
            if self.cell is not None:
                raise ValueError('unclosed HKBU offer cell')
            self.cell = {'text': [], 'links': []}
        elif tag == 'a' and self.cell is not None and not self.row:
            self.cell['links'].append(attrs.get('href', ''))
        elif tag == 'br' and self.cell is not None:
            self.cell['text'].append(' ')

    def handle_data(self, text):
        if self.cell is not None:
            self.cell['text'].append(text)

    def handle_endtag(self, tag):
        if not self.in_table:
            return
        if tag in ('th','td') and self.cell is not None:
            self.cell['text'] = clean(''.join(self.cell['text']))
            self.row.append(self.cell)
            self.cell = None
        elif tag == 'tr' and self.row is not None:
            if self.cell is not None:
                raise ValueError('unclosed HKBU offer cell')
            self.rows.append(self.row)
            self.row = None
        elif tag == 'table':
            if self.row is not None:
                raise ValueError('unclosed HKBU offer row')
            self.in_table = False


def parse_offers(body):
    text = body.decode('utf-8-sig')
    if not re.search(r'Programmes On Offer \(2027-28 Intake\)',text,re.I):
        raise ValueError('unexpected HKBU entry year')
    parser = OfferTable()
    parser.feed(text)
    parser.close()
    if (parser.table_count != 1 or parser.in_table or not parser.rows
            or tuple(c['text'] for c in parser.rows[0]) != HEADERS):
        raise ValueError('unexpected HKBU offer table layout')
    results = {}
    for cells in parser.rows[1:]:
        if not cells:
            continue
        links = [link for link in cells[0]['links']
                 if link.startswith(PROGRAMME_BASE) and link[len(PROGRAMME_BASE):] in PROGRAMMES]
        if not links:
            continue
        if len(links) != 1 or len(cells) != len(HEADERS):
            raise ValueError('ambiguous HKBU programme row')
        url = links[0]
        key = PROGRAMMES[url[len(PROGRAMME_BASE):]]
        _,mode,duration,language,fee,opens,local,nonlocal_,_ = (c['text'] for c in cells)
        if mode not in MODES or not duration or language != 'English':
            raise ValueError('HKBU study mode or language changed')
        if not re.fullmatch(rf'{MONEY}|Local: {MONEY} Non-local: {MONEY}',fee):
            raise ValueError('HKBU fee format changed')
        opened, local_date, nonlocal_date = (datetime.strptime(day,'%d %B %Y').date()
                                              for day in (opens, local, nonlocal_))
        if opened.year != 2026 or any(d.year not in (2026,2027) or d < opened for d in (local_date,nonlocal_date)):
            raise ValueError('inconsistent HKBU application dates')
        item = {'url':url,'modes':MODES[mode],'duration':duration,'fee':fee,'opens':opened.isoformat(),
                'local_deadline':local_date.isoformat(),'nonlocal_deadline':nonlocal_date.isoformat()}
        if key in results and results[key] != item:
            raise ValueError('duplicate HKBU rows disagree')
        results[key] = item
    if results.keys() != set(PROGRAMMES.values()):
        raise ValueError('one or more HKBU programmes missing')
    return results
