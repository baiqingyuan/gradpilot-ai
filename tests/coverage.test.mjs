import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';
const code=ts.transpileModule(await readFile('lib/coverage.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const exports={};vm.runInNewContext(code,{exports});
test('published coverage counts and source links match initial snapshots',async()=>{
 const paths={'sutd-istd-faculty':'sutd-istd-faculty.json','smu-scis-faculty':'smu-scis-faculty.json','nus-computing-faculty':'nus-computing-faculty.json','ntu-ccds-faculty':'ntu-ccds-faculty.json','mpu-fas-faculty':'mpu-fas-faculty.json','cityum-fds-faculty':'cityum-fds-faculty.json','must-cse-faculty':'must-cse-faculty.json','must-cse-supervisors':'must-cse-supervisors.json','um-csc-faculty':'um-csc-faculty.json','um-aix-faculty':'um-aix-faculty.json','um-cs-phd-supervisors':'um-cs-phd-supervisors.json','eduhk-mit-faculty':'eduhk-mit-faculty.json','lingnan-sds-faculty':'lingnan-sds-faculty.json','polyu-comp-faculty':'polyu-comp-faculty.json','polyu-dsai-faculty':'polyu-dsai-faculty.json','cityu-cs-faculty':'cityu-cs-faculty.json','cityu-ds-faculty':'cityu-ds-faculty.json','cuhk-cse-faculty':'cuhk-cse-faculty.json','hku-cds-cs':'hku-cds-cs.json','hku-cds-ai':'hku-cds-ai.json','hkust-cse-regular':'hkust-cse-regular.json','sustech-cse-full-time':'sustech-cse-full-time.json',...Object.fromEntries([1515,1519,1523,1527,1685,1533].map(tree=>['npu-'+tree+'-faculty','npu-'+tree+'-faculty.json'])),'bit-cs-doctors':'bit-cs-doctors.json','bit-cs-masters':'bit-cs-masters.json','csu-computing-directory':'csu-computing-directory.json','xjtu-cs-homepages':'xjtu-cs-homepages.json','whu-cs-faculty':'whu-cs-faculty.json','dlut-cs-roster':'dlut-cs-roster.json','seu-faculty-by-research':'seu-faculty-by-research.json','jlu-cs-tenure-track':'jlu-cs-tenure-track.json',...Object.fromEntries(['js','fjs','zljs'].map(x=>['xmu-cs-'+x,'xmu-cs-'+x+'.json'])),...Object.fromEntries(['js','fjs','zljs','yjy','fyjy'].map(x=>['sdu-cs-'+x,'sdu-cs-'+x+'.json'])),'hust-cs-highlights':'hust-cs-highlights.json','nankai-cs-associate':'nankai-cs-associate.json','nankai-cs-professors':'nankai-cs-professors.json','bnu-masters':'bnu-masters-2027.json','ecnu-faculty':'ecnu-cs-faculty.json','shu-faculty':'shu-cs-faculty.json','sjtu-masters':'sjtu-masters-2027-recommend.json','cambridge-faculty':'cambridge-cs-faculty.json','buaa-faculty':'buaa-cs-faculty.json','oxford-faculty':'oxford-cs-faculty.json','nju-masters':'nju-masters-2027.json','hit-masters':'hit-masters-2027-exam.json','nju-faculty':'nju-cs-professors.json','nju-associate':'nju-cs-associate-list.json','scu-faculty':'scu-ai-faculty.json','ustc-prof':'ustc-cs-professors.json','ustc-associate':'ustc-cs-associate-professors.json'};
 for(const [key,path] of Object.entries(paths)){
  const entry=exports.sourceCoverage.find(x=>x.key===key);const data=JSON.parse(await readFile(`data/${path}`,'utf8'));
  assert.ok(entry);assert.ok(entry.scope.includes(String(data.entries.length)));assert.equal(entry.url,data.source_url);assert.equal(entry.date,data.retrieved_at.slice(0,10));
 }
});

test('Melbourne publishes a reviewed faculty subset with official profiles and topical coverage',async()=>{
 const data=JSON.parse(await readFile('data/unimelb-cis-faculty.json','utf8'));
 const row=exports.sourceCoverage.find(x=>x.key===data.source_key);
 assert.equal(row.url,data.source_url);
 assert.equal(row.date,data.retrieved_at);
 assert.match(row.method,/人工核验/);
 assert.match(row.title,/部分/);
 assert.equal(data.entries.length,34);
 assert.equal(new Set(data.entries.map(p=>p.name)).size,34);
 assert.equal(new Set(data.entries.map(p=>p.profile_url)).size,34);
 assert.ok(data.entries.every(p=>p.role&&p.direction&&p.source_group&&new URL(p.profile_url).hostname==='findanexpert.unimelb.edu.au'));
 assert.match(data.entries.find(p=>p.name==='Toby Murray').direction,/网络安全/);
 assert.match(data.entries.find(p=>p.name==='Guang Hu').direction,/大语言模型/);
});

test('EdUHK faculty snapshot records only named academic groups without claiming recruitment',async()=>{
 const data=JSON.parse(await readFile('data/eduhk-mit-faculty.json','utf8'));
 assert.equal(data.entries.length,47);
 assert.equal(new Set(data.entries.map(p=>p.name)).size,47);
 assert.equal(data.entries.filter(p=>p.direction).length,41);
 assert.ok(data.entries.every(p=>p.source_group&&p.role&&new URL(p.profile_url).hostname.endsWith('.eduhk.hk')));
 assert.match(data.entries.find(p=>p.name==='Li Wenjuan').direction,/网络安全/);
 assert.match(data.entries.find(p=>p.name==='Yang Yu').direction,/大语言模型/);
 const row=exports.sourceCoverage.find(x=>x.key===data.source_key);
 assert.match(row.method,/人工核验/);
});

test('Macau faculty and the first-semester potential supervisors retain separate sources',async()=>{
 const data=await Promise.all(['csc-faculty','aix-faculty','cs-phd-supervisors'].map(async key=>JSON.parse(await readFile(`data/um-${key}.json`,'utf8'))));
 assert.deepEqual(data.map(s=>s.entries.length),[41,18,39]);
 assert.equal(new Set(data.slice(0,2).flatMap(s=>s.entries.map(e=>e.profile_url))).size,44);
 assert.equal(data[2].source_url.split('#')[1],'page=7');
 assert.ok(data[2].entries.every(row=>row.role==='2027/28 第一学期潜在导师'));
 assert.match(data[0].entries.find(row=>row.name.includes('Hou Pong')).direction,/大语言模型/);
 assert.ok(data[2].entries.some(row=>row.profile_url===data[2].source_url));
});

test('MUST counts official research fields separately from supervisor eligibility',async()=>{
 const faculty=JSON.parse(await readFile('data/must-cse-faculty.json','utf8'));
 const supervisors=JSON.parse(await readFile('data/must-cse-supervisors.json','utf8'));
 assert.equal(faculty.entries.length,61);
 assert.equal(supervisors.entries.length,62);
 assert.equal(supervisors.entries.filter(x=>x.source_group==='官网标注可指导博士及硕士').length,51);
 assert.equal(supervisors.entries.filter(x=>x.direction).length,17);
 assert.ok(supervisors.entries.some(x=>!x.direction&&x.profile_url===supervisors.source_url));
 assert.match(faculty.entries.find(x=>x.name==='谢轩').direction,/大语言模型/);
});

test('Macau CityU published roster keeps the school locale and research coverage',async()=>{
 const roster=JSON.parse(await readFile('data/cityum-fds-faculty.json','utf8'));
 assert.equal(roster.entries.length,63);
 assert.equal(roster.entries.filter(x=>x.direction).length,15);
 assert.ok(roster.entries.every(x=>x.profile_url.startsWith(roster.source_url+'/')));
 assert.match(roster.entries.find(x=>x.name==='丁聖勇').direction,/多模态大模型/);
 const dean=roster.entries.find(x=>x.name==='朱天清');
 assert.match(dean.direction,/数据与网络安全/);
 assert.doesNotMatch(dean.direction,/差分隐私/);
});

test('MPU faculty counts individuals and attributes only published research topics',async()=>{
 const data=JSON.parse(await readFile('data/mpu-fas-faculty.json','utf8'));
 assert.equal(data.entries.length,60);
 assert.equal(new Set(data.entries.map(x=>x.name)).size,60);
 assert.equal(data.entries.filter(x=>x.direction).length,34);
 assert.ok(data.entries.every(x=>['fca.mpu.edu.mo','fca-portal.mpu.edu.mo'].includes(new URL(x.profile_url).hostname)));
 assert.match(data.entries.find(x=>x.name==='袁小晨').direction,/人工智能模型安全/);
 assert.match(data.entries.find(x=>x.name==='王雅鵬').direction,/大语言模型/);
});

test('NTU directory omits contacts and keeps LLM topics grounded in staff research interests',async()=>{
 const data=JSON.parse(await readFile('data/ntu-ccds-faculty.json','utf8'));
 assert.equal(data.entries.length,121);
 assert.equal(data.entries.filter(row=>row.direction).length,118);
 assert.equal(new Set(data.entries.map(row=>row.profile_url)).size,121);
 assert.ok(data.entries.every(row=>Object.keys(row).length===5&&new URL(row.profile_url).hostname==='dr.ntu.edu.sg'));
 assert.match(data.entries.find(row=>row.name==='Wei Lu').direction,/大语言模型.*自然语言处理/);
 assert.equal(data.entries.filter(row=>row.direction.includes('大语言模型')).length,2);
});

test('NUS publishes both academic departments and the evidenced LLM topic',async()=>{
 const snapshot=JSON.parse(await readFile('data/nus-computing-faculty.json','utf8'));
 assert.equal(snapshot.entries.length,218);
 assert.equal(snapshot.entries.filter(e=>e.direction).length,158);
 assert.deepEqual(new Set(snapshot.entries.map(e=>e.source_group)),new Set(['计算机科学系','信息系统与分析系']));
 assert.match(snapshot.entries.find(e=>e.name==='Kenji KAWAGUCHI').direction,/大语言模型.*深度学习/);
 assert.ok(snapshot.entries.every(e=>Object.keys(e).length===5&&!e.role.includes('@')));
});

test('SMU faculty keeps only official public academic fields and published directions',async()=>{
 const s=JSON.parse(await readFile('data/smu-scis-faculty.json','utf8'));
 assert.equal(s.entries.length,96);
 assert.equal(s.entries.filter(r=>r.direction).length,96);
 assert.equal(new Set(s.entries.map(r=>r.profile_url)).size,96);
 assert.match(s.entries.find(r=>r.name==='DENG Yang').direction,/大语言模型.*自然语言处理/);
 assert.ok(s.entries.every(r=>Object.keys(r).length===5&&new URL(r.profile_url).hostname==='computing.smu.edu.sg'));
});

test('SUTD faculty roster retains both filtered and unclassified people',async()=>{
 const snapshot=JSON.parse(await readFile('data/sutd-istd-faculty.json','utf8'));
 assert.equal(snapshot.entries.length,42);
 assert.equal(snapshot.entries.filter(e=>e.direction).length,41);
 assert.equal(new Set(snapshot.entries.map(e=>e.profile_url)).size,42);
 assert.ok(snapshot.entries.every(e=>new URL(e.profile_url).hostname==='www.sutd.edu.sg'&&Object.keys(e).length===5));
 assert.match(snapshot.entries.find(e=>e.name==='MASHIMA Daisuke').direction,/网络安全与安全计算/);
});
