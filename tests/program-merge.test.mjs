import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';

const source=await readFile('lib/program-merge.ts','utf8');
const exports={};
vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports});
const {mergePublishedProgrammes,resolveProgramIds}=exports;
const catalogue=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>p.id.startsWith('nus-'));
const fresh=catalogue.find(x=>x.id==='nus-mcomp-general-aug2027');
const old={...fresh,id:'database-id',name:'Master of Computing (General Track)',verified_at:'2026-11-06T00:00:00+08:00',intake:'2027 年 8 月入学'};

test('one listing replaces the legacy database seed and retains its bookmark ID',()=>{
 const result=mergePublishedProgrammes([old],catalogue);
 assert.equal(result.programs.length,10);
 assert.equal(result.programs.find(x=>x.id===fresh.id).deadline,'2027-01-31');
 const ids=resolveProgramIds([old.id,fresh.id,'other'],result.programAliases);
 assert.equal(ids.join(','),fresh.id+',other');
});

test('unrelated dates and newer edits using the official links remain visible',()=>{
 const different={...old,id:'second',intake:'2028 年 8 月入学'};
 const reviewed={...old,id:'recent',verified_at:'2026-12-23'};
 const result=mergePublishedProgrammes([different,reviewed],catalogue);
 assert.equal(result.programs.length,12);
 assert.equal(Object.keys(result.programAliases).length,0);
});

test('demo programme rows from the database never reach the published list',()=>{
 const demo={...old,id:'demo-row',school:'夹具演示学校',name:'夹具演示项目',is_demo:true};
 const result=mergePublishedProgrammes([demo,old],catalogue);
 assert.equal(result.programs.some(row=>row.id==='demo-row'||row.is_demo===true),false);
 assert.equal(result.programs.find(x=>x.id===fresh.id).deadline,'2027-01-31');
});
