"""Extract unverified candidate announcement links from an already-fetched official page.

This module does not fetch URLs or publish data. Only links on the configured source
host are retained; all candidates require a human to check the official page.
"""
import re
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit, urlunsplit

KEYWORDS = re.compile(r'推免|夏令营|研究生|硕士|博士|招生|graduate|admission|application', re.I)
MAX_CANDIDATES = 30

class AnchorParser(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True)
  self.current = None
  self.items = []
 def handle_starttag(self, tag, attrs):
  if tag.lower() == 'a' and self.current is None:
   self.current = [dict(attrs).get('href', ''), []]
 def handle_data(self, data):
  if self.current is not None: self.current[1].append(data)
 def handle_endtag(self, tag):
  if tag.lower() == 'a' and self.current is not None:
   self.items.append((self.current[0], ''.join(self.current[1])))
   self.current = None

def extract_candidates(source_key, source_name, source_url, body):
 try:
  # Several Chinese university sites still use GB18030 instead of UTF-8.
  try: text = body.decode('utf-8-sig')
  except UnicodeDecodeError: text = body.decode('gb18030', errors='replace')
  parser=AnchorParser(); parser.feed(text)
 except (ValueError, RecursionError): return []
 source=urlsplit(source_url); found=[]; seen=set()
 for href, raw_title in parser.items:
  title=re.sub(r'\s+', ' ', raw_title).strip()
  if len(title)<6 or len(title)>240 or not KEYWORDS.search(title): continue
  try:
   target=urlsplit(urljoin(source_url,href))
   if target.scheme != 'https' or target.hostname != source.hostname or target.username or target.password or target.port not in (None,443): continue
   url=urlunsplit(('https',target.netloc,target.path,target.query,''))
  except ValueError: continue
  if url==source_url or url in seen: continue
  seen.add(url)
  found.append({'source_key':source_key,'source_name':source_name,'source_url':source_url,'url':url,'title':title})
  if len(found)>=MAX_CANDIDATES: break
 return found
