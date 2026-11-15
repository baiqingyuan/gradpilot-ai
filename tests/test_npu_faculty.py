import json, math
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import parse_qs,urlsplit
from service import npu_faculty as npu

def page(tree=1515,current=1,total=12):
 pages=math.ceil(total/10);count=min(10,total-(current-1)*10);cards=[]
 for i in range((current-1)*10,(current-1)*10+count):
  url=f'https://teacher.nwpu.edu.cn/test{tree}_{i}.html';name='教师'+chr(0x4e00+i)
  cards.append(f'<div class="leader-box"><div><a href="{url}">照片</a></div><div class="leader-content"><p class="name">{name}（教授）</p>研究方向：<br>大模型、网络安全<p><a class="more" href="{url}">个人简介</a></p></div></div>')
 next_link=f'<a class="Next" href="{npu.page_url(tree,current+1,pages)}">下页</a>' if current<pages else ''
 return f'<div class="cno-head"><h3>{npu.UNITS[tree]}</h3></div><div class="leader-person">'+''.join(cards)+f'</div><div class="page-yansoft"><table><tr><td>共{total}条 {current}/{pages}</td><td>{next_link}</td></tr></table></div>'

class NPUFacultyTests(unittest.TestCase):
 def test_fields_keep_explicit_labels_and_ignore_profile_link_text(self):
  rows,total,pages=npu.parse_page(page().encode(),1515,1);self.assertEqual((len(rows),total,pages),(10,12,2))
  self.assertEqual(rows[0]['direction'],'大模型、网络安全');self.assertEqual(rows[0]['role'],'教授');self.assertEqual(rows[0]['source_group'],npu.UNITS[1515])
  variant=page().replace('研究方向：','研究方向;',1);rows,_,_=npu.parse_page(variant.encode(),1515,1);self.assertEqual(rows[0]['direction'],'大模型、网络安全')
 def test_blank_research_and_standalone_titles_do_not_invent_fields(self):
  text=page().replace('研究方向：<br>大模型、网络安全','',1).replace('教师一（教授）','王 亮（教授）',1)
  rows,_,_=npu.parse_page(text.encode(),1515,1);self.assertEqual(rows[0]['name'],'王亮');self.assertEqual(rows[0]['direction'],'')
  text=page().replace('教师一（教授）','教师一',1).replace('研究方向：<br>大模型、网络安全','副研究员',1)
  rows,_,_=npu.parse_page(text.encode(),1515,1);self.assertEqual(rows[0]['role'],'副研究员');self.assertEqual(rows[0]['direction'],'')
 def test_rejects_wrong_units_pages_external_links_and_contact_fields(self):
  for text in (page().replace(npu.UNITS[1515],'未知单位'),page().replace('1/2','2/2'),page().replace('https://teacher.nwpu.edu.cn/test1515_0.html','https://evil.example/person'),page().replace('大模型、网络安全','邮箱 test@example.com',1),page().replace(npu.page_url(1515,2,2),'https://evil.example/next')):
   with self.assertRaises(ValueError):npu.parse_page(text.encode(),1515,1)
  self.assertEqual(npu.profile_url('http://teacher.nwpu.edu.cn/person.html',npu.page_url(1515)),npu.page_url(1515))
 def test_collects_every_page_of_all_units_and_rejects_changed_totals(self):
  def fetch(url,*args):
   if url.endswith('robots.txt'):raise HTTPError(url,404,'missing',{},None)
   q=parse_qs(urlsplit(url).query);tree=int(q['wbtreeid'][0]);current=int(q.get('a238672p',['1'])[0]);return page(tree,current).encode()
  with patch.object(npu,'fetch',side_effect=fetch),patch.object(npu.time,'sleep'):
   snapshots=npu.collect()
  self.assertEqual(len(snapshots),6);self.assertTrue(all(len(s['entries'])==12 for s in snapshots))
  def changed(url,*args):
   if url.endswith('robots.txt'):raise HTTPError(url,404,'missing',{},None)
   q=parse_qs(urlsplit(url).query);current=int(q.get('a238672p',['1'])[0]);return page(1515,current,total=12 if current==1 else 13).encode()
  with patch.object(npu,'fetch',side_effect=changed),patch.object(npu.time,'sleep'):
   with self.assertRaises(ValueError):npu.collect()
 def test_robots_restriction_prevents_directory_requests(self):
  with patch.object(npu,'fetch',return_value=b'User-agent: *\nDisallow: /') as get,patch.object(npu.time,'sleep'):
   with self.assertRaises(ValueError):npu.collect()
   self.assertEqual(get.call_count,1)
 def test_snapshots_cover_all_six_units_without_inventing_research_or_https_profiles(self):
  snapshots=[json.loads(Path(f'data/npu-{tree}-faculty.json').read_text()) for tree in npu.UNITS]
  self.assertEqual(sum(len(s['entries']) for s in snapshots),179)
  for tree,s in zip(npu.UNITS,snapshots):
   self.assertEqual(s['source_url'],npu.page_url(tree));self.assertTrue(all(e['source_group']==npu.UNITS[tree] for e in s['entries']))
   self.assertEqual(len({r['name'] for r in s['entries']}),len(s['entries']))
   self.assertTrue(all('@' not in r['direction'] and 'http' not in r['direction'] for r in s['entries']))

if __name__=='__main__':unittest.main()
