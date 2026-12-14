import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
async function load(path){let code=ts.transpileModule(await readFile(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;if(path==='lib/relevance.ts'){const dependency=ts.transpileModule(await readFile('lib/program.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;const url=`data:text/javascript;base64,${Buffer.from(dependency).toString('base64')}`;code=code.replace(/from (['"])\.\/program\1/,()=>`from '${url}'`)}return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)}
test('advice uses the selected background and route without defaulting to one university',async()=>{const {blankProfile,profileTips}=await load('lib/profile.ts');assert.ok(profileTips(blankProfile).every(t=>!t.includes('四川大学')));const advice=profileTips({school:'测试大学',major:'化学',year:'大二',goal:'海外申请'});assert.match(advice[0],/测试大学/);assert.match(advice[1],/化学/);assert.match(advice[2],/语言/)});
test('mentor records have distinct verified official profile links',async()=>{const {mentors}=await load('lib/people.ts');assert.equal(new Set(mentors.map(m=>m.id)).size,mentors.length);for(const m of mentors){assert.equal(new URL(m.source).protocol,'https:');assert.ok(m.name&&m.school&&m.fields.length);assert.match(m.checked,/^\d{4}-\d{2}-\d{2}$/)}});
test('profile ordering is explainable and does not infer admission chances',async()=>{
 const {relevance}=await load('lib/relevance.ts');
 const p={school:'北京大学',major:'计算机科学与技术',year:'大一',goal:'国内推免'};
 const match=relevance(p,{school:'北京大学',text:'机器学习系统',region:'国内'});assert.deepEqual(match.reasons,['与你填写的学校相同','与所学专业关键词相关','符合所选路径']);
 assert.equal(relevance(p,{school:'其他学校',text:'化学',region:'海外'}).score,0);
 assert.equal(relevance({...p,major:'化学'},{school:'其他学校',text:'化学工程',region:'海外'}).score,2);
});
test('directory priority preserves requested order and does not infer 211 from absent tags',async()=>{
 const {institutionPriority}=await load('lib/institution-priority.ts');const item=(name,tags=[])=>({name,country:'中国内地',tags});
 assert.ok(institutionPriority(item('清华大学'))<institutionPriority(item('复旦大学')));
 assert.ok(institutionPriority(item('复旦大学'))<institutionPriority(item('哈尔滨工业大学')));
 assert.ok(institutionPriority(item('哈尔滨工业大学'))<institutionPriority(item('四川大学',['985（2006名单）'])));
 assert.ok(institutionPriority(item('四川大学',['985（2006名单）']))<institutionPriority(item('安徽大学',['211（2005名单）'])));
 assert.ok(institutionPriority(item('安徽大学',['211（2005名单）']))<institutionPriority(item('未标记大学')));
});
test('institution sources are explicit official HTTPS links',async()=>{
 const {institutionSources}=await load('lib/institution-insights.ts');assert.equal(institutionSources('未知大学').length,0);
 for(const school of ['四川大学','北京大学','清华大学','University of Oxford'])for(const s of institutionSources(school)){assert.equal(new URL(s.url).protocol,'https:');assert.match(s.checked,/^\d{4}-\d{2}-\d{2}$/)}
});
test('specific majors do not match unrelated directions simply because the school is a computer department',async()=>{
 const {textRelated}=await load('lib/relevance.ts');
 assert.equal(textRelated('人工智能','计算机科学与技术 计算理论'),false);
 assert.equal(textRelated('人工智能','计算机科学与技术 机器学习'),true);
 assert.equal(textRelated('软件工程','计算机科学与技术 计算理论'),false);
 assert.equal(textRelated('软件工程','计算机科学与技术 系统软件'),true);
 assert.equal(textRelated('计算机科学与技术','人工智能学院 机器学习'),true);
 assert.equal(textRelated('网络空间安全','计算机学院 密码学'),true);
 assert.equal(textRelated('网络空间安全','计算机学院 机器学习'),false);
 assert.equal(textRelated('大语言模型','自然语言处理'),true);
 assert.equal(textRelated('大语言模型','计算机学院 网络安全'),false);
});
test('faculty directory sources are distinct official HTTPS links with explicit scope',async()=>{
 const {facultyDirectories,directoriesFor}=await load('lib/faculty-directories.ts');
 assert.ok(facultyDirectories.length>=10);assert.equal(new Set(facultyDirectories.map(x=>x.url)).size,facultyDirectories.length);
 for(const d of facultyDirectories){assert.equal(new URL(d.url).protocol,'https:');assert.ok(d.school&&d.title&&d.scope);assert.match(d.checked,/^\d{4}-\d{2}-\d{2}$/)}
 assert.equal(directoriesFor('不存在的大学').length,0);
 const {directoryStatusLabel}=await load('lib/faculty-directories.ts');
 for(const school of ['北京邮电大学','重庆大学','中山大学','电子科技大学','西安电子科技大学','Carnegie Mellon University']){
  const rows=directoriesFor(school);
  assert.ok(rows.some(d=>d.listing==='entry-only'),school);
  assert.equal(directoryStatusLabel(rows.find(d=>d.listing==='entry-only')),'只有目录入口 / 待核实');
 }
 const cambridge=directoriesFor('University of Cambridge');
 assert.equal(cambridge.length,1);
 assert.equal(cambridge[0].gap,undefined);
 assert.equal(directoryStatusLabel(cambridge[0]),'');
 assert.match(cambridge[0].scope,/MPhil in Advanced Computer Science/);
 const ustc=facultyDirectories.find(d=>d.url.includes('listm1.htm'));
 assert.ok(ustc);
 assert.match(ustc.scope,/list\.psp/);
 assert.match(ustc.scope,/2026-12-14/);
 assert.doesNotMatch(ustc.scope,/待核实/);
 assert.equal(ustc.checked,'2026-12-14');
 assert.equal(ustc.listing,undefined);
});


test('Chinese school names work for discovery and profile ordering without merging distinct institutions',async()=>{
 const {schoolSearchTerms,sameSchoolName}=await load('lib/program.ts');
 assert.ok(schoolSearchTerms('University of Edinburgh',[]).some(s=>s.includes('爱丁堡')));
 assert.equal(sameSchoolName('爱丁堡大学','University of Edinburgh'),true);
 assert.equal(sameSchoolName('墨尔本大学','University of Melbourne'),true);
 assert.equal(sameSchoolName('墨尔本大学','The University of Melbourne'),true);
 assert.equal(sameSchoolName('The University of Melbourne','University of Melbourne'),true);
 assert.equal(sameSchoolName('悉尼大学','University of Sydney'),true);
 assert.equal(sameSchoolName('悉尼大学','The University of Sydney'),true);
 assert.equal(sameSchoolName('墨尔本大学','University of Sydney'),false);
 assert.equal(sameSchoolName('得克萨斯大学奥斯汀分校','University of Texas at Austin'),true);
 assert.equal(sameSchoolName('帝国理工','Imperial College London'),true);
 assert.equal(sameSchoolName('爱丁堡大学','Edinburgh Napier University'),false);
 assert.equal(sameSchoolName('Imperial College London','Imperial Valley College'),false);
 assert.equal(sameSchoolName('',''),false);
 const {relevance}=await load('lib/relevance.ts');const score=relevance({school:'爱丁堡大学',major:'',year:'大一',goal:'探索中'},{school:'University of Edinburgh',text:''});assert.equal(score.score,4);assert.deepEqual(score.reasons,['与你填写的学校相同']);
});
