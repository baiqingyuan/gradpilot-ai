import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';
const code=ts.transpileModule(await readFile('lib/coverage.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const exports={};vm.runInNewContext(code,{exports});
test('published coverage counts and source links match initial snapshots',async()=>{
 const paths={'eduhk-mit-faculty':'eduhk-mit-faculty.json','lingnan-sds-faculty':'lingnan-sds-faculty.json','polyu-comp-faculty':'polyu-comp-faculty.json','polyu-dsai-faculty':'polyu-dsai-faculty.json','cityu-cs-faculty':'cityu-cs-faculty.json','cityu-ds-faculty':'cityu-ds-faculty.json','cuhk-cse-faculty':'cuhk-cse-faculty.json','hku-cds-cs':'hku-cds-cs.json','hku-cds-ai':'hku-cds-ai.json','hkust-cse-regular':'hkust-cse-regular.json','sustech-cse-full-time':'sustech-cse-full-time.json',...Object.fromEntries([1515,1519,1523,1527,1685,1533].map(tree=>['npu-'+tree+'-faculty','npu-'+tree+'-faculty.json'])),'bit-cs-doctors':'bit-cs-doctors.json','bit-cs-masters':'bit-cs-masters.json','csu-computing-directory':'csu-computing-directory.json','xjtu-cs-homepages':'xjtu-cs-homepages.json','whu-cs-faculty':'whu-cs-faculty.json','dlut-cs-roster':'dlut-cs-roster.json','seu-faculty-by-research':'seu-faculty-by-research.json','jlu-cs-tenure-track':'jlu-cs-tenure-track.json',...Object.fromEntries(['js','fjs','zljs'].map(x=>['xmu-cs-'+x,'xmu-cs-'+x+'.json'])),...Object.fromEntries(['js','fjs','zljs','yjy','fyjy'].map(x=>['sdu-cs-'+x,'sdu-cs-'+x+'.json'])),'hust-cs-highlights':'hust-cs-highlights.json','nankai-cs-associate':'nankai-cs-associate.json','nankai-cs-professors':'nankai-cs-professors.json','bnu-masters':'bnu-masters-2027.json','ecnu-faculty':'ecnu-cs-faculty.json','shu-faculty':'shu-cs-faculty.json','sjtu-masters':'sjtu-masters-2027-recommend.json','cambridge-faculty':'cambridge-cs-faculty.json','buaa-faculty':'buaa-cs-faculty.json','oxford-faculty':'oxford-cs-faculty.json','nju-masters':'nju-masters-2027.json','hit-masters':'hit-masters-2027-exam.json','nju-faculty':'nju-cs-professors.json','nju-associate':'nju-cs-associate-list.json','scu-faculty':'scu-ai-faculty.json','ustc-prof':'ustc-cs-professors.json','ustc-associate':'ustc-cs-associate-professors.json'};
 for(const [key,path] of Object.entries(paths)){
  const entry=exports.sourceCoverage.find(x=>x.key===key);const data=JSON.parse(await readFile(`data/${path}`,'utf8'));
  assert.ok(entry);assert.ok(entry.scope.includes(String(data.entries.length)));assert.equal(entry.url,data.source_url);assert.equal(entry.date,data.retrieved_at.slice(0,10));
 }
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
