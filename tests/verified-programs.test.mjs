import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
const programs=JSON.parse(await readFile('data/verified-programs.json','utf8'));
test('verified 2027 NUS data retain their applicable intake and official sources',()=>{
 const p=programs.find(x=>x.id==='nus-mcomp-general-aug2027');assert.ok(p);
 assert.match(p.intake,/2027年8月/);assert.equal(p.deadline,'2027-01-31');assert.match(p.cost,/S\$76,409/);assert.match(p.cost,/GST/);assert.match(p.cost,/52 学分/);
 assert.equal(new URL(p.deadline_url).hostname,'www.comp.nus.edu.sg');assert.equal(new URL(p.cost_url).hostname,'www.comp.nus.edu.sg');assert.equal(p.verified_at.slice(0,10),'2026-12-22');assert.equal(p.is_demo,false);assert.match(p.requirements,/非计算机/);assert.equal(new URL(p.requirements_url).hostname,'www.comp.nus.edu.sg');assert.match(p.deadline_note,/2027年1月31日/);
});
test('deadline notes preserve official time zones and fee categories',()=>{
 const ox=programs.find(x=>x.id==='oxford-msc-acs-2027');const cmu=programs.find(x=>x.id==='cmu-mscs-fall2027');const stanford=programs.find(x=>x.id==='stanford-mscs-autumn2027');
 assert.equal(ox.deadline,'2027-01-06');assert.match(ox.deadline_note,/英国时间.*12:00/);assert.match(ox.cost,/Overseas £46,350/);assert.match(ox.cost,/Home £20,100/);
 assert.equal(cmu.deadline,'2026-12-09');assert.match(cmu.deadline_note,/EST.*15:00/);assert.match(cmu.intake,/未.*写明入学年份/);
 assert.equal(stanford.deadline,'2026-12-08');assert.match(stanford.deadline_note,/未列具体截止时间/);assert.match(stanford.intake,/未写明入学年份/);
});
test('Australian programs do not invent international deadlines or prices',()=>{
 const sydney=programs.find(x=>x.id==='sydney-mcs-overview');assert.ok(sydney);assert.equal(sydney.deadline,null);assert.match(sydney.cost,/待核实/);assert.equal(new URL(sydney.deadline_url).protocol,'https:');
 const unsw=programs.find(x=>x.id==='unsw-mit-overview');assert.ok(unsw);assert.equal(unsw.deadline,null);assert.match(unsw.cost,/\$65,500/);assert.match(unsw.cost,/\$136,500/);assert.equal(unsw.verified_at,'2026-12-30');assert.equal(new URL(unsw.deadline_url).hostname,'www.unsw.edu.au');
});
test('Melbourne preserves international fees, online intakes and research scholarship rounds',()=>{
 const rows=programs.filter(p=>p.school==='University of Melbourne');
 assert.equal(rows.length,9);
 const fees=['68,480','68,480','68,480','61,440','66,752','42,272','42,272','67,840','67,840'];
 const actual=rows.map(p=>p.cost.match(/2027 年国际生标准学费 AUD \$([\d,]+)／EFTSL/)[1]);
 assert.deepEqual(actual,fees);
 assert.ok(rows.every(p=>new URL(p.cost_url).hostname==='students.unimelb.edu.au'&&p.cost.includes('并非总学费')));
 const mcs=rows.find(p=>p.id==='unimelb-mcs-overview');
 assert.ok(mcs.directions.some(d=>d.name==='网络安全'));
 assert.ok(rows.filter(p=>p.intake.includes('校内')).every(p=>p.deadline===null&&p.key_dates.length===0));
 for(const p of rows.filter(p=>p.id.includes('-online-'))){
  assert.equal(p.deadline,'2027-01-04');
  assert.ok(p.requirements.includes('学生签证（500 类）'));
  assert.deepEqual(p.key_dates.map(d=>d.date),['2027-01-04','2027-03-01','2027-04-26','2027-06-28','2027-08-23','2027-10-18']);
 }
 for(const p of rows.filter(p=>p.id.endsWith('-eit-2027'))){
  assert.equal(p.deadline,null);
  assert.ok(p.key_dates.every(d=>d.label.includes('研究奖学金')));
  assert.deepEqual(p.key_dates.map(d=>d.date),['2026-07-19','2026-10-11','2027-01-17','2027-04-25']);
 }
});
test('domestic 2027 entries preserve enrolment mode, intake and conditional directions',async()=>{
 const bj=programs.filter(x=>x.id.startsWith('bjtu-cs-recommend-2027-'));
 const dl=programs.filter(x=>x.id.startsWith('dlut-cs-recommend-2027-'));
 const bn=JSON.parse(await readFile('data/bnu-masters-2027.json','utf8')).entries.filter(x=>x.id.startsWith('bnu-ai-masters-2027-'));
 assert.equal(bj.length,4);assert.equal(dl.length,4);assert.equal(bn.length,4);
 for(const p of [...bj,...dl]){assert.equal(p.degree,'硕士');assert.match(p.intake,/2027.*推免/);assert.match(p.cost,/待核实/);assert.equal(new URL(p.deadline_url).protocol,'https:')}
 for(const p of bj){assert.equal(p.deadline,'2026-09-11');assert.match(p.deadline_note,/预报名/)}
 for(const p of dl)assert.equal(p.deadline,null);
 const cs=bn.find(x=>x.id.endsWith('081200'));const ai=bn.find(x=>x.id.endsWith('085410'));
 assert.match(cs.directions.find(x=>x.code==='06').note,/仅招收统考生/);
 assert.match(ai.directions.find(x=>x.code==='02').note,/仅招收推免生/);
});
test('new UCL and Toronto programs preserve eligibility, conditional deadlines and fee year',()=>{
 const ml=programs.find(x=>x.id==='ucl-ml-2027'),cs=programs.find(x=>x.id==='ucl-conversion-cs-2027'),tor=programs.find(x=>x.id==='utoronto-mscac-fall2027');
 for(const p of [ml,cs]){assert.equal(p.deadline,'2027-03-22');assert.match(p.deadline_note,/需签证/);assert.match(p.cost,/2027–28/);assert.match(p.requirements,/开放与关闭状态/);assert.equal(p.study_modes[0],'全日制')}
 assert.match(cs.requirements,/非计算机/);assert.match(cs.deadline_note,/10:00/);assert.match(ml.deadline_note,/17:00/);
 assert.equal(tor.deadline,'2026-12-01');assert.match(tor.deadline_note,/东部时间23:59/);assert.match(tor.cost,/待核实/);
});
test('SYSU, Nankai and Hainan 2027 entries distinguish masters, notices and fee year',()=>{
 const sy=programs.filter(p=>p.id.startsWith('sysu-cs-recommend-2027-'));
 const nk=programs.filter(p=>p.id.startsWith('nankai-recommend-2027-'));
 const hn=programs.filter(p=>p.id.startsWith('hainanu-cyber-recommend-2027-'));
 assert.equal(sy.length,3);assert.equal(nk.length,5);assert.equal(hn.length,4);
 for(const p of [...sy,...nk,...hn]){assert.equal(p.degree,'硕士');assert.match(p.intake,/2027/);assert.equal(new URL(p.deadline_url).protocol,'https:')}
 for(const p of sy){assert.match(p.cost,/2027级学费待确认/);assert.match(p.cost,/2026级/);assert.equal(p.deadline,'2026-08-12')}
 for(const p of nk){assert.equal(p.deadline,'2026-09-12');assert.match(p.deadline_note,/预报名/)}
 for(const p of hn){assert.equal(p.deadline,null);assert.equal(p.directions.length,3);assert.ok(p.directions.every(x=>x.study_mode==='全日制'))}
});
test('five new domestic sources preserve masters scope and conditional pre-registration deadlines',()=>{
 const expectations={
  'sdu-cs':[2,'2026-09-11','www.cs.sdu.edu.cn'],
  'ustb-cs':[2,'2026-08-30','scce.ustb.edu.cn'],
  'gzhu-cs':[6,null,'jsj.gzhu.edu.cn'],
  'ncepu-cs':[6,'2026-09-16','cce.ncepu.edu.cn'],
  'swu-cs':[3,null,'cis.swu.edu.cn'],
 };
 for(const [prefix,[count,deadline,host]] of Object.entries(expectations)){
  const found=programs.filter(p=>p.id.startsWith(`${prefix}-recommend-2027-`));assert.equal(found.length,count);
  for(const p of found){assert.equal(p.degree,'硕士');assert.equal(p.deadline,deadline);assert.equal(new URL(p.deadline_url).hostname,host);assert.match(p.intake,/2027.*推免/);assert.equal(p.cost,'待核实');if(deadline)assert.match(p.deadline_note,/预/)}
 }
 for(const p of programs.filter(p=>/^(gzhu|ncepu)-cs-recommend-2027-/.test(p.id)))assert.deepEqual(p.study_modes,['全日制']);
 assert.match(programs.find(p=>p.id==='ncepu-cs-recommend-2027-085410').requirements,/不接收跨一级学科/);
 assert.ok(!programs.some(p=>p.id==='ncepu-cs-recommend-2027-0811J1'));
});
test('Monash international fees are annual study-load estimates rather than totals',()=>{
 const ai=programs.find(p=>p.id==='monash-ai-2027'),data=programs.find(p=>p.id==='monash-data-2027'),cyber=programs.find(p=>p.id==='monash-cyber-overview');
 for(const p of [ai,data,cyber]){assert.equal(p.school,'Monash University');assert.equal(p.deadline,null);assert.match(p.intake,/截止时间待核实/);assert.equal(new URL(p.deadline_url).hostname,'www.monash.edu')}
 assert.match(ai.cost,/2027年国际学生.*60,040.*48 学分/);assert.match(data.cost,/2027年国际学生.*57,540.*48 学分/);
 assert.match(ai.cost,/并非总学费/);assert.match(data.cost,/并非总学费/);assert.match(cyber.cost,/待核实/);assert.equal(cyber.cost_url,null);
});
test('manual review evidence links to the programme sources and names its field scope',async()=>{
 const reviews=JSON.parse(await readFile('data/source-reviews.json','utf8'));
 assert.equal(new Set(reviews.map(r=>r.program_id+'|'+r.reviewed_at)).size,reviews.length);
 for(const r of reviews){
  const p=programs.find(p=>p.id===r.program_id);assert.ok(p);assert.ok(r.checked_fields.length&&r.summary&&r.source_urls.length);
  assert.ok(Number.isFinite(Date.parse(r.reviewed_at)));assert.ok(Date.parse(r.reviewed_at)<=Date.parse(p.verified_at));
  const primarySources=[p.deadline_url,p.cost_url,p.requirements_url];
  const supportingSources=new Set(p.school==='University of Macau'?[
   'https://grs.um.edu.mo/index.php/prospective-students/master-postgraduate-certificate-diploma-programmes/mainland-china-students/',
   'https://grs.um.edu.mo/index.php/prospective-students/recommended-direct-admission/',
   'https://fic.um.edu.mo/programmes/pg_admission/',
   'https://grs.um.edu.mo/wp-content/uploads/PhD_admission_requirements__specializations_2728.pdf',
  ]:[]);
  if(p.school==='Macau University of Science and Technology'){
   for(const url of [
    'https://sgs.must.edu.mo/news.pg/article/view/id-42429.html?locale=zh_CN',
    'https://sgs.must.edu.mo/page/id-3170.html',
    'https://sgs.must.edu.mo/faculty/masters.html?locale=zh_CN',
    'https://sgs.must.edu.mo/faculty/doctoral.html?locale=zh_CN',
    'https://sgs.must.edu.mo/id-3592/file/view/id-12664.pdf?locale=zh_CN',
    'https://sgs.must.edu.mo/id-3592/file/view/id-12665.pdf?locale=zh_CN',
    ...['Master','Doctor'].flatMap(degree=>['Macao_residents','Non_Macao_residents'].map(residence=>
     `https://www.must.edu.mo/images/pdf/${degree}FT_${residence}_cn.pdf`)),
   ])supportingSources.add(url);
  }
  if(p.id.startsWith('sutd-meng-'))supportingSources.add('https://www.sutd.edu.sg/programme-listing/master-of-engineering-research/');
  if(p.school==='University of Sydney')supportingSources.add('https://www.sydney.edu.au/study/applying/how-to-apply/postgraduate-research.html');
  if(p.school==='University of Melbourne'){
   const course=p.requirements_url.replace('entry-requirements/','');
   for(const url of [
    course+'structure/',course+'fees/','https://cis.unimelb.edu.au/study/research',
    'https://online.unimelb.edu.au/online-courses/master-artificial-intelligence',
    'https://online.unimelb.edu.au/online-courses/master-cyber-security',
   ])supportingSources.add(url);
  }
  if(p.school==='Singapore Management University'){
   for(const path of ['/mscomputing','/phd','/engd','/mphil-is'])supportingSources.add('https://computing.smu.edu.sg'+path);
  }
  if(p.id.startsWith('nus-phd-'))supportingSources.add('https://www.comp.nus.edu.sg/graduate/');
  if(p.id==='ntu-msc-blockchain-2027')supportingSources.add('https://www.ntu.edu.sg/admissions/graduate/cwadmissionguide');
  if(p.school==='Macao Polytechnic University'){
   for(const url of [
    'https://www.mpu.edu.mo/admission_local/en/fees_scholarships_grants.html',
    'https://www.mpu.edu.mo/admission_overseas/zh/fees_scholarships.html',
   ])supportingSources.add(url);
   const catalogueSources=await readFile('lib/institution-insights.ts','utf8');
   const line=catalogueSources.split('\n').find(line=>line.startsWith(' "Macao Polytechnic University":'));
   for(const row of JSON.parse(line.slice(line.indexOf('['),-1))){
    if(row.title===p.name+' · 项目说明')supportingSources.add(row.url);
   }
  }
  if(p.school==='City University of Macau'){
   for(const url of [
    'https://ado.cityu.edu.mo/page-73',
    'https://ado.cityu.edu.mo/uploads/userfiles/2027%E5%B9%B4%E5%86%85%E5%9C%B0%E7%A0%94%E7%A9%B6%E7%94%9F%E6%8B%9B%E7%94%9F%E7%AE%80%E7%AB%A0202611%E7%89%88.pdf#page=5',
    ...[4,6].map(page=>`https://ado.cityu.edu.mo/uploads/userfiles/2027%E5%AD%B8%E5%B9%B4%E6%9C%AC%E5%9C%B0%E6%8B%9B%E7%94%9F%E7%B0%A1%E7%AB%A0202611%E7%89%88.pdf#page=${page}`),
   ])supportingSources.add(url);
  }
  assert.ok(r.source_urls.some(url=>primarySources.includes(url)));
  for(const url of r.source_urls){
   assert.equal(new URL(url).protocol,'https:');
   assert.ok(primarySources.includes(url)||supportingSources.has(url));
  }
 }
 const cmu=programs.find(p=>p.id==='cmu-mscs-fall2027');
 assert.match(cmu.requirements,/2026年12月9日美国东部时间 15:00/);assert.match(cmu.requirements,/2028 年秋季入学/);assert.match(cmu.requirements,/GRE 为强烈建议/);
 assert.match(cmu.cost,/US\$80.*11月18日之后 US\$100/);assert.match(cmu.cost,/学费金额待核实/);
});
test('new US records distinguish dated intakes and unversioned recurring deadlines',()=>{
 const purdue=programs.find(p=>p.id==='purdue-mscs-fall2027');assert.equal(purdue.deadline,'2026-12-01');assert.match(purdue.intake,/2027年秋季.*West Lafayette/);
 const ids=['illinois-mscs-overview','illinois-mcs-urbana-overview','cornell-meng-ithaca-fall2027','utaustin-mscs-overview'];
 for(const id of ids){const p=programs.find(p=>p.id===id);assert.ok(p);assert.equal(p.deadline,null);assert.match(p.deadline_note,/未.*年份/);assert.match(p.cost,/待核实/);assert.equal(new URL(p.deadline_url).protocol,'https:')}
 assert.match(programs.find(p=>p.id==='illinois-mcs-urbana-overview').requirements,/不包括 Chicago、Online/);
 const ucla=programs.find(p=>p.id==='ucla-mscs-overview');
 assert.equal(ucla.deadline,'2026-12-15');assert.match(ucla.deadline_note,/2026年12月15日/);assert.match(ucla.cost,/待核实/);
});
test('UK 2027 records preserve stages, fee categories and conversion background',()=>{
 const man=programs.find(p=>p.id==='manchester-acs-2027'),bri=programs.find(p=>p.id==='bristol-human-ai-conversion-2027');
 assert.deepEqual(man.key_dates.map(d=>d.date),['2026-11-06','2027-01-01','2027-02-26','2027-05-21']);assert.match(man.deadline_note,/第四轮.*余位/);
 assert.match(man.cost,/2027.*国际生 £41,400.*英国本地生 £17,600/);
 assert.equal(bri.deadline,'2027-08-12');assert.match(bri.deadline_note,/海外申请者/);assert.match(bri.requirements,/非计算机背景/);
 assert.match(bri.cost,/Overseas £35,300.*Home £19,100/);assert.equal(bri.key_dates[1].date,'2027-09-09');
});


test('TJU masters entries keep historical intake and do not reuse doctoral or assessment dates',()=>{
 const rows=programs.filter(p=>p.id.startsWith('tju-cs-recommend-2027-'));assert.equal(rows.length,2);
 for(const p of rows){assert.equal(p.degree,'硕士');assert.equal(p.deadline,null);assert.equal(p.cost,'待核实');assert.match(p.name,/历史通知/);assert.match(p.intake,/2027.*历史批次/);assert.match(p.deadline_note,/9月15日为直博/);assert.match(p.requirements,/2026-10-20.*历史批次/);assert.equal(new URL(p.deadline_url).hostname,'cs.tju.edu.cn')}
 assert.ok(rows.some(p=>p.name.includes('085400')));assert.ok(rows.some(p=>p.name.includes('081200')));
});


test('Imperial 2027 entries keep course backgrounds, fee status and non-business application rounds distinct',()=>{
 for(const id of ['imperial-computing-aiml-2027','imperial-ai-conversion-2027']){
  const p=programs.find(p=>p.id===id);assert.equal(p.school,'Imperial College London');assert.equal(p.deadline,'2027-04-28');assert.match(p.cost,/2027.*Overseas £48,300.*Home £25,850/);assert.match(p.cost,/每份申请，不按课程数/);assert.deepEqual(p.key_dates.map(d=>d.date),['2027-01-06','2027-03-10','2027-04-28']);assert.match(p.deadline_note,/英国当地时间23:59/);assert.match(p.deadline_note,/第1轮仅限商学院/);
 }
 assert.match(programs.find(p=>p.id==='imperial-ai-conversion-2027').requirements,/计算机教育背景较少或没有/);assert.match(programs.find(p=>p.id==='imperial-computing-aiml-2027').requirements,/较多计算机内容/);
});
test('Edinburgh keeps tuition unresolved and distinguishes application deadline from document window and deposit',()=>{
 const p=programs.find(p=>p.id==='edinburgh-ai-fulltime-2027');assert.equal(p.school,'University of Edinburgh');assert.equal(p.deadline,'2027-03-30');assert.match(p.intake,/2027年9月13日.*一年全日制/);assert.match(p.deadline_note,/28天/);assert.match(p.requirements,/不能将补件时限当成延长截止/);assert.match(p.cost,/学费金额待核实/);assert.match(p.cost,/申请费为零/);assert.match(p.cost,/£1,500.*抵扣学费/);assert.match(p.cost_url,/year=2027/);
});

test('HKUST fees and rounds match their study modes and NTU keeps CCDS timelines distinct',()=>{
 const entries=programs.filter(p=>p.id.startsWith('hkust-msc-'));
 assert.equal(entries.length,3);
 for(const p of entries){
  assert.equal(p.region,'港澳台');
  assert.deepEqual(p.study_modes,['全日制','非全日制']);
  assert.deepEqual(p.key_dates.map(d=>d.date),['2026-12-01','2027-03-01']);
  assert.equal(p.deadline,'2027-03-01');
  assert.match(p.cost,/申请费另计 HK\$600/);
 }
 assert.match(entries.find(p=>p.id.includes('-bdt-')).cost,/全日制 HK\$350,000、非全日制 HK\$290,000/);
 const ntu=programs.find(p=>p.id==='ntu-msc-ai-ay2027');
 assert.equal(ntu.deadline,'2027-03-31');
 assert.match(ntu.cost,/S\$65,748\.80.*GST/);
 assert.match(ntu.cost,/押金，金额抵扣首期账单/);
});

test('HKU 2027 materials preserve different deadlines, fee approval and stream modes',()=>{
 const entries=programs.filter(p=>p.school==='University of Hong Kong');
 assert.equal(entries.length,5);
 for(const p of entries){
  assert.equal(p.region,'港澳台');
  assert.equal(p.is_demo,false);
  assert.equal(p.deadline,p.key_dates[1].date);
  assert.ok(p.key_dates.every(d=>d.note==='香港时间中午 12:00'));
 }
 const ai=entries.find(p=>p.id==='hku-msc-ai-fall2027');
 assert.deepEqual(ai.key_dates.map(d=>d.date),['2026-11-16','2027-02-01']);
 assert.deepEqual(ai.study_modes,['全日制']);
 assert.match(ai.cost,/HK\$420,000，待校方批准/);
 const cs=entries.find(p=>p.id==='hku-msc-cs-fall2027');
 assert.deepEqual(cs.key_dates.map(d=>d.date),['2026-12-01','2027-04-30']);
 assert.equal(cs.directions.length,9);
 assert.deepEqual(cs.directions.filter(d=>d.name==='人工智能与去中心化技术').map(d=>d.study_mode),['全日制']);
 const data=entries.find(p=>p.id==='hku-mdasc-fall2027');
 assert.match(data.cost,/本地生 HK\$339,000、非本地生 HK\$369,000/);
});

test('CUHK 2027 entries keep taught deadlines and research schedules distinct',()=>{
 const selected=programs.filter(p=>p.school==='Chinese University of Hong Kong');
 assert.equal(selected.length,7);
 assert.equal(selected.filter(p=>p.id.startsWith('cuhk-msc-')).length,5);
 for(const p of selected)assert.equal(p.deadline,p.key_dates.at(-1).date);
 const cs=selected.find(p=>p.id==='cuhk-msc-cs-2027');
 assert.equal(cs.deadline,'2027-01-31');
 assert.match(cs.cost,/全日制 HK\$300,000，非全日制 HK\$260,000，待校方批准/);
 const ai=selected.find(p=>p.id==='cuhk-msc-ai-2027');
 assert.deepEqual(ai.key_dates.map(d=>d.date),['2026-10-02','2026-11-06','2026-12-31','2027-02-28']);
 const research=selected.filter(p=>p.id.startsWith('cuhk-cse-'));
 assert.deepEqual(research.map(p=>p.degree),['硕士','博士']);
 for(const p of research){
  assert.deepEqual(p.key_dates.map(d=>d.date),['2026-12-01','2027-03-31']);
  assert.match(p.deadline_note,/补录轮视名额开放/);
  assert.match(p.cost,/HK\$49,500／年/);
  assert.match(p.requirements_url,/regular-admission/);
 }
});

test('CityUHK uses local time for taught deadlines and preserves fee units and intake',()=>{
 const selected=programs.filter(p=>p.school==='City University of Hong Kong');
 assert.equal(selected.length,9);
 const taught=selected.filter(p=>p.id.startsWith('cityu-p'));
 assert.equal(taught.length,6);
 for(const p of taught)assert.match(p.deadline_note,/香港时间 23:59/);
 const cyber=selected.find(p=>p.id==='cityu-p91-2027');
 assert.equal(cyber.deadline,'2027-05-31');
 assert.match(cyber.cost,/本地生 HK\$11,300／学分，非本地生 HK\$12,800／学分/);
 const cie=selected.find(p=>p.id==='cityu-p59-2027');
 assert.equal(cie.deadline,'2027-02-28');
 assert.match(cie.cost,/HK\$279,000.*HK\$418,500/);
 for(const p of selected.filter(p=>!p.cost_url))assert.match(p.cost,/2027\/28.*待核实/);
 for(const p of selected.filter(p=>!p.id.startsWith('cityu-p'))){
  assert.equal(p.deadline,'2026-12-01');
  assert.match(p.deadline_note,/主轮截止；学校全年接收申请/);
 }
});

test('PolyU separates application deadlines and fees by research or taught intake',()=>{
 const rows=programs.filter(p=>p.school==='Hong Kong Polytechnic University');
 assert.equal(rows.length,12);
 const taught=rows.filter(p=>/^polyu-\d/.test(p.id));
 assert.equal(taught.length,8);
 for(const p of taught){
  assert.equal(p.deadline,'2027-02-25');
  assert.match(p.deadline_note,/主轮/);
  assert.match(p.cost,/学分.*免学费/);
 }
 const genai=taught.find(p=>p.id==='polyu-62002-2027');
 assert.match(genai.requirements,/待校方批准/);
 assert.match(genai.cost,/HK\$14,200／学分/);
 for(const p of rows.filter(p=>!taught.includes(p))){
  assert.equal(p.deadline,'2027-05-31');
  assert.match(p.deadline_note,/常规申请/);
  assert.match(p.cost,/无助学金 HK\$99,000.*有助学金或非全日制 HK\$49,500/);
 }
});

test('HKBU honours separate applicant deadlines and surfaces the finance date conflict',()=>{
 const entries=programs.filter(p=>p.school==='Hong Kong Baptist University');
 assert.equal(entries.length,8);
 const aidm=entries.find(p=>p.id==='hkbu-aidm-2027');
 assert.equal(aidm.deadline,'2027-06-07');
 assert.ok(aidm.key_dates.some(d=>d.label==='本地申请截止'&&d.date==='2027-07-23'));
 const finance=entries.find(p=>p.id==='hkbu-fintech-2027');
 assert.equal(finance.deadline,'2027-02-28');
 assert.match(finance.deadline_note,/项目简介另列较晚日期/);
 assert.ok(finance.key_dates.some(d=>d.label==='项目简介另列非本地日期'&&d.date==='2027-06-07'));
 const phd=entries.find(p=>p.id==='hkbu-cs-phd-2027');
 assert.equal(phd.deadline,'2027-04-15');
 assert.match(phd.cost,/资助全日制 HK\$49,500；自资全日制 HK\$99,000；非全日制 HK\$49,500/);
});

test('Lingnan keeps the spring and fall figures, conditional fees, and research rounds separate',()=>{
 const rows=programs.filter(p=>p.school==='Lingnan University');
 assert.equal(rows.length,12);
 for(const key of ['aais','idai']){
  const spring=rows.find(p=>p.id===`lingnan-${key}-jan2027`);
  const fall=rows.find(p=>p.id===`lingnan-${key}-sep2027`);
  assert.equal(spring.deadline,'2026-11-30');
  assert.match(spring.cost,/HK\$289,000/);
  assert.equal(fall.deadline,'2027-06-30');
  assert.deepEqual(fall.key_dates.map(d=>d.date),['2027-04-30','2027-06-30']);
  assert.match(fall.cost,/HK\$293,000/);
 }
 const dais=rows.find(p=>p.id==='lingnan-dais-sep2027');
 assert.match(dais.cost,/未注明适用批次/);
 const phd=rows.find(p=>p.id==='lingnan-ds-phd-2027');
 assert.equal(phd.deadline,'2027-01-15');
 assert.deepEqual(phd.key_dates.map(d=>d.date),['2026-12-01','2027-01-15','2027-04-30','2027-08-31']);
 assert.match(phd.key_dates[0].note,/12:00.*23:59/);
});

test('EdUHK retains program-specific dates and limits of the general timetable',()=>{
 const rows=programs.filter(p=>p.school==='Education University of Hong Kong');
 assert.equal(rows.length,8);
 const entry=key=>rows.find(p=>p.id==='eduhk-'+key+'-2027');
 const language=entry('ai-language-learning');
 assert.equal(language.deadline,'2027-01-04');
 assert.match(language.deadline_note,/本地及非本地同日/);
 assert.match(language.cost,/HK\$250,000.*暂定/);
 const ai=entry('ai-edtech-emi');
 assert.match(ai.cost,/HK\$230,500/);
 assert.match(ai.deadline_note,/校方授课型主轮参考/);
 assert.equal(ai.key_dates.find(x=>x.label.includes('非本地生')).date,'2027-05-10');
 for(const degree of ['mphil','phd']){
  const p=entry(degree);
  assert.equal(p.deadline,'2026-12-01');
  assert.match(p.cost,/2027\/28 学费待核实.*2026\/27/);
 }
 assert.ok(!rows.some(p=>/cyber|cllt|aiiv|ai-edtech-cmi/.test(p.id)));
});

test('University of Macau uses current mainland application windows, programmes and published fee status',()=>{
 const rows=programs.filter(p=>p.school==='University of Macau');
 assert.equal(rows.length,18);
 assert.equal(rows.filter(p=>p.id.startsWith('um-msc-ds-')).length,8);
 const entry=id=>rows.find(p=>p.id===id);
 const cs=entry('um-msc-cs-2027');
 assert.match(cs.requirements,/MSCICCOS.*三学年.*横琴/);
 assert.equal(cs.deadline,'2027-04-30');
 assert.equal(cs.key_dates.find(x=>x.label.includes('第一阶段')).date,'2026-10-23');
 assert.equal(cs.key_dates.find(x=>x.label.includes('第一期')).date,'2026-12-03');
 for(const p of rows)assert.match(p.cost,/2027\/28 学费待公布/);
 assert.match(cs.cost,/MOP 250 或 HKD 250/);
 assert.equal(entry('um-phd-cs-first-2027').deadline,'2027-04-30');
 assert.equal(entry('um-phd-cs-second-2027').deadline,'2027-07-30');
 assert.match(entry('um-phd-cs-second-2027').requirements,/按第二学期安排复核/);
});

test('MUST distinguishes first-year tuition by residency and dates by admission channel',()=>{
 const rows=programs.filter(p=>p.school==='Macau University of Science and Technology');
 assert.equal(rows.length,12);
 assert.ok(rows.every(p=>p.deadline==='2027-03-31'&&p.deadline_note.includes('北京时间 18:00')));
 assert.ok(rows.every(p=>p.key_dates.some(d=>d.date==='2026-10-15'&&/推免/.test(d.label))));
 assert.ok(rows.every(p=>p.key_dates.some(d=>d.date==='2026-11-16'&&/首轮/.test(d.label))));
 assert.ok(rows.every(p=>p.cost.includes('首年')&&p.cost.includes('MOP')&&p.cost.includes('HKD')));
 const ai=rows.find(p=>p.id==='must-msc-ai-2027');
 assert.match(ai.cost,/MOP 77,000，非澳门居民 HKD 125,500/);
 const networks=rows.find(p=>p.id==='must-phd-networks-2027');
 assert.match(networks.cost,/MOP 80,000，非澳门居民 HKD 116,000/);
 assert.ok(rows.find(p=>p.id==='must-msc-it-2027').directions.some(d=>d.name==='通讯工程'));
});

test('Macau CityU retains annual costs, full-time application dates and mainland qualifications',()=>{
 const school=programs.filter(p=>p.school==='City University of Macau');
 assert.equal(school.length,7);
 assert.ok(school.every(p=>p.deadline==='2027-04-30'&&p.study_modes.includes('全日制')));
 for(const p of school.filter(p=>p.degree==='硕士')){
  assert.match(p.cost,/每学年学费.*澳门本地生 MOP 42,000.*报名费 HKD 500/);
  assert.match(p.requirements,/应届本科生报考不受考研限制.*往届本科生.*国家 A 类线/);
 }
 for(const p of school.filter(p=>p.degree==='博士')){
  assert.match(p.cost,/非澳门本地生 HKD 105,000，澳门本地生 MOP 50,000/);
  assert.match(p.requirements,/硕士学历/);
 }
 const it=school.find(p=>p.id==='cityum-msc-cs-2027');
 assert.match(it.cost,/非澳门本地生 HKD 125,000/);
 assert.ok(it.directions.some(x=>x.name==='信息安全'));
 assert.match(school.find(p=>p.id==='cityum-msc-fintech-2027').cost,/HKD 120,000/);
});

test('MPU keeps doctoral and masters intake dates, fee categories and route-specific qualifications distinct',()=>{
 const school=programs.filter(p=>p.school==='Macao Polytechnic University');
 assert.equal(school.length,8);
 assert.equal(school.filter(p=>p.degree==='硕士').length,4);
 for(const p of school){
  const masters=p.degree==='硕士';
  assert.equal(p.deadline,'2027-05-15');
  assert.deepEqual(p.key_dates.map(d=>d.date),['2026-10-15','2027-05-15']);
  assert.deepEqual(p.study_modes,['全日制']);
  assert.match(p.intake,masters?/2027年8月/:/2027年9月/);
  assert.match(p.cost,masters?/全程学费.*170,000.*94,000.*190,000/:/全程学费.*145,500.*120,000.*195,000/);
  assert.equal(/国家一区分数线/.test(p.requirements),masters);
 }
 assert.match(school.find(p=>p.id==='mpu-phd-cat-2027').requirements,/英文研究计划书/);
 assert.match(school.find(p=>p.id==='mpu-msc-fda-2027').requirements,/学科门类或专业/);
});

test('NTU keeps its research calendar, coursework variants and conflicting blockchain deadlines visible',()=>{
 const ntu=programs.filter(row=>row.school==='Nanyang Technological University');
 assert.equal(ntu.length,9);
 for(const key of ['ntu-meng-computing-2027','ntu-phd-computing-2027']){
  const p=ntu.find(x=>x.id===key);
  assert.equal(p.deadline,'2027-01-31');
  assert.match(p.intake,/研究型/);
  assert.match(p.cost,/学费.*待确认/);
 }
 const ai=ntu.find(x=>x.id==='ntu-mcomp-applied-ai-2027');
 assert.deepEqual(ai.study_modes,['全日制']);
 assert.match(ai.cost,/68,016\.00/);
 assert.match(ai.deadline_note,/11 月批次.*05-31/);
 const cyber=ntu.filter(x=>x.name.startsWith('网络安全理学硕士'));
 assert.equal(cyber.length,2);
 assert.notEqual(cyber[0].cost,cyber[1].cost);
 const chain=ntu.find(x=>x.id==='ntu-msc-blockchain-2027');
 assert.equal(chain.deadline,'2027-02-26');
 assert.match(chain.deadline_note,/3 月 31 日.*差异/);
 assert.match(chain.cost,/未标入学年份/);
});

test('NUS separates August coursework, December PhD dates and closed executive admission',()=>{
 const nus=programs.filter(x=>x.school==='National University of Singapore');
 assert.equal(nus.length,10);
 assert.equal(nus.filter(x=>x.deadline==='2027-01-31').length,7);
 for(const p of nus.filter(x=>x.degree==='博士')){
  assert.equal(p.deadline,'2026-12-15');
  assert.deepEqual(p.study_modes,['全日制']);
  assert.match(p.requirements,/两封推荐信.*GRE 为建议提交/);
  assert.match(p.cost,/S\$50.*学费.*待核实/);
 }
 const specialties=nus.filter(x=>/^nus-mcomp-(cs|is|infosec)-/.test(x.id));
 assert.equal(new Set(specialties.map(x=>x.requirements_url)).size,3);
 assert.ok(specialties.every(x=>x.cost.includes('69,215')&&x.cost.includes('40 Units')));
 assert.notEqual(nus.find(x=>x.id==='nus-mcomp-ai-2027').deadline_url,specialties[0].deadline_url);
 const ba=nus.find(x=>x.id==='nus-msc-business-analytics-2027');
 assert.deepEqual(ba.key_dates.map(x=>x.date),['2026-10-05','2026-12-15','2027-01-31']);
 assert.match(ba.key_dates[1].label,/奖学金/);
 const exec=nus.find(x=>x.id==='nus-exec-ai-dt-2027');
 assert.equal(exec.deadline,null);
 assert.match(exec.deadline_note,/已关闭/);
});

test('SMU preserves intake-specific application dates, fee changes and uncertain openings',()=>{
 const smu=programs.filter(p=>p.school==='Singapore Management University');
 assert.equal(smu.length,8);
 const find=id=>smu.find(p=>p.id==='smu-'+id);
 const jan=find('mitb-jan2027'), aug=find('mitb-aug2027');
 assert.equal(jan.deadline,'2026-11-30');
 assert.match(jan.deadline_note,/延期/);
 assert.match(jan.cost,/10,000.*注册费/);
 assert.equal(aug.deadline,'2027-05-31');
 assert.match(aug.cost,/8,000.*480.*未含 GST/);
 assert.equal(new Set(aug.directions.map(x=>x.code)).size,5);
 const msc=find('msc-computing-aug2027');
 assert.equal(msc.deadline,'2027-04-30');
 assert.match(msc.cost,/21,800/);
 assert.equal(new Set(msc.directions.map(x=>x.code)).size,3);
 assert.ok(msc.directions.filter(x=>x.study_mode==='非全日制').every(x=>x.note.includes('特殊情况')));
 assert.equal(find('msc-computing-jan2028').deadline,'2027-09-30');
 for(const id of ['phd-cs-2027','phd-is-2027']){
  assert.equal(find(id).deadline,'2027-01-31');
  assert.match(find(id).cost,/2027\/28 学年费用待核实.*AY2026/);
 }
 assert.equal(find('mphil-is-overview').deadline,null);
 assert.match(find('mphil-is-overview').deadline_note,/2021.*待核实/);
 const engd=find('engd-overview');
 assert.equal(engd.deadline,null);
 assert.match(engd.cost,/AY2027 起押金 S\$10,000/);
});

test('SUTD distinguishes current, closed, transitional, and residency-restricted applications',()=>{
 const sutd=programs.filter(p=>p.school==='Singapore University of Technology and Design');
 assert.equal(sutd.length,15);
 const get=id=>sutd.find(x=>x.id==='sutd-'+id);
 const masters=sutd.filter(x=>x.id.startsWith('sutd-mtd-'));
 assert.equal(masters.length,9);
 assert.ok(masters.every(p=>p.deadline==='2027-05-31'&&p.verified_at==='2026-11-23'));
 assert.deepEqual(get('mtd-ai-2027').study_modes,['全日制']);
 assert.match(get('mtd-cyber-2027').cost,/27,250.*独立有效准证/);
 assert.match(get('mtd-edu-2027').requirements,/中英双语/);
 for(const id of ['phd-istd-2027','engd-2027']){
  assert.equal(get(id).deadline,'2027-03-31');
  assert.equal(get(id).key_dates[0].date,'2026-11-23');
 }
 assert.match(get('engd-2027').requirements,/仅新加坡公民和永久居民/);
 assert.match(get('phd-istd-2027').cost,/2027 年新生学费待核实.*AY2026/);
 const closed=get('meng-interdisciplinary-closed');
 assert.equal(closed.deadline,null);
 assert.match(closed.deadline_note,/停止招收新申请并并入设计创新工程硕士/);
 assert.equal(get('meng-innovation-overview').deadline,null);
});
test('Sydney distinguishes university-wide dates, indicative fees and research scholarships',async()=>{
 const rows=programs.filter(p=>p.school==='University of Sydney');assert.equal(rows.length,7);
 assert.ok(rows.every(p=>p.deadline===null&&!p.is_demo&&p.verified_at==='2026-11-23'));
 const standard=rows.find(p=>p.id==='sydney-mcs-overview');
 const advanced=rows.find(p=>p.id==='sydney-mcs-advanced-2027');
 assert.equal(standard.requirements_url,advanced.requirements_url);
 assert.match(standard.cost,/60,800–64,800.*参考区间.*待核实/);
 assert.match(standard.deadline_note,/2026.*12.*1/);
 for(const research of rows.filter(p=>/sydney-(mphil|phd)/.test(p.id))){
  assert.match(research.deadline_note,/RTP.*2026.*12.*18/);
  assert.match(research.cost,/61,300.*参考费率/);
 }
 const faculty=JSON.parse(await readFile('data/sydney-cs-faculty.json','utf8'));
 assert.equal(faculty.entries.length,19);
 assert.ok(faculty.entries.every(person=>new URL(person.profile_url).hostname==='profiles.sydney.edu.au'));
});
test('2026-12-22 additions keep only fields written on the opened pages',()=>{
 const gatech=programs.find(p=>p.id==='gatech-mscs');
 assert.equal(gatech.deadline,null);assert.match(gatech.deadline_note,/2 月 1 日/);assert.match(gatech.deadline_note,/没有写入学年份/);assert.equal(gatech.cost,'待核实');
 const toronto=programs.find(p=>p.id==='uoft-msc-cs');
 assert.equal(toronto.deadline,'2026-12-01');assert.match(toronto.requirements,/国际申请者不被考虑/);
 const tum=programs.find(p=>p.id==='tum-msc-informatics');
 assert.equal(tum.deadline,null);assert.match(tum.deadline_note,/没有写适用年份/);assert.match(tum.cost,/没有写出具体金额/);
 const sdu=programs.filter(p=>p.id==='sdu-cs-academic-master'||p.id==='sdu-cs-professional-master');
 assert.equal(sdu.length,2);assert.ok(sdu.every(p=>p.deadline===null&&p.cost==='待核实'));
});
test('2026-12-25 additions keep only fields written on the opened pages',()=>{
 const whu=programs.filter(p=>p.id.startsWith('whu-cs-recommend-2027-'));
 assert.equal(whu.length,6);
 assert.ok(whu.every(p=>p.school==='武汉大学'&&p.cost==='待核实'&&p.verified_at==='2026-12-25'&&p.deadline===null));
 assert.equal(programs.find(p=>p.id==='whu-cs-recommend-2027-081200').degree,'硕士');
 assert.equal(programs.find(p=>p.id==='whu-cs-recommend-2027-140500').degree,'博士');
 assert.match(programs.find(p=>p.id==='whu-cs-recommend-2027-081200').requirements,/约101人/);
 const fudan=programs.find(p=>p.id==='fudan-cs-recommend-2027-round3-085400');
 assert.equal(fudan.deadline,'2026-10-12');assert.match(fudan.deadline_note,/上午9:00/);assert.equal(fudan.directions.length,4);
 assert.match(fudan.requirements,/第三轮/);
 const thu=programs.filter(p=>p.id.startsWith('thu-')&&p.id.includes('-recommend-2027-'));
 assert.equal(thu.length,4);assert.ok(thu.every(p=>p.deadline===null&&p.cost==='待核实'));
 assert.ok(programs.find(p=>p.id==='thu-cs-recommend-2027-085400').directions.some(d=>d.name==='计算机科学与技术专业硕士'));
 assert.match(programs.find(p=>p.id==='thu-cs-recommend-2027-085400').requirements,/工程硕博士培养改革专项/);
 assert.ok(programs.find(p=>p.id==='thu-cs-recommend-2027-085400').directions.some(d=>d.name==='工程硕博士培养改革专项'));
 assert.ok(!programs.find(p=>p.id==='thu-iiis-recommend-2027-085400').directions.some(d=>d.name==='工程硕博士培养改革专项'));
 assert.ok(programs.find(p=>p.id==='thu-software-recommend-2027-085405').directions.some(d=>d.name==='智能软件工程（专业学位）'));
});
test('2026-12-25 Hunan and Xiamen additions keep only fields written on the opened pages',()=>{
 const hnu=programs.filter(p=>p.id.startsWith('hnu-cs-recommend-2027-'));
 assert.equal(hnu.length,6);
 assert.ok(hnu.every(p=>p.school==='湖南大学'&&p.cost==='待核实'&&p.deadline===null&&p.verified_at==='2026-12-25'));
 assert.equal(programs.find(p=>p.id==='hnu-cs-recommend-2027-推免-081200').degree,'硕士');
 assert.equal(programs.find(p=>p.id==='hnu-cs-recommend-2027-直博-085400').degree,'博士');
 assert.ok(programs.find(p=>p.id==='hnu-cs-recommend-2027-推免-085400').directions.some(d=>d.name==='计算机技术'));
 assert.match(programs.find(p=>p.id==='hnu-cs-recommend-2027-推免-081200').deadline_note,/推免招生专业目录/);
 const xmu=programs.filter(p=>p.id.startsWith('xmu-informatics-hmt-2027-'));
 assert.equal(xmu.length,13);
 assert.ok(xmu.every(p=>p.school==='厦门大学'&&p.deadline===null&&/港澳台/.test(p.intake)&&/不是内地推免/.test(p.requirements)));
 assert.ok(xmu.some(p=>p.name.includes('人工智能')&&p.degree==='硕士'));
});
test('2026-12-30 additions keep only fields written on the opened pages',()=>{
 const bit=programs.filter(p=>p.id.startsWith('bit-cs-recommend-2027-'));
 assert.equal(bit.length,2);
 assert.ok(bit.every(p=>p.school==='北京理工大学'&&p.cost==='待核实'&&p.deadline==='2026-09-19'&&p.verified_at==='2026-12-30'));
 assert.ok(bit.some(p=>p.name.includes('软件工程')));
 assert.ok(bit.every(p=>/没有列出专业代码/.test(p.requirements)));
 const csu=programs.filter(p=>p.id.startsWith('csu-cs-recommend-2027-'));
 assert.equal(csu.length,2);
 assert.ok(csu.every(p=>p.school==='中南大学'&&p.deadline==='2026-09-10'&&p.cost==='待核实'));
 const nwpu=programs.filter(p=>p.id.startsWith('nwpu-cs-phd-2027-'));
 assert.equal(nwpu.length,4);
 assert.ok(nwpu.every(p=>p.degree==='博士'&&p.deadline===null&&p.cost==='待核实'));
 const waterloo=programs.find(p=>p.id==='waterloo-mmath-cs');
 assert.equal(waterloo.deadline,null);assert.match(waterloo.deadline_note,/没有写适用年份/);assert.match(waterloo.requirements,/78%/);
 const eth=programs.find(p=>p.id==='eth-msc-computer-science');
 assert.equal(eth.deadline,'2026-11-30');assert.match(eth.deadline_note,/11:59 CET/);assert.match(eth.cost,/待核实/);
 const columbia=programs.find(p=>p.id==='columbia-cs-ms');
 assert.equal(columbia.deadline,null);assert.match(columbia.deadline_note,/没有写适用年份/);
 const imperial=programs.find(p=>p.id==='imperial-computing-msc-2027');
 assert.equal(imperial.deadline,'2027-04-28');assert.match(imperial.requirements,/不含大量计算内容/);assert.match(imperial.cost,/Overseas £48,300/);
});
test('2026-12-30 catalog and overseas additions keep only fields written on the opened pages',()=>{
 const cqu=programs.filter(p=>p.id.startsWith('cqu-cs-catalog-2027-')||p.id.startsWith('cqu-sse-catalog-2027-'));
 assert.equal(cqu.length,4);
 assert.ok(cqu.every(p=>p.school==='重庆大学'&&p.cost==='待核实'&&p.deadline===null&&p.verified_at==='2026-12-30'));
 assert.ok(cqu.some(p=>p.name.includes('085404')));
 const neu=programs.filter(p=>p.id.startsWith('neu-cs-catalog-2027-')||p.id.startsWith('neu-sse-catalog-2027-'));
 assert.equal(neu.length,6);
 assert.ok(neu.every(p=>p.school==='东北大学'&&p.deadline===null&&p.cost==='待核实'));
 const kcl=programs.find(p=>p.id==='kcl-advanced-computing-msc-2027');
 assert.equal(kcl.deadline,null);assert.match(kcl.cost,/£42,900/);assert.match(kcl.deadline_note,/没有把月份写成具体日期/);
 const tudelft=programs.find(p=>p.id==='tudelft-msc-computer-science');
 assert.equal(tudelft.deadline,null);assert.match(tudelft.deadline_note,/没有写适用年份/);
 const nyu=programs.find(p=>p.id==='nyu-mscs');
 assert.equal(nyu.deadline,null);assert.match(nyu.deadline_note,/没有写适用年份/);
 const ucsd=programs.find(p=>p.id==='ucsd-ms-cs-fall2027');
 assert.equal(ucsd.deadline,'2026-12-16');assert.match(ucsd.deadline_note,/11:59 PST/);
 const upenn=programs.find(p=>p.id==='upenn-mse-cis');
 assert.equal(upenn.deadline,'2027-02-01');assert.match(upenn.intake,/Fall 2027/);
 const brown=programs.find(p=>p.id==='brown-scm-cs');
 assert.equal(brown.deadline,null);assert.match(brown.deadline_note,/没有写适用年份/);
});
test('Cambridge programmes use only dates and degree names read from the department pages',()=>{
 const mphil=programs.find(p=>p.id==='cambridge-mphil-acs-2027');
 const phd=programs.find(p=>p.id==='cambridge-phd-cs');
 assert.equal(mphil.school,'University of Cambridge');
 assert.equal(mphil.degree,'硕士');
 assert.equal(mphil.deadline,'2027-02-25');
 assert.equal(mphil.verified_at,'2026-12-14');
 assert.match(mphil.cost,/待核实/);
 assert.match(mphil.requirements,/CSM3/);
 assert.equal(mphil.deadline_url,'https://www.cst.cam.ac.uk/admissions/acs/');
 assert.deepEqual(mphil.key_dates.map(d=>d.date),['2026-09-09','2026-10-15','2026-12-08','2027-02-25','2027-09-08','2028-02-25']);
 assert.equal(phd.degree,'博士');
 assert.equal(phd.deadline,null);
 assert.deepEqual(phd.study_modes,['全日制','非全日制']);
 assert.equal(phd.deadline_url,'https://www.cst.cam.ac.uk/admissions/phd/');
 assert.match(phd.cost,/待核实/);
 assert.equal(phd.verified_at,'2026-12-14');
});
test('2026-12-30 mentor-round overseas additions keep only fields written on the opened pages',()=>{
 const man=programs.find(p=>p.id==='manchester-ai-msc-2027');
 assert.equal(man.deadline,'2027-05-21');assert.match(man.cost,/£41,400/);assert.deepEqual(man.key_dates.map(d=>d.date),['2026-11-06','2027-01-01','2027-02-26','2027-05-21']);
 const edin=programs.find(p=>p.id==='edinburgh-cs-msc-2027');
 assert.equal(edin.deadline,'2027-05-31');assert.match(edin.cost,/学费待核实/);assert.match(edin.intake,/2027年9月/);
 const online=programs.find(p=>p.id==='utaustin-mscs-online');
 assert.equal(online.deadline,null);assert.match(online.deadline_note,/March 15/);assert.match(online.deadline_note,/April 15/);assert.match(online.cost,/\$10,000/);assert.match(online.deadline_note,/没有写适用年份/);
 const phd=programs.find(p=>p.id==='uiuc-phd-cs');
 assert.equal(phd.degree,'博士');assert.equal(phd.deadline,null);assert.match(phd.deadline_note,/December 15/);assert.match(phd.requirements,/48/);
 const omscs=programs.find(p=>p.id==='gatech-omscs');
 assert.equal(omscs.deadline,null);assert.match(omscs.deadline_note,/March 1/);assert.match(omscs.deadline_note,/August 15/);assert.match(omscs.deadline_note,/没有写适用年份/);
 const pmp=programs.find(p=>p.id==='uw-cse-pmp');
 assert.match(pmp.requirements,/没有写 GRE/);assert.match(pmp.deadline_note,/July 1/);
});
test('2026-12-30 thin-coverage additions keep only fields written on the opened pages',()=>{
 const mcgill=programs.find(p=>p.id==='mcgill-msc-cs-thesis-fall2027');
 assert.equal(mcgill.deadline,'2026-12-15');assert.match(mcgill.deadline_note,/2027年2月15日/);assert.match(mcgill.cost,/待核实/);
 const mcgillPhd=programs.find(p=>p.id==='mcgill-phd-cs');
 assert.equal(mcgillPhd.deadline,null);assert.match(mcgillPhd.deadline_note,/没有写适用年份/);
 const berkeley=programs.find(p=>p.id==='berkeley-ms-cs-fall2027');
 assert.equal(berkeley.deadline,'2026-12-01');assert.match(berkeley.deadline_note,/8:59 pm PST/);assert.match(berkeley.requirements,/不接受 GRE/);
 const ucla=programs.find(p=>p.id==='ucla-mscs-overview');
 assert.equal(ucla.deadline,'2026-12-15');assert.match(ucla.deadline_note,/23:59/);assert.equal(ucla.verified_at,'2026-12-30');
 const uci=programs.find(p=>p.id==='uci-ms-cs');
 assert.equal(uci.deadline,null);assert.match(uci.deadline_note,/没有写年份/);assert.match(uci.requirements,/47/);
 const msml=programs.find(p=>p.id==='cmu-msml');
 assert.equal(msml.deadline,'2026-12-09');assert.match(msml.requirements,/16 个月/);assert.deepEqual(msml.key_dates.map(d=>d.date),['2026-11-18','2026-12-09']);
 const uoft=programs.find(p=>p.id==='uoft-phd-cs');
 assert.equal(uoft.deadline,'2026-12-01');assert.match(uoft.deadline_note,/已于 2026年12月1日关闭/);
 const mlmi=programs.find(p=>p.id==='cambridge-mphil-mlmi-2027');
 assert.equal(mlmi.deadline,'2026-12-08');assert.match(mlmi.cost,/待核实/);assert.match(mlmi.intake,/2027年10月1日/);
});
