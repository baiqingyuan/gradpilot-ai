import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';

function run(file,requireMap={}){
 const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};
 vm.runInNewContext(js,{exports:module.exports,module,require:(name)=>{if(requireMap[name])return requireMap[name];throw new Error(name)},Date,Number,Intl,Map,Set},{filename:file});
 return module.exports;
}

const browse=run('lib/school-browse.ts');
const priority=run('lib/institution-priority.ts');
const list=run('lib/school-list.ts',{'./institution-priority':priority,'./school-browse':browse});
const fold=run('lib/list-fold.ts');
const advisor=run('lib/advisor.ts');

test('school light filters keep collected programmes and mentors countable',()=>{
 assert.equal(browse.schoolLightOf('programmes'),'programmes');
 assert.equal(browse.schoolLightOf('mentors'),'mentors');
 assert.equal(browse.schoolLightOf('directory'),'全部');
 assert.equal(list.matchesSchoolLight('全部',0,0),true);
 assert.equal(list.matchesSchoolLight('programmes',2,0),true);
 assert.equal(list.matchesSchoolLight('programmes',0,4),false);
 assert.equal(list.matchesSchoolLight('mentors',0,3),true);
 assert.equal(list.schoolListCountText(4,5,true,true),'4 个项目 · 5 位导师');
 assert.equal(list.schoolListCountText(0,0,true,true),'');
 assert.equal(list.schoolListCountText(0,3,true,true),'3 位导师');
 assert.equal(list.schoolListCountText(0,0,false,false),'项目待确认 · 导师待确认');
 assert.equal(list.schoolListPlaceText('中国内地','北京市','北京市'),'中国内地 · 北京市');
 assert.equal(list.schoolListMetaLine('中国内地 · 北京市',4,5,true,true),'中国内地 · 北京市 · 4 个项目 · 5 位导师');
 assert.equal(list.schoolListMetaLine('中国内地 · 北京市',0,0,true,true),'中国内地 · 北京市');
 assert.doesNotMatch(list.schoolListMetaLine('中国内地 · 北京市',0,0,true,true),/211|985|教育部|0 个项目/);
 const counts=list.schoolLightCounts([{programmes:4,mentors:5},{programmes:0,mentors:2},{programmes:1,mentors:0},{programmes:0,mentors:0}]);
 assert.equal(counts['全部'],4);
 assert.equal(counts.programmes,2);
 assert.equal(counts.mentors,2);
});

test('default school order puts collected programmes or mentors first',()=>{
 const tsinghua={name:'清华大学',country:'中国内地',tags:['985']};
 const other={name:'夹具学院',country:'中国内地',tags:[]};
 const peking={name:'北京大学',country:'中国内地',tags:['985']};
 const rows=[
  {school:other,substance:false},
  {school:tsinghua,substance:true},
  {school:peking,substance:false},
 ].sort((a,b)=>list.compareSchoolsForList(a.school,b.school,a.substance,b.substance));
 assert.equal(rows[0].school.name,'清华大学');
 assert.equal(rows[1].school.name,'北京大学');
 assert.equal(rows[2].school.name,'夹具学院');
 assert.equal(priority.compareInstitutions(peking,tsinghua)<0,true);
});

test('long lists preview five rows and name the remaining count',()=>{
 const items=[1,2,3,4,5,6,7];
 assert.deepEqual(fold.previewItems(items,false),[1,2,3,4,5]);
 assert.deepEqual(fold.previewItems(items,true),items);
 assert.equal(fold.remainingCount(7),2);
 assert.equal(fold.foldToggleLabel(false,2),'展开其余 2 条');
 assert.equal(fold.foldToggleLabel(true,2),'收起');
 assert.equal(fold.shouldFoldList(5),false);
 assert.equal(fold.shouldFoldList(6),true);
});

test('advisor shortcuts stay as fill-in prompts',()=>{
 assert.equal(advisor.advisorPrompts.length,6);
 assert.equal(advisor.advisorPromptOf('对比我已收藏的项目'),'对比我已收藏的项目');
 assert.equal(advisor.advisorPromptOf('随便问问'),'');
 assert.match(advisor.advisorPrompts.join(' '),/套磁邮件/);
 assert.match(advisor.advisorPrompts.join(' '),/推荐信/);
 const rows=advisor.advisorPromptRows();
 assert.equal(rows[0].length,3);
 assert.equal(rows[1].length,3);
});
