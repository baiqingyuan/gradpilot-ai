import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';
const code=ts.transpileModule(await readFile('lib/supervisor-data.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function moduleFor(mentors=[]){const exports={};vm.runInNewContext(code,{exports,require:(id)=>{assert.equal(id,'./people');return {mentors}},URL,Map,Set,Date,Promise,fetch});return exports}
test('keeps each official direction associated with its own listed degree',()=>{
 const {groupSupervisors}=moduleFor();const base={name:'测试老师',school:'北京大学',department:'计算机学院',major:'计算机科学与技术',profile_url:'https://cs.pku.edu.cn/info/1',source_url:'https://cs.pku.edu.cn/list',retrieved_at:'2026-11-07T00:00:00Z'};
 const people=groupSupervisors([{...base,direction:'软件工程',listed_role:'硕士指导教师'},{...base,direction:'人工智能',listed_role:'博士指导教师'}]);
 assert.equal(people.length,1);assert.equal(people[0].listings.length,2);
 assert.equal(people[0].listings.find(x=>x.direction==='软件工程').role,'硕士指导教师');
 assert.equal(people[0].listings.find(x=>x.direction==='人工智能').role,'博士指导教师');
});
test('rejects unsafe links and avoids showing a manually curated duplicate',()=>{
 const {groupSupervisors,mergeSupervisors}=moduleFor([{id:'manual',name:'测试老师',school:'北京大学',department:'计算机学院',fields:['软件工程'],source:'https://example.edu/profile',checked:'2026-11-07'}]);
 const base={name:'测试老师',school:'北京大学',department:'计算机学院',major:'计算机',direction:'软件工程',listed_role:'硕士指导教师',profile_url:'https://cs.pku.edu.cn/info/1',source_url:'https://cs.pku.edu.cn/list',retrieved_at:'2026-11-07'};
 const a=groupSupervisors([base,{...base,profile_url:'javascript:alert(1)'}]);assert.equal(a.length,1);assert.equal(mergeSupervisors(a).length,1);
});
test('faculty records are not presented as supervisor appointments',()=>{
 const {groupSupervisors}=moduleFor();
 const [person]=groupSupervisors([{name:'测试老师',school:'四川大学',department:'人工智能学院',major:'人工智能',kind:'faculty',direction:'机器学习',listed_role:'',profile_url:'https://ai.scu.edu.cn/info/1237/1.htm',source_url:'https://ai.scu.edu.cn/szdw1/js_j_.htm',retrieved_at:'2026-11-07T00:00:00Z'}]);
 assert.equal(person.kind,'faculty');assert.equal(person.listings.length,0);assert.ok(person.fields.includes('机器学习'));
});
test('faculty profiles without research directions remain visible without inventing one',()=>{
 const {groupSupervisors}=moduleFor();
 const [p]=groupSupervisors([{name:'测试老师',school:'南京大学',department:'计算机学院',major:'',kind:'faculty',direction:'',listed_role:'',profile_url:'https://cs.nju.edu.cn/test',source_url:'https://cs.nju.edu.cn/list',retrieved_at:'2026-11-07T00:00:00Z'}]);
 assert.equal(p.kind,'faculty');assert.equal(p.fields.length,0);assert.equal(p.listings.length,0);
});
test('same-name directory-only records in different departments stay distinct',()=>{
 const {groupSupervisors}=moduleFor();const base={name:'测试老师',school:'夹具学校甲',major:'',kind:'faculty',direction:'',listed_role:'',profile_url:'https://example.edu/list',source_url:'https://example.edu/list',retrieved_at:'2026-11-10'};
 const people=groupSupervisors([{...base,department:'学院甲'},{...base,department:'学院乙'}]);assert.equal(people.length,2);assert.notEqual(people[0].id,people[1].id);
});

test('official directory groups remain separate from research fields',()=>{
 const {groupSupervisors}=moduleFor();
 const [p]=groupSupervisors([{name:'教师',school:'学校',department:'学院',major:'',kind:'faculty',direction:'',listed_role:'',source_group:'智能机器人研究中心',profile_url:'https://example.edu/list',source_url:'https://example.edu/list',retrieved_at:'2026-11-10'}]);
 assert.equal(p.sourceGroups[0],'智能机器人研究中心');assert.equal(p.fields.length,0);
});


test('faculty titles and portal supervisor labels stay distinct from verified research directions',()=>{
 const {groupSupervisors}=moduleFor();const base={name:'教师',school:'学校',department:'计算机学院',major:'',kind:'faculty',direction:'',listed_role:'教授 / 博士生导师',profile_url:'https://example.edu/person',source_url:'https://example.edu/list',retrieved_at:'2026-11-15'};
 const [p]=groupSupervisors([base,base,{...base,listed_role:'教授'}]);
 assert.equal(p.fields.length,0);assert.equal(p.listings.length,0);assert.equal(p.listedRoles.length,2);assert.equal(p.listedRoles[0],'教授 / 博士生导师');assert.equal(p.kind,'faculty');
});

test('verified supervisor rosters keep a listed degree role when research interests are unpublished',()=>{
 const {groupSupervisors}=moduleFor();
 const base={name:'测试导师',school:'澳门科技大学',department:'计算机科学与工程学院',major:'',kind:'supervisor',direction:'',
  listed_role:'官网标注可指导博士及硕士',profile_url:'https://fie.must.edu.mo/person',source_url:'https://fie.must.edu.mo/list',retrieved_at:'2026-11-19'};
 assert.equal(groupSupervisors([base]).length,0);
 const [person]=groupSupervisors([{...base,source_group:'官网标注可指导博士及硕士'}]);
 assert.equal(person.fields.length,0);
 assert.equal(person.listings[0].role,'官网标注可指导博士及硕士');
});
