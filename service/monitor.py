"""Scheduled, allowlisted source change detector. It never publishes content.

Set SUPABASE_URL and SUPABASE_SECRET_KEY in a trusted job, not the browser.
A changed hash is only an investigation signal, not a verified admission change.
"""
import hashlib
import json
import os
import re
import sys
import time
from datetime import datetime,timezone
from html import unescape
from html.parser import HTMLParser
from urllib import error, parse, request, robotparser
try:
 from service.discovery import extract_candidates
 from service.hkbu_admissions import OFFER_URL as HKBU_OFFER_URL, parse_offers
except ModuleNotFoundError:
 from discovery import extract_candidates
 from hkbu_admissions import OFFER_URL as HKBU_OFFER_URL, parse_offers

USER_AGENT = 'GradPilotMonitor/1.0 (+https://github.com/baiqingyuan/gradpilot-ai)'
# Fixed official HTTPS URLs; no database-provided URLs or redirects are followed.
SOURCES = (
 ('scu-jwc', '四川大学教务处通知', 'https://jwc.scu.edu.cn/tzgg.htm'),
 ('thu-recommendation', '清华研究生推免栏目', 'https://yz.tsinghua.edu.cn/zsxx/sszs/tjms.htm'),
 ('sjtu-recommend-2027', '上海交大2027校本部硕士推免目录', 'https://yzb.sjtu.edu.cn/post/3773'),
 ('nju-masters-catalog', '南京大学硕士招生目录栏目', 'https://yzb.nju.edu.cn/47862/list.htm'),
 ('nju-masters-2027-pdf', '南京大学2027硕士招生目录文件', 'https://yzb.nju.edu.cn/_upload/article/files/ca/9c/e07f9a8d44fdbde04eee166daf24/3459d4b1-0014-49b8-8ef6-f0ceef74b9d1.pdf'),
 ('hit-masters-2027-page', '哈工大2027统考硕士目录页面', 'https://yzb.hit.edu.cn/2026/0924/c22272a401989/page.htm'),
 ('hit-masters-2027-pdf', '哈工大2027统考硕士目录文件', 'https://yzb.hit.edu.cn/_upload/article/files/12/cb/333643d84636a30ab6b586266704/501748af-b6cb-4851-8931-49196a409f82.pdf'),
 ('pku-cs-graduate', '北京大学计算机学院研究生招生', 'https://cs.pku.edu.cn/zsxx/yjszs.htm'),
 ('ucl-ml-2027', 'UCL 2027 Machine Learning MSc', 'https://www.ucl.ac.uk/study/prospective-students/graduate/courses/machine-learning-msc'),
 ('ucl-cs-2027', 'UCL 2027 Computer Science MSc', 'https://www.ucl.ac.uk/study/prospective-students/graduate/courses/computer-science-msc'),
 ('utoronto-mscac-2027', 'Toronto MScAC 2027 applications', 'https://mscac.utoronto.ca/apply/'),
 ('nus-mcomp-fees', 'NUS MComp General Track 费用', 'https://www.comp.nus.edu.sg/programmes/pg/mcomp-gen/fees/'),
 ('nus-mcomp-application', 'NUS MComp General Track 申请', 'https://www.comp.nus.edu.sg/programmes/pg/mcomp-gen/application/'),
 ('cmu-mscs-admissions', 'CMU 计算机科学硕士招生', 'https://csd.cs.cmu.edu/academics/masters/admissions'),
 ('stanford-cs-deadlines', '斯坦福计算机研究生申请日期', 'https://www.cs.stanford.edu/admissions-graduate-application-deadlines'),
 ('sydney-mcs', '悉尼大学计算机科学硕士项目', 'https://www.sydney.edu.au/courses/courses/pc/master-of-computer-science.html'),
 ('seu-graduate-notices', '东南大学硕士招生栏目', 'https://yzb.seu.edu.cn/6676/list.htm'),
 ('uestc-graduate-notices', '电子科技大学研招重要通知栏目', 'https://yz.uestc.edu.cn/index/zytz.htm'),
)
# BNU index is checked daily; fixed department pages are spread across seven UTC days.
BNU_CODES = tuple("001 002 003 004 005 006 009 010 011 012 015 019 022 023 026 029 030 034 035 036 037 038 039 040 042 043 045 046 047 048 050 051 052".split())
BNU_INDEX = ('bnu-2027-index','北京师范大学2027硕士招生院系列表','https://yz.bnu.edu.cn/content/zyml/2027/ssyx.html')
RECOMMEND_SOURCES = (
 ('sdu-recommend-2027','山东大学计算机学院2027推免预报名','https://www.cs.sdu.edu.cn/info/1068/6891.htm'),
 ('ustb-recommend-2027','北京科技大学计算机学院2027推免预报名','https://scce.ustb.edu.cn/info/1111/3831.htm'),
 ('gzhu-recommend-2027','广州大学计算机学院2027推免细则','https://jsj.gzhu.edu.cn/info/1252/6643.htm'),
 ('ncepu-recommend-2027','华北电力大学控制与计算机学院2027推免办法','https://cce.ncepu.edu.cn/yjspy/zsxx1/c56b69f16b674eae8dd18c86ffbef384.htm'),
 ('swu-recommend-2027','西南大学计算机学院2027推免细则','https://cis.swu.edu.cn/info/1145/5999.htm'),
)
HKU_ADMISSION_SOURCES = (
 ('hku-msc-cs-fall2027', '香港大学计算机科学理学硕士申请', 'https://master.cds.hku.hk/msccs/about/msc-in-computer-science-application-procedure-2027-28/'),
 ('hku-msc-ai-fall2027', '香港大学人工智能理学硕士申请', 'https://www.mscai.hku.hk/admissions/'),
 ('hku-msc-ai-fall2027-fees', '香港大学人工智能理学硕士学费', 'https://www.mscai.hku.hk/programme/'),
 ('hku-mdasc-fall2027', '香港大学数据科学硕士申请', 'https://mdasc.cds.hku.hk/admissions-2027-28/'),
 ('hku-mdasc-fall2027-fees', '香港大学数据科学硕士学费', 'https://mdasc.cds.hku.hk/programme-2027-28/'),
 ('hku-msc-ecom-icomp-fall2027', '香港大学电子商贸与互联网计算理学硕士申请', 'https://www.ecom-icom.hku.hk/Admission/application'),
 ('hku-msc-ftda-fall2027', '香港大学金融科技与数据分析理学硕士申请', 'https://mscftda.cds.hku.hk/Admission/Application'),
 ('hku-msc-ftda-fall2027-fees', '香港大学金融科技与数据分析理学硕士学费', 'https://mscftda.cds.hku.hk/'),
)
def hku_sources(day):
 return (HKU_ADMISSION_SOURCES[day.toordinal()%len(HKU_ADMISSION_SOURCES)],)
CUHK_ADMISSION_SOURCES = (
 ('cuhk-cs-admissions', '香港中文大学 计算机科学理学硕士（MSc Computer Science） 申请', 'https://msc.cse.cuhk.edu.hk/?page_id=90&lang=en'),
 ('cuhk-cs-fees', '香港中文大学 计算机科学理学硕士（MSc Computer Science） 学费', 'https://msc.cse.cuhk.edu.hk/?page_id=124&lang=en'),
 ('cuhk-cs-requirements', '香港中文大学 计算机科学理学硕士（MSc Computer Science） 申请要求', 'https://www.gs.cuhk.edu.hk/programmes/engineering/msc-computer-science'),
 ('cuhk-ai-admissions', '香港中文大学 人工智能理学硕士（MSc AI） 申请', 'https://mscai.erg.cuhk.edu.hk/node/133'),
 ('cuhk-ai-fees', '香港中文大学 人工智能理学硕士（MSc AI） 学费', 'https://www.gs.cuhk.edu.hk/programmes/engineering/msc-artificial-intelligence'),
 ('cuhk-gs-deadlines', '香港中文大学 科学人工智能理学硕士（MSc AI for Science） 申请', 'https://www.gs.cuhk.edu.hk/admissions/application-deadline'),
 ('cuhk-ai-science-fees', '香港中文大学 科学人工智能理学硕士（MSc AI for Science） 学费', 'https://www.sci.cuhk.edu.hk/academic/postgraduate-studies/programme-offered/aisci/'),
 ('cuhk-ai-science-requirements', '香港中文大学 科学人工智能理学硕士（MSc AI for Science） 申请要求', 'https://www.gs.cuhk.edu.hk/programmes/science/msc-artificial-intelligence-science'),
 ('cuhk-ie-admissions', '香港中文大学 信息工程理学硕士（MSc Information Engineering） 申请', 'https://msc.ie.cuhk.edu.hk/admission/'),
 ('cuhk-asds-admissions', '香港中文大学 统计与数据科学高级研究理学硕士（MSc ASDS） 申请', 'https://asds.cuhk.edu.hk/programme-details/'),
 ('cuhk-cse-research-admissions', '香港中文大学 计算机科学与工程研究型硕士（MPhil） 申请', 'https://www.gs.cuhk.edu.hk/programmes/engineering/mphil-phd-computer-science-and-engineering'),
 ('cuhk-research-fees', '香港中文大学 计算机科学与工程研究型硕士（MPhil） 学费', 'https://www.gs.cuhk.edu.hk/admissions/scholarships-fees/fees'),
 ('cuhk-cse-interview-rounds', '香港中文大学 计算机科学与工程研究型硕士（MPhil） 申请要求', 'https://www.cse.cuhk.edu.hk/admission/mphil-phd/regular-admission/'),
)
def cuhk_sources(day):
 return (CUHK_ADMISSION_SOURCES[day.toordinal()%len(CUHK_ADMISSION_SOURCES)],)
CITYU_ADMISSION_SOURCES = (
 ('cityu-cs-admission', '香港城市大学 Master of Science in Computer Science', 'https://www.cs.cityu.edu.hk/academic-programmes/msc-computer-science/admissions'),
 ('cityu-ai-admission', '香港城市大学 Master of Science in Artificial Intelligence', 'https://www.cs.cityu.edu.hk/en/academic-programmes/msc-artificial-intelligence/admissions'),
 ('cityu-cyber-admission', '香港城市大学 Master of Science in Cybersecurity', 'https://www.cs.cityu.edu.hk/en/academic-programmes/msc-cybersecurity/admissions'),
 ('cityu-ds-admission', '香港城市大学 Master of Science in Data Science', 'https://www.ds.cityu.edu.hk/en/programmes/postgraduate-programmes/msds'),
 ('cityu-aisci-admission', '香港城市大学 Master of Science in Artificial Intelligence for Sciences', 'https://www.ds.cityu.edu.hk/en/programmes/postgraduate-programmes/msaifs'),
 ('cityu-cie-admission', "香港城市大学 Master's Programme", 'https://www.ee.cityu.edu.hk/prospective_students/graduate_admission/mscie_admission'),
 ('cityu-cs-rpg', '香港城市大学 Master of Philosophy / Doctor of Philosophy in Computer Science', 'https://www.cs.cityu.edu.hk/en/academic-programmes/master-philosophy-doctor-philosophy/admissions'),
 ('cityu-ds-rpg', '香港城市大学 PhD Programme in Data Science', 'https://www.ds.cityu.edu.hk/programmes/postgraduate-programmes/phd-programme-data-science'),
)
CITYU_TITLES = {
 'cityu-cs-admission': 'Master of Science in Computer Science | Department of Computer Science',
 'cityu-ai-admission': 'Master of Science in Artificial Intelligence | Department of Computer Science',
 'cityu-cyber-admission': 'Master of Science in Cybersecurity | Department of Computer Science',
 'cityu-ds-admission': 'Master of Science in Data Science (MSDS) | Department of Data Science',
 'cityu-aisci-admission': 'Master of Science in Artificial Intelligence for Sciences (MSAIFS) | Department of Data Science',
 'cityu-cie-admission': "Master's Programme",
 'cityu-cs-rpg': 'Master of Philosophy / Doctor of Philosophy in Computer Science | Department of Computer Science',
 'cityu-ds-rpg': 'PhD Programme in Data Science | Department of Data Science',
}
def cityu_sources(day):
 return (CITYU_ADMISSION_SOURCES[day.toordinal()%len(CITYU_ADMISSION_SOURCES)],)

POLYU_ADMISSION_SOURCES = (
 ('polyu-tpg-catalogue', '港理工授课型项目目录', 'https://www.polyu.edu.hk/study/pg/taught-postgraduate/find-your-programmes-tpg'),
 ('polyu-tpg-fees', '港理工授课型学费', 'https://www.polyu.edu.hk/study/pg/taught-postgraduate/tuition-fees-tpg'),
 ('polyu-rpg-calendar', '港理工研究型申请截止表', 'https://www.polyu.edu.hk/gs/prospective-students/how-to-apply/application-deadline/'),
 ('polyu-rpg-fees', '港理工研究型学费及注册费', 'https://www.polyu.edu.hk/study/pg/research-postgraduate/tuition-fee-and-registration-fee-rpg'),
)
POLYU_TITLES = {
 'polyu-tpg-catalogue': 'Find Your Programmes (TPG) | The Hong Kong Polytechnic University (PolyU)',
 'polyu-tpg-fees': 'Tuition Fees (TPG) | The Hong Kong Polytechnic University (PolyU)',
 'polyu-rpg-calendar': 'Application Deadline | Graduate School',
 'polyu-rpg-fees': 'Tuition Fee and Registration Fee (RPG) | The Hong Kong Polytechnic University (PolyU)',
}
def polyu_sources(day):
 return (POLYU_ADMISSION_SOURCES[day.toordinal()%len(POLYU_ADMISSION_SOURCES)],)

HKBU_ADMISSION_SOURCES = (
 ('hkbu-tpg-offers', '港浸会六个授课型计算机相关项目', HKBU_OFFER_URL),
 ('hkbu-rpg-comp', '港浸会计算机科学研究型项目', 'https://gs.hkbu.edu.hk/programmes/doctor-of-philosophy-master-of-philosophy-department-of-computer-science'),
 ('hkbu-rpg-fees', '港浸会研究型学费', 'https://gs.hkbu.edu.hk/sc/fees-scholarships-and-financial-aid'),
)
HKBU_TITLES = {
 'hkbu-rpg-comp': 'MPhil / PhD in Computer Science | HKBU Graduate School',
 'hkbu-rpg-fees': 'RPg Programmes  Fees, Scholarships & Financial Aid| HKBU Graduate School',
}

def hkbu_sources(day):
 return (HKBU_ADMISSION_SOURCES[day.toordinal()%len(HKBU_ADMISSION_SOURCES)],)

LINGNAN_ADMISSION_SOURCES = (
 ('lingnan-offer', '岭南研究生院项目总表', 'https://www.ln.edu.hk/sgs/programmes-on-offer'),
 ('lingnan-rpg', '岭南研究型申请时间', 'https://www.ln.edu.hk/rpg/admission/application-for-admission'),
 ('lingnan-rpgfee', '岭南研究型学费', 'https://www.ln.edu.hk/rpg/admission/fees'),
 ('lingnan-aais-admission', '岭南智能体系统硕士轮次', 'https://www.ln.edu.hk/sds/dai/mscaais/admission-and-application/application-procedure'),
 ('lingnan-aais-fees', '岭南智能体系统硕士学费', 'https://www.ln.edu.hk/sds/dai/mscaais/admission-and-application/tuition-fee-scholarships-and-financial-assistance'),
 ('lingnan-idai-admission', '岭南创新设计与人工智能硕士轮次', 'https://www.ln.edu.hk/sds/dids/idai/admission-and-application/application-procedure'),
 ('lingnan-idai-fees', '岭南创新设计与人工智能硕士学费', 'https://www.ln.edu.hk/sds/dids/idai/admission-and-application/tuition-fee-scholarships-and-financial-assistance'),
 ('lingnan-scta-admission', '岭南智慧城市硕士轮次', 'https://www.ln.edu.hk/sds/dids/scta/application-admission/application-procedures'),
)
LINGNAN_TITLES = {
 'lingnan-offer': 'Programmes on Offer | School of Graduate Studies',
 'lingnan-rpg': 'Application for Admission | Research Postgraduate Programmes',
 'lingnan-rpgfee': 'Fees | Research Postgraduate Programmes',
 'lingnan-aais-admission': 'Application Procedure | Master of Science in Agentic AI Systems (MSCAAIS)',
 'lingnan-aais-fees': 'Tuition Fee, Scholarships and Financial Assistance | Master of Science in Agentic AI Systems (MSCAAIS)',
 'lingnan-idai-admission': 'Application Procedure & Guide | Data & AI | Lingnan University',
 'lingnan-idai-fees': 'Tuition Fees, Scholarships & Financial Aid | Data Science | Lingnan University',
 'lingnan-scta-admission': 'Application Procedures | MSc SCTA | Lingnan University',
}
EDUHK_ADMISSION_SOURCES = (
 ('eduhk-rpg', '香港教育大学研究型招生与学费', 'https://gs.eduhk.hk/prospective/rpg/'),
 ('eduhk-aiep', '香港教育大学高级管理人员人工智能项目', 'https://aapsef.eduhk.hk/study/prospective-students/academic-programmes/master-of-science-in-artificial-intelligence-for-executive-professionals-msc-aiep'),
 ('eduhk-cyber', '香港教育大学网络安全项目（待批准）', 'https://aapsef.eduhk.hk/study/prospective-students/academic-programmes/MScCS'),
 ('eduhk-cllt', '香港教育大学计算语言学项目（待批准）', 'https://aapsef.eduhk.hk/study/prospective-students/academic-programmes/MScCLLT'),
 ('eduhk-aiiv', '香港教育大学人工智能创新与创业项目（待批准）', 'https://aapsef.eduhk.hk/study/prospective-students/academic-programmes/MScAIIV'),
)
AAPSEF_TITLE_SUFFIX = ' | Academy for Applied Policy Studies and Education Futures'
EDUHK_TITLES = {
 'eduhk-rpg': 'Doctor of Philosophy (PhD) & Master of Philosophy (MPhil) – Graduate School, The Education University of Hong Kong',
 'eduhk-aiep': 'Master of Science in Artificial Intelligence for Executive Professionals [MSc(AIEP)]' + AAPSEF_TITLE_SUFFIX,
 'eduhk-cyber': 'Master of Science in Cyber Security [MSc(CS)]',
 'eduhk-cllt': 'Master of Science in Computational Linguistics and Language Technology [MSc(CLLT)]',
 'eduhk-aiiv': 'Master of Science in Artificial Intelligence Innovation and Venture [MSc(AIIV)]',
}
UM_GRS = 'https://grs.um.edu.mo/index.php/'
UM_ADMISSION_SOURCES = (
 ('um-master', '澳门大学硕士申请与目录', UM_GRS+'prospective-students/master-postgraduate-certificate-diploma-programmes/'),
 ('um-mainland-master', '澳门大学内地硕士申请章程入口', UM_GRS+'prospective-students/master-postgraduate-certificate-diploma-programmes/mainland-china-students/'),
 ('um-doctoral', '澳门大学博士申请与目录', UM_GRS+'prospective-students/doctoral-degrees-programmes/'),
 ('um-fees', '澳门大学研究生学费发布页', UM_GRS+'current-students/tuition-fee/'),
 ('um-fic-admission', '澳门大学信息学院研究生招生', 'https://fic.um.edu.mo/programmes/pg_admission/'),
 ('um-rda', '澳门大学内地推免', UM_GRS+'prospective-students/recommended-direct-admission/'),
)
UM_TITLES = {
 'um-master': "Master's Degree & Postgraduate Certificate/Diploma Programmes - UM GRS",
 'um-mainland-master': 'Chinese Mainland Students - UM GRS',
 'um-doctoral': 'PhD and Other Doctoral Degree Programmes - UM GRS',
 'um-fees': 'Tuition Fee - UM GRS',
 'um-fic-admission': 'Admission Details for Master’s and Ph.D. Degree Programmes – Faculty of Information Science and Computing | University of Macau',
 'um-rda': 'Recommended Direct Admission - UM GRS',
}
UM_LARGER_PAGES = frozenset(key for key, _, url in UM_ADMISSION_SOURCES if url.startswith(UM_GRS))
MUST_SGS = 'https://sgs.must.edu.mo'
MUST_FINANCE = 'https://www.must.edu.mo'
MUST_FEE_FILES = {
 'must-masters-macao-fees': 'MasterFT_Macao_residents_cn.pdf',
 'must-masters-non-macao-fees': 'MasterFT_Non_Macao_residents_cn.pdf',
 'must-doctoral-macao-fees': 'DoctorFT_Macao_residents_cn.pdf',
 'must-doctoral-non-macao-fees': 'DoctorFT_Non_Macao_residents_cn.pdf',
}
MUST_ADMISSION_SOURCES = (
 ('must-dates', '澳门科技大学招生重要日程', MUST_SGS+'/page/id-3170.html'),
 ('must-round2', '澳门科技大学 2027/28 秋季第二轮', MUST_SGS+'/news.pg/article/view/id-43448.html?locale=zh_CN'),
 ('must-masters', '澳门科技大学硕士课程目录', MUST_SGS+'/faculty/masters.html?locale=zh_CN'),
 ('must-doctoral', '澳门科技大学博士课程目录', MUST_SGS+'/faculty/doctoral.html?locale=zh_CN'),
 ('must-admission-ways', '澳门科技大学普通及推免入学方式', MUST_SGS+'/page/admission.ways.html?locale=zh_CN'),
 ('must-fees-index', '澳门科技大学研究生学费入口', MUST_FINANCE+'/file/id-13699.html?locale=zh_CN'),
 *[(key, '澳门科技大学研究生学费 · '+filename, MUST_FINANCE+'/images/pdf/'+filename)
   for key, filename in MUST_FEE_FILES.items()],
)
MUST_TITLES = {
 'must-dates': '研究生院 - 未來學生 - 報名及考試 - 重要日程',
 'must-round2': '研究生院 - 更多 - 最新消息 - 拟入读生',
 'must-masters': '研究生院 - 未来学生 - 简章及课程 - 硕士课程',
 'must-doctoral': '研究生院 - 未来学生 - 简章及课程 - 博士课程',
 'must-admission-ways': '研究生院 - 未来学生 - 报名及考试 - 入学方式',
 'must-fees-index': '澳门科技大学 - 入读科大 - 学费及其它缴费 - 研究生学费收费',
}
CITYUM_PROSPECTUSES = {
 'cityum-mainland-pdf': 'https://ado.cityu.edu.mo/uploads/userfiles/2027%E5%B9%B4%E5%86%85%E5%9C%B0%E7%A0%94%E7%A9%B6%E7%94%9F%E6%8B%9B%E7%94%9F%E7%AE%80%E7%AB%A0202611%E7%89%88.pdf',
 'cityum-local-pdf': 'https://ado.cityu.edu.mo/uploads/userfiles/2027%E5%AD%B8%E5%B9%B4%E6%9C%AC%E5%9C%B0%E6%8B%9B%E7%94%9F%E7%B0%A1%E7%AB%A0202611%E7%89%88.pdf',
}
CITYUM_ADMISSION_SOURCES = (
 ('cityum-mainland', '澳门城市大学内地硕博招生入口', 'https://ado.cityu.edu.mo/list-26/257'),
 ('cityum-local', '澳门城市大学本地及国际生简章入口', 'https://ado.cityu.edu.mo/list-23/14'),
 ('cityum-materials', '澳门城市大学研究生报名资料', 'https://ado.cityu.edu.mo/page-73'),
 ('cityum-mainland-pdf', '澳门城市大学 2027/28 内地招生简章', CITYUM_PROSPECTUSES['cityum-mainland-pdf']),
 ('cityum-local-pdf', '澳门城市大学 2027/28 本地及国际生简章', CITYUM_PROSPECTUSES['cityum-local-pdf']),
)
CITYUM_TITLES = {
 'cityum-mainland': '2027/2028學年全日制碩/博士研究生招生簡章 - 澳門城市大學 招生事務處',
 'cityum-local': '2027/2028學年本地和國際生招生簡章 - 澳門城市大學 招生事務處',
 'cityum-materials': '研究生報名資訊及報讀材料 - 澳門城市大學 招生事務處',
}
MPU_ADMISSIONS = (
 ('mpu-mainland', '澳门理工大学内地研究生报名日期和材料', 'admission_mainland/zh/pg_admissionroutes.html', '重要日期', '其他所需文件'),
 ('mpu-degrees', '澳门理工大学内地研究生课程目录', 'admission_mainland/zh/postgraduate_mainland.html', '学位课程', '报考条件'),
 ('mpu-mainland-fees', '澳门理工大学内地学费', 'admission_mainland/zh/fees_scholarships_grants.html', '费用与奖学金', '课程全额学费'),
 ('mpu-local', '澳门理工大学澳门本地研究生报名日期和材料', 'admission_local/zh/pg_routes.html', '重要日期', '其他所需文件'),
 ('mpu-local-fees', '澳门理工大学澳门本地学费', 'admission_local/en/fees_scholarships_grants.html', 'Fees for local students', 'full tuition'),
 ('mpu-overseas', '澳门理工大学香港、台湾及其他外地研究生日期和材料', 'admission_overseas/zh/pg_admission_routes.html', '重要日期', '其他所需文件'),
 ('mpu-overseas-fees', '澳门理工大学香港、台湾及其他外地学费', 'admission_overseas/zh/fees_scholarships.html', '費用與獎學金', '其他外地學生'),
)
MPU_MARKERS = {key: (heading, detail) for key, _, _, heading, detail in MPU_ADMISSIONS}
NTU_SOURCES = (
 ('ntu-ai', '南洋理工大学 人工智能理学硕士（MSAI）', 'https://www.ntu.edu.sg/spms/admissions/grad/detail/master-of-science-in-artificial-intelligence', 'Master of Science in Artificial Intelligence (MSAI) | School of Physical and Mathematical Sciences | NTU Singapore'),
 ('ntu-ds', '南洋理工大学 数据科学理学硕士（MSDS）', 'https://www.ntu.edu.sg/computing/admissions/graduate-programmes/detail/master-of-science-in-data-science-(msds)', 'Master of Science in Data Science (MSDS) | College of Computing and Data Science | NTU Singapore'),
 ('ntu-cyber', '南洋理工大学 网络安全理学硕士（应用网络安全）', 'https://www.ntu.edu.sg/admissions/graduate/programme/master-of-science-in-cybersecurity-(applied-cybersecurity', 'Master of Science in Cybersecurity (Applied Cybersecurity) | NTU Singapore'),
 ('ntu-applied-ai', '南洋理工大学 应用人工智能计算硕士（MCAAI）', 'https://www.ntu.edu.sg/admissions/graduate/programme/master-of-computing-in-applied-ai-mcaai', 'Master of Computing In Applied AI (MCAAI) | NTU Singapore'),
 ('ntu-crypto', '南洋理工大学 网络安全理学硕士（应用密码学）', 'https://www.ntu.edu.sg/spms/about-us/mathematics/grad/msc-in-cybersecurity-applied-cryptography', 'MSc in Cybersecurity (Applied Cryptography) | School of Physical and Mathematical Sciences | NTU Singapore'),
 ('ntu-analytics', '南洋理工大学 分析学理学硕士（MSc in Analytics）', 'https://www.ntu.edu.sg/spms/about-us/mathematics/grad/msc-in-analytics', 'MSc in Analytics | School of Physical and Mathematical Sciences | NTU Singapore'),
 ('ntu-blockchain', '南洋理工大学 区块链理学硕士', 'https://www.ntu.edu.sg/admissions/graduate/programme/master-of-science-in-blockchain', 'Master of Science in Blockchain | School of Physical and Mathematical Sciences | NTU Singapore'),
 ('ntu-meng', '南洋理工大学 计算与数据科学工程硕士（MEng，研究型）', 'https://www.ntu.edu.sg/admissions/graduate/programme/ccds-master-of-engineering', 'Master of Engineering (by Research) | Computing and Data Science | NTU Singapore'),
 ('ntu-phd', '南洋理工大学 计算与数据科学博士（PhD）', 'https://www.ntu.edu.sg/admissions/graduate/programme/ccds-phd-computing-datascience', 'Doctor of Philosophy | Computing and Data Science | NTU Singapore'),
 ('ntu-coursework', '南洋理工大学 授课型申请指南', 'https://www.ntu.edu.sg/admissions/graduate/cwadmissionguide', 'Coursework Programmes Admission Guide | NTU Singapore'),
 ('ntu-research', '南洋理工大学 研究型申请指南', 'https://www.ntu.edu.sg/admissions/graduate/radmissionguide', 'Research Programmes Admission Guide | NTU Singapore'),
)
NUS_SOURCES = (
 ('nus-graduate', '新加坡国立大学 招生项目总表', 'https://www.comp.nus.edu.sg/graduate/', 'Graduate - NUS Computing', 'Discover Our Programmes'),
 ('nus-cs-entry', '新加坡国立大学 计算硕士（计算机科学）报考条件', 'https://www.comp.nus.edu.sg/programmes/pg/mcs/admissions/', 'Admission Requirements - NUS Computing', 'MComp (CS Specialisation): Admission Requirements'),
 ('nus-is-entry', '新加坡国立大学 计算硕士（信息系统）报考条件', 'https://www.comp.nus.edu.sg/programmes/pg/mis/admissions/', 'Admission Requirements - NUS Computing', 'MComp (IS Specialisation): Admission Requirements'),
 ('nus-sec-entry', '新加坡国立大学 计算硕士（信息通信安全）报考条件', 'https://www.comp.nus.edu.sg/programmes/pg/misc/admissions/', 'Admission Requirements - NUS Computing', 'MComp (InfoSec Specialisation): Admission Requirements'),
 ('nus-cs-date', '新加坡国立大学 计算硕士三个专业方向申请日期', 'https://www.comp.nus.edu.sg/programmes/pg/mcs/application/', 'Application Information - NUS Computing', 'MComp (CS Specialisation): Application Information'),
 ('nus-cs-fee', '新加坡国立大学 计算硕士三个专业方向学费', 'https://www.comp.nus.edu.sg/programmes/pg/mcs/scholarships/', 'Fees and Scholarships - NUS Computing', 'MComp (CS Specialisation): Fees and Scholarships'),
 ('nus-ai-entry', '新加坡国立大学 人工智能计算硕士报考条件', 'https://www.comp.nus.edu.sg/programmes/pg/mcomp-ai/admissions/', 'Admission Requirements - NUS Computing', 'MComp in AI: Admission Requirements'),
 ('nus-ai-date', '新加坡国立大学 人工智能计算硕士日期', 'https://www.comp.nus.edu.sg/programmes/pg/mcomp-ai/application/', 'Application Information - NUS Computing', 'MComp in AI: Application Information'),
 ('nus-ai-fee', '新加坡国立大学 人工智能计算硕士学费', 'https://www.comp.nus.edu.sg/programmes/pg/mcomp-ai/scholarships/', 'Fees and Scholarships - NUS Computing', 'MComp in AI: Fees and Scholarships'),
 ('nus-phdcs-entry', '新加坡国立大学 计算机科学博士报考条件', 'https://www.comp.nus.edu.sg/programmes/pg/phdcs/admissions/', 'Admission Requirements - NUS Computing', 'PhD (by Research): Admission Requirements'),
 ('nus-phdis-entry', '新加坡国立大学 信息系统博士报考条件', 'https://www.comp.nus.edu.sg/programmes/pg/phdis/admissions/', 'Admission Requirements - NUS Computing', 'PhD (by Research): Admission Requirements'),
 ('nus-phd-date', '新加坡国立大学 计算机科学博士申请日期', 'https://www.comp.nus.edu.sg/programmes/pg/phdcs/application/', 'Application Information - NUS Computing', 'PhD (by Research): Application Information'),
 ('nus-phdis-date', '新加坡国立大学 信息系统博士申请日期', 'https://www.comp.nus.edu.sg/programmes/pg/phdis/application/', 'Application Information - NUS Computing', 'PhD (by Research): Application Information'),
 ('nus-dft-entry', '新加坡国立大学 数字金融科技硕士报考条件', 'https://www.comp.nus.edu.sg/programmes/pg/mdft/admissions/', 'Admission Requirements - NUS Computing', 'MSc DFinTech: Admission Requirements'),
 ('nus-dft-date', '新加坡国立大学 数字金融科技硕士日期', 'https://www.comp.nus.edu.sg/programmes/pg/mdft/application/', 'Application Information - NUS Computing', 'MSc DFinTech: Application Information'),
 ('nus-dft-fee', '新加坡国立大学 数字金融科技硕士学费', 'https://www.comp.nus.edu.sg/programmes/pg/mdft/scholarships/', 'Fees and Scholarships - NUS Computing', 'MSc DFinTech: Fees and Scholarships'),
 ('nus-exec-fee', '新加坡国立大学 人工智能与数字化转型高管硕士学费和条件', 'https://www.aidf.nus.edu.sg/executive-master-in-ai-and-digital-transformation/admission-and-financing/', 'Admission and Financing | NUS AIDF Exec Master in AI & Digital Transformation', 'Tuition &amp; Payment Structure'),
)
NUS_SECTIONS = {key:section for key, _, _, _, section in NUS_SOURCES}
SMU_SOURCES = (
 ('smu-computing-home', '新加坡管理大学 研究生项目入口', 'https://computing.smu.edu.sg/postgraduate', 'Postgraduate Programmes | School of Computing and Information Systems', 'Postgraduate Research Programmes'),
 ('smu-phd-dates', '新加坡管理大学 博士申请日期', 'https://computing.smu.edu.sg/phd/online-application', 'Online Application | School of Computing and Information Systems', 'Application Deadlines'),
 ('smu-phd-fees', '新加坡管理大学 博士报考条件及奖学金', 'https://computing.smu.edu.sg/phd/admissions-fees-scholarships', 'Admissions, Fees & Scholarships | School of Computing and Information Systems', 'Main Admission Requirements'),
 ('smu-ms-dates', '新加坡管理大学 计算理学硕士申请日期', 'https://computing.smu.edu.sg/mscomputing/online-application', 'Online Application | School of Computing and Information Systems', 'Application Deadlines'),
 ('smu-ms-fees', '新加坡管理大学 计算理学硕士收费及条件', 'https://computing.smu.edu.sg/mscomputing/admissions-fees-scholarships', 'Admissions, Fees & Scholarships | School of Computing and Information Systems', 'Tuition Fees Payment Schedule'),
 ('smu-ms', '新加坡管理大学 计算理学硕士课程方向', 'https://computing.smu.edu.sg/mscomputing', 'Master of Science in Computing | School of Computing and Information Systems', 'Technology Tracks Overview'),
 ('smu-mphil-dates', '新加坡管理大学 信息系统研究硕士申请状态', 'https://computing.smu.edu.sg/mphil-is/online-application', 'Online Application | School of Computing and Information Systems', 'Application Deadlines'),
 ('smu-mphil-fees', '新加坡管理大学 信息系统研究硕士报考与收费', 'https://computing.smu.edu.sg/mphil-is/admissions-fees-scholarships', 'Admissions, Fees & Scholarships | School of Computing and Information Systems', 'Main Admission Requirements'),
 ('smu-engd-entry', '新加坡管理大学 工程博士报考条件', 'https://computing.smu.edu.sg/engd/admissions/entry-requirements', 'EngD | Entry Requirements | School of Computing and Information Systems', 'Entry Requirements'),
 ('smu-engd-dates', '新加坡管理大学 工程博士申请日期', 'https://computing.smu.edu.sg/engd/admissions/application', 'EngD | Application | School of Computing and Information Systems', 'Timeline for August Intake'),
 ('smu-engd-fee', '新加坡管理大学 工程博士费用', 'https://computing.smu.edu.sg/engd/admissions/fees', 'EngD | Fees & Payment Schedule | School of Computing and Information Systems', 'Payment Schedule'),
 ('smu-mitb-school', '新加坡管理大学 商业信息技术硕士学院入口', 'https://computing.smu.edu.sg/postgraduate/professional', 'Postgraduate Professional Education | School of Computing and Information Systems', 'Postgraduate Professional Programmes'),
)
SMU_SECTIONS = {key:section for key, _, _, _, section in SMU_SOURCES}
SUTD_SOURCES = (
 ('sutd-ai-app', '新加坡科技设计大学 人工智能 申请', 'https://www.sutd.edu.sg/programme-listing/mtd-artificial-intelligence/application/', 'Application - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (Artificial Intelligence)'),
 ('sutd-ai-fees', '新加坡科技设计大学 人工智能 学费', 'https://www.sutd.edu.sg/programme-listing/mtd-artificial-intelligence/financing/fees/', 'Fees - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (Artificial Intelligence)'),
 ('sutd-cyber-app', '新加坡科技设计大学 网络安全 申请', 'https://www.sutd.edu.sg/programme-listing/mtd-cybersecurity/application/', 'Application - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (Cybersecurity)'),
 ('sutd-cyber-fees', '新加坡科技设计大学 网络安全 学费', 'https://www.sutd.edu.sg/programme-listing/mtd-cybersecurity/financing/fees/', 'Fees - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (Cybersecurity)'),
 ('sutd-ds-app', '新加坡科技设计大学 数据科学 申请', 'https://www.sutd.edu.sg/programme-listing/mtd-data-science/application/', 'Application - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (Data Science)'),
 ('sutd-ds-fees', '新加坡科技设计大学 数据科学 学费', 'https://www.sutd.edu.sg/programme-listing/mtd-data-science/financing/fees/', 'Fees - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (Data Science)'),
 ('sutd-edu-app', '新加坡科技设计大学 人工智能与教育科技 申请', 'https://www.sutd.edu.sg/programme-listing/mtd-ai-and-technology-in-education/application/', 'Application - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (AI and Technology in Education)'),
 ('sutd-edu-fees', '新加坡科技设计大学 人工智能与教育科技 学费', 'https://www.sutd.edu.sg/programme-listing/mtd-ai-and-technology-in-education/financing/fees/', 'Fees - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (AI and Technology in Education)'),
 ('sutd-finance-app', '新加坡科技设计大学 人工智能与金融科技 申请', 'https://www.sutd.edu.sg/programme-listing/mtd-ai-and-technology-in-finance/application/', 'Application - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (AI and Technology in Finance)'),
 ('sutd-finance-fees', '新加坡科技设计大学 人工智能与金融科技 学费', 'https://www.sutd.edu.sg/programme-listing/mtd-ai-and-technology-in-finance/financing/fees/', 'Fees - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (AI and Technology in Finance)'),
 ('sutd-hcd-app', '新加坡科技设计大学 以人为中心的设计 申请', 'https://www.sutd.edu.sg/programme-listing/mtd-human-centred-design/application/', 'Application - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (Human-Centred Design)'),
 ('sutd-hcd-fees', '新加坡科技设计大学 以人为中心的设计 学费', 'https://www.sutd.edu.sg/programme-listing/mtd-human-centred-design/financing/fees/', 'Fees - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (Human-Centred Design)'),
 ('sutd-arc-app', '新加坡科技设计大学 建筑设计计算 申请', 'https://www.sutd.edu.sg/programme-listing/mtd-architectural-design-computation/application/', 'Application - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (Architectural Design Computation)'),
 ('sutd-arc-fees', '新加坡科技设计大学 建筑设计计算 学费', 'https://www.sutd.edu.sg/programme-listing/mtd-architectural-design-computation/financing/fees/', 'Fees - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (Architectural Design Computation)'),
 ('sutd-ic-app', '新加坡科技设计大学 先进集成电路设计与技术 申请', 'https://www.sutd.edu.sg/programme-listing/mtd-advanced-ic-design-technology/application/', 'Application - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (Advanced IC Design and Technology)'),
 ('sutd-ic-fees', '新加坡科技设计大学 先进集成电路设计与技术 学费', 'https://www.sutd.edu.sg/programme-listing/mtd-advanced-ic-design-technology/financing/fees/', 'Fees - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (Advanced IC Design and Technology)'),
 ('sutd-robotics-app', '新加坡科技设计大学 机器人与自动化 申请', 'https://www.sutd.edu.sg/programme-listing/mtd-robotics-automation/application/', 'Application - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (Robotics & Automation)'),
 ('sutd-robotics-fees', '新加坡科技设计大学 机器人与自动化 学费', 'https://www.sutd.edu.sg/programme-listing/mtd-robotics-automation/financing/fees/', 'Fees - Singapore University of Technology and Design (SUTD)', 'Master of Science in Technology and Design (Robotics & Automation)'),
 ('sutd-phd-app', '新加坡科技设计大学 ISTD 博士申请', 'https://www.sutd.edu.sg/programme-listing/sutd-phd-programme/application/', 'Application - Singapore University of Technology and Design (SUTD)', 'SUTD PhD Programme'),
 ('sutd-phd-fees', '新加坡科技设计大学 博士费用', 'https://www.sutd.edu.sg/programme-listing/sutd-phd-programme/financing/tuition-fees/', 'Tuition fees - Singapore University of Technology and Design (SUTD)', 'SUTD PhD Programme'),
 ('sutd-engd-app', '新加坡科技设计大学 工程博士申请', 'https://www.sutd.edu.sg/programme-listing/sutd-engineering-doctorate/application/', 'Application - Singapore University of Technology and Design (SUTD)', 'SUTD Engineering Doctorate (EngD) programme'),
 ('sutd-dai', '新加坡科技设计大学 企业设计与人工智能硕士', 'https://www.sutd.edu.sg/programme-listing/master-of-science-in-design-and-artificial-intelligence-for-enterprise/', 'Master of Science in Design and Artificial Intelligence for Enterprise - Singapore University of Technology and Design (SUTD)', 'Master of Science in Design and Artificial Intelligence for Enterprise'),
 ('sutd-dai-fees', '新加坡科技设计大学 企业设计与人工智能硕士费用', 'https://www.sutd.edu.sg/programme-listing/master-of-science-in-design-and-artificial-intelligence-for-enterprise/financing/tuition-fees/', 'Tuition fees - Singapore University of Technology and Design (SUTD)', 'Master of Science in Design and Artificial Intelligence for Enterprise'),
 ('sutd-mssd', '新加坡科技设计大学 安全设计理学硕士', 'https://www.sutd.edu.sg/programme-listing/mssd/', 'Master of Science in Security by Design - Singapore University of Technology and Design (SUTD)', 'Master of Science in Security by Design'),
 ('sutd-mssd-fee', '新加坡科技设计大学 安全设计理学硕士费用', 'https://www.sutd.edu.sg/programme-listing/mssd/financing/tuition-fees/', 'Tuition fees - Singapore University of Technology and Design (SUTD)', 'Master of Science in Security by Design'),
 ('sutd-meng', '新加坡科技设计大学 跨学科工程硕士停招公告', 'https://www.sutd.edu.sg/programme-listing/master-of-engineering-research/', 'Master of Engineering (Interdisciplinary) - Singapore University of Technology and Design (SUTD)', 'Master of Engineering (Interdisciplinary)'),
 ('sutd-mibd-app', '新加坡科技设计大学 设计创新工程硕士申请', 'https://www.sutd.edu.sg/programme-listing/mibd/application-and-financing/application/', 'Application - Singapore University of Technology and Design (SUTD)', 'Master of Engineering (Innovation by Design)'),
 ('sutd-mibd-fees', '新加坡科技设计大学 设计创新工程硕士费用', 'https://www.sutd.edu.sg/programme-listing/mibd/application-and-financing/financing/', 'Financing - Singapore University of Technology and Design (SUTD)', 'Master of Engineering (Innovation by Design)'),
)
SUTD_PROGRAMMES = {key: programme for key, _, _, _, programme in SUTD_SOURCES}
# Rotate two pages per day; all seven are checked each four-day window.
SYDNEY = 'https://www.sydney.edu.au'
SYDNEY_RULES = '/handbooks/2027/engineering/postgraduate/coursework/computer-science/'
SYDNEY_SOURCES = (
 ('sydney-application-dates','悉尼大学国际生授课型申请日历','/study/applying/application-dates.html','Application and semester dates',('Semester 1','Application closing date')),
 ('sydney-fee-guide','悉尼大学国际生学费指南','/study/fees-and-loans/international-student-tuition-fees.html','International student tuition fees',('Postgraduate coursework','Postgraduate research')),
 *((key,'悉尼大学 '+title+' 课程规则',SYDNEY_RULES+slug+'/course-resolutions.html','Course resolutions - '+title,('Admission to candidature','Requirements for award')) for key,slug,title in (
  ('sydney-mcs-rules','computer-science','Master of Computer Science'),
  ('sydney-cyber-rules','cybersecurity','Master of Cybersecurity'),
  ('sydney-mds-rules','data-science','Master of Data Science'),
  ('sydney-health-data-rules','digital-health-data-science','Master of Digital Health and Data Science'),
 )),
 ('sydney-rtp','悉尼大学国际生 RTP 奖学金轮次','/scholarships/australian-government-research-training-program/rtp-international.html','RTP scholarships – International',('Submission deadline','Application and award timeline')),
)
SYDNEY_MARKERS = {key: markers for key, _, _, _, markers in SYDNEY_SOURCES}

class SydneyBody(HTMLParser):
 """Read Sydney's rich text blocks and keep boundaries between table cells."""
 def __init__(self):
  super().__init__(convert_charrefs=True)
  self.depth=0
  self.root=None
  self.skip=None
  self.blocks=[]
  self.parts=[]
 def handle_starttag(self,tag,attrs):
  if tag=='div':
   self.depth+=1
   if self.root is None and 'cmp-text' in (dict(attrs).get('class') or '').split():self.root=self.depth
  if self.root is not None:
   if tag in ('script','style'):self.skip=tag
   if tag in ('br','h1','h2','h3','h4','p','li','td','th'):self.parts.append(' ')
 def handle_endtag(self,tag):
  if tag==self.skip:self.skip=None
  if self.root is not None and tag in ('h1','h2','h3','h4','p','li','td','th'):self.parts.append(' ')
  if tag=='div':
   if self.depth==self.root:
    self.blocks.append(' '.join(''.join(self.parts).split()))
    self.parts=[]
    self.root=None
   self.depth-=1
 def handle_data(self,data):
  if self.root is not None and not self.skip:self.parts.append(data)


def sydney_sources(day):
 start=2*day.toordinal()
 return tuple((key,name,SYDNEY+path) for key,name,path,_,_ in
              (SYDNEY_SOURCES[(start+i)%len(SYDNEY_SOURCES)] for i in range(2)))

SOURCE_TITLES = {**CITYU_TITLES, **POLYU_TITLES, **HKBU_TITLES, **LINGNAN_TITLES, **EDUHK_TITLES,
                 **UM_TITLES, **MUST_TITLES, **CITYUM_TITLES,
                 **{key: title+' - The University of Sydney' for key, _, _, title, _ in SYDNEY_SOURCES},
                 **dict.fromkeys(MPU_MARKERS, 'Macao Polytechnic University'),
                 **{key: title for key, _, _, title in NTU_SOURCES},
                 **{key: title for key, _, _, title, _ in NUS_SOURCES+SMU_SOURCES+SUTD_SOURCES}}

def sutd_sources(day):
 start=(2*day.toordinal())%len(SUTD_SOURCES)
 return tuple((key,name,url) for key,name,url,_,_ in
              (SUTD_SOURCES[(start+offset)%len(SUTD_SOURCES)] for offset in range(2)))

def smu_sources(day):
 first=(2*day.toordinal())%len(SMU_SOURCES)
 return tuple((key,name,url) for key,name,url,_,_ in SMU_SOURCES[first:first+2])

def nus_sources(day):
 # Alternate admissions and fees, and cover up to two sources per daily run.
 first=2*day.toordinal()
 return tuple((key,name,url) for key,name,url,_,_ in
              (NUS_SOURCES[(first+i)%len(NUS_SOURCES)] for i in range(2)))

def ntu_sources(day):
 key,name,url,_=NTU_SOURCES[day.toordinal()%len(NTU_SOURCES)]
 return ((key,name,url),)

def mpu_sources(day):
 key,name,path,_,_=MPU_ADMISSIONS[day.toordinal()%len(MPU_ADMISSIONS)]
 return ((key,name,'https://www.mpu.edu.mo/'+path),)

def cityum_sources(day):
 return (CITYUM_ADMISSION_SOURCES[day.toordinal()%len(CITYUM_ADMISSION_SOURCES)],)

def must_sources(day):
 return (MUST_ADMISSION_SOURCES[day.toordinal()%len(MUST_ADMISSION_SOURCES)],)

def um_sources(day):
 return (UM_ADMISSION_SOURCES[day.toordinal()%len(UM_ADMISSION_SOURCES)],)

def eduhk_sources(day):
 return (EDUHK_ADMISSION_SOURCES[day.toordinal()%len(EDUHK_ADMISSION_SOURCES)],)

def lingnan_sources(day):
 return (LINGNAN_ADMISSION_SOURCES[day.toordinal()%len(LINGNAN_ADMISSION_SOURCES)],)

def validate_source_page(key,body):
 if (key in MUST_FEE_FILES or key in CITYUM_PROSPECTUSES) and (not body.startswith(b'%PDF-') or not body.rstrip().endswith(b'%%EOF')):
  raise ValueError('missing or truncated official PDF')
 expected=SOURCE_TITLES.get(key)
 if expected is None:return
 title=re.search(rb'<title[^>]*>\s*(.*?)\s*</title>',body,re.I|re.S)
 actual=unescape(title.group(1).decode('utf-8', errors='replace')) if title else ''
 if key in ('eduhk-cyber','eduhk-cllt','eduhk-aiiv'):
  actual=actual.removesuffix(AAPSEF_TITLE_SUFFIX).removesuffix(' [*Subject to University’s Approval]') if actual.endswith(AAPSEF_TITLE_SUFFIX) else ''
 if actual!=expected:
  raise ValueError('official source page title did not match')
 if key in MPU_MARKERS and not all(marker.encode('utf-8') in body for marker in MPU_MARKERS[key]):
  raise ValueError('MPU official page sections did not match')
 if key in NUS_SECTIONS and NUS_SECTIONS[key].encode('utf-8') not in body:
  raise ValueError('NUS programme heading did not match')
 if key in SMU_SECTIONS:
  headings=re.findall(rb'<h[1-4]\b[^>]*>(.*?)</h[1-4]>',body,re.I|re.S)
  if not any(SMU_SECTIONS[key].encode('utf-8') in heading for heading in headings):
   raise ValueError('SMU programme heading did not match')
 if key in SUTD_PROGRAMMES:
  headings=re.findall(rb'<h1\b[^>]*>(.*?)</h1>',body,re.I|re.S)
  if SUTD_PROGRAMMES[key] not in {unescape(h.decode('utf-8')).strip() for h in headings}:
   raise ValueError('SUTD programme heading did not match')
 if key=='cityu-cie-admission' and b'MScCIE' not in body:
  raise ValueError('expected CityUHK P59 programme page')

def recommendation_sources(day):
 return tuple(source for i,source in enumerate(RECOMMEND_SOURCES) if i==day.toordinal()%7)
def bnu_sources(day):
 bucket=day.toordinal()%7
 return (BNU_INDEX,)+tuple((f'bnu-2027-dept-{code}',f'北京师范大学2027硕士目录院系{code}',f'https://yz.bnu.edu.cn/content/zyml/2027/ssxx_yxsm-{code}.html') for i,code in enumerate(BNU_CODES) if i%7==bucket)

MAX_BYTES = 1024 * 1024
SOURCE_BYTE_LIMITS = {
 **dict.fromkeys(UM_LARGER_PAGES,3*MAX_BYTES),
 **dict.fromkeys(CITYUM_PROSPECTUSES,8*MAX_BYTES),
}
TIMEOUT = 15

class NoRedirect(request.HTTPRedirectHandler):
 def redirect_request(self, req, fp, code, msg, headers, newurl):
  return None

OPENER = request.build_opener(NoRedirect())

def fetch(url, limit=MAX_BYTES):
 req = request.Request(url, headers={'User-Agent':USER_AGENT, 'Accept':'text/html,text/plain;q=0.9'})
 with OPENER.open(req, timeout=TIMEOUT) as resp:
  body=resp.read(limit+1)
  if len(body)>limit: raise ValueError('response too large')
  return body

def allowed(url, rules_cache=None):
 parsed=parse.urlsplit(url)
 robots=f'{parsed.scheme}://{parsed.netloc}/robots.txt'
 if rules_cache is not None and robots in rules_cache:
  parser=rules_cache[robots]
 else:
  try: content=fetch(robots, 200_000).decode('utf-8',errors='replace')
  except error.HTTPError as e:
   if e.code!=404:return False
   content=''
  except (OSError,ValueError): return False
  parser=robotparser.RobotFileParser();parser.set_url(robots);parser.parse(content.splitlines())
  if rules_cache is not None:rules_cache[robots]=parser
 if not parser.can_fetch(USER_AGENT,url):return False
 delay=float(parser.crawl_delay(USER_AGENT) or 0);rate=parser.request_rate(USER_AGENT)
 if rate and rate.requests:delay=max(delay,rate.seconds/rate.requests)
 if delay>60:return False
 if delay:time.sleep(delay)
 return True

def content_hash(body):
 # Normalize whitespace only; dynamic page changes may still create false positives.
 return hashlib.sha256(body if body.startswith(b'%PDF-') else re.sub(rb'\s+',b' ',body).strip()).hexdigest()

def source_digest(key,body):
 if key=='hkbu-tpg-offers':
  return content_hash(json.dumps(parse_offers(body),sort_keys=True).encode())
 validate_source_page(key,body)
 if key in SYDNEY_MARKERS:
  parser=SydneyBody()
  parser.feed(body.decode('utf-8'))
  parser.close()
  text=' '.join(parser.blocks)
  if parser.root is not None or not all(marker.casefold() in text.casefold() for marker in SYDNEY_MARKERS[key]):
   raise ValueError('Sydney official page sections did not match')
  return content_hash(text.encode())
 return content_hash(body)

def classify(digest, previous):
 if previous is None:return 'baseline'
 return 'unchanged' if digest==previous else 'changed'

BLOCKED_HTTP_CODES=frozenset({401,403,407,412,429})

def classify_http_error(exc):
 code=getattr(exc,'code',None)
 if code in BLOCKED_HTTP_CODES:
  return 'blocked',f'HTTP {code}：官网限制自动访问，未绕过'
 if code in (301,302,303,307,308):
  return 'error',f'HTTP {code}：官网地址已跳转，未跟随重定向'
 if isinstance(code,int):
  return 'error',f'HTTP {code}：获取或比较失败；请查看来源与网络状态'
 return 'error','获取或比较失败；请查看来源与网络状态'

def classify_fetch_exception(exc):
 if isinstance(exc,error.HTTPError):
  return classify_http_error(exc)
 if isinstance(exc,(TimeoutError,error.URLError,OSError)):
  return 'error','请求超时或网络失败；请查看来源与网络状态'
 return 'error','获取或比较失败；请查看来源与网络状态'

def registered_sources():
 # Check every allowlisted official page on each run; rotation helpers remain for tests and docs.
 bnu=(BNU_INDEX,)+tuple((f'bnu-2027-dept-{code}',f'北京师范大学2027硕士目录院系{code}',f'https://yz.bnu.edu.cn/content/zyml/2027/ssxx_yxsm-{code}.html') for code in BNU_CODES)
 sydney=tuple((key,name,SYDNEY+path) for key,name,path,_,_ in SYDNEY_SOURCES)
 ntu=tuple((key,name,url) for key,name,url,_ in NTU_SOURCES)
 nus=tuple((key,name,url) for key,name,url,_,_ in NUS_SOURCES)
 smu=tuple((key,name,url) for key,name,url,_,_ in SMU_SOURCES)
 sutd=tuple((key,name,url) for key,name,url,_,_ in SUTD_SOURCES)
 mpu=tuple((key,name,'https://www.mpu.edu.mo/'+path) for key,name,path,_,_ in MPU_ADMISSIONS)
 groups=(SOURCES,bnu,RECOMMEND_SOURCES,HKU_ADMISSION_SOURCES,CUHK_ADMISSION_SOURCES,CITYU_ADMISSION_SOURCES,
         POLYU_ADMISSION_SOURCES,HKBU_ADMISSION_SOURCES,LINGNAN_ADMISSION_SOURCES,EDUHK_ADMISSION_SOURCES,
         UM_ADMISSION_SOURCES,MUST_ADMISSION_SOURCES,CITYUM_ADMISSION_SOURCES,mpu,ntu,nus,smu,sutd,sydney)
 seen=set(); rows=[]
 for group in groups:
  for item in group:
   if item[0] in seen:continue
   seen.add(item[0]); rows.append(item)
 return tuple(rows)

def monitor_summary(results):
 counts={'baseline':0,'unchanged':0,'changed':0,'blocked':0,'error':0}
 for row in results:
  counts[row['status']]=counts.get(row['status'],0)+1
 ok=counts['baseline']+counts['unchanged']
 lines=['## 官网招生源监控汇总','',
        f"- 总计：{len(results)}",
        f"- 成功 / 无变化：{ok}（基线 {counts['baseline']}，无变化 {counts['unchanged']}）",
        f"- 检测到变更：{counts['changed']}",
        f"- 受限 blocked：{counts['blocked']}",
        f"- 错误 error：{counts['error']}",
        '']
 changed=[row['source_key'] for row in results if row['status']=='changed']
 blocked=[row['source_key'] for row in results if row['status']=='blocked']
 failed=[row['source_key'] for row in results if row['status']=='error']
 lines.append('变更来源：'+(', '.join(changed) if changed else '无'))
 lines.append('受限来源：'+(', '.join(blocked) if blocked else '无'))
 lines.append('错误来源：'+(', '.join(failed) if failed else '无'))
 return '\n'.join(lines)+'\n'

def write_step_summary(text):
 print(text,end='')
 path=os.environ.get('GITHUB_STEP_SUMMARY','').strip()
 if path:
  with open(path,'a',encoding='utf-8') as handle:handle.write(text if text.endswith('\n') else text+'\n')

def database_url():
 value=os.environ.get('SUPABASE_URL','').strip().rstrip('/')
 u=parse.urlsplit(value)
 if u.scheme!='https' or not u.hostname or not u.hostname.endswith('.supabase.co') or u.username or u.password or u.port or u.path or u.query or u.fragment:
  raise ValueError('SUPABASE_URL must be a Supabase project HTTPS origin')
 return value

def database_call(base,key,path,method='GET',data=None,ignore_duplicates=False,merge_duplicates=False):
 # Key remains in headers and is never printed or returned to the browser.
 headers={'apikey':key,'Content-Type':'application/json'}
 if key.startswith('eyJ'):headers['Authorization']='Bearer '+key
 if data is not None:headers['Prefer']='return=minimal'+(',resolution=ignore-duplicates' if ignore_duplicates else ',resolution=merge-duplicates' if merge_duplicates else '')
 req=request.Request(base+'/rest/v1/'+path,headers=headers,method=method,data=None if data is None else json.dumps(data,ensure_ascii=False).encode('utf-8'))
 try:
  with OPENER.open(req,timeout=TIMEOUT) as resp:
   body=resp.read(200_001)
   if len(body)>200_000:raise ValueError('database response too large')
   return json.loads(body) if body else None
 except error.HTTPError as exc:
  # Expose only numeric HTTP status and a vetted database error code, never response text or credentials.
  code='unknown'
  try:
   raw=json.loads(exc.read(10000)).get('code','')
   if isinstance(raw,str) and re.fullmatch(r'[A-Z0-9]{3,12}',raw):code=raw
  except (ValueError,UnicodeDecodeError,AttributeError):pass
  raise RuntimeError(f'database HTTP {exc.code} code {code}') from None

def run(sources=None):
 key=os.environ.get('SUPABASE_SECRET_KEY','').strip()
 if not key:raise ValueError('SUPABASE_SECRET_KEY is not configured')
 base=database_url(); rules_cache={}; results=[]; persist_failures=0
 scheduled=tuple(sources) if sources is not None else registered_sources()
 if not scheduled:raise ValueError('no official sources registered')
 for source_key,name,url in scheduled:
  status,digest,detail='error',None,'获取或比较失败；请查看来源与网络状态'
  try:
   rows=database_call(base,key,'monitor_checks?source_key=eq.'+parse.quote(source_key)+'&digest=not.is.null&select=digest&order=checked_at.desc&limit=1')
   previous=rows[0]['digest'] if rows else None
   if not allowed(url,rules_cache): status,digest,detail='blocked',None,'robots.txt 不允许访问或不可验证'
   else:
    body=fetch(url,SOURCE_BYTE_LIMITS[source_key]) if source_key in SOURCE_BYTE_LIMITS else fetch(url)
    digest=source_digest(source_key,body);status=classify(digest,previous);detail=None
    if os.environ.get('ENABLE_SOURCE_DISCOVERY') == 'true' and not body.startswith(b'%PDF-'):
     candidates=extract_candidates(source_key,name,url,body)
     if candidates:
      database_call(base,key,'source_candidates?on_conflict=source_key,url',method='POST',data=candidates,ignore_duplicates=True)
  except Exception as exc:
   status,detail=classify_fetch_exception(exc); digest=None
  try:database_call(base,key,'monitor_checks','POST',{'source_key':source_key,'source_name':name,'source_url':url,'status':status,'digest':digest,'detail':detail})
  except Exception as exc:
   persist_failures+=1
   persist_detail=str(exc) if isinstance(exc,RuntimeError) and str(exc).startswith('database HTTP ') else 'connection or response failure'
   print('Unable to persist check for '+source_key+': '+persist_detail,file=sys.stderr)
   results.append({'source_key':source_key,'status':'error','detail':persist_detail})
   continue
  results.append({'source_key':source_key,'status':status,'detail':detail})
  print(source_key+': '+status+(f' ({detail})' if detail and status in ('blocked','error') else ''))
  time.sleep(2)
 write_step_summary(monitor_summary(results))
 succeeded=sum(1 for row in results if row['status'] in ('baseline','unchanged','changed'))
 if persist_failures==len(scheduled) or succeeded==0:return 1
 return 0

if __name__=='__main__':
 try:sys.exit(run())
 except ValueError as exc:print(str(exc),file=sys.stderr);sys.exit(1)
