import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';
const code=ts.transpileModule(await readFile('lib/program.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const exports={};vm.runInNewContext(code,{exports,Date,Number});
test('deadline warning waits beyond the date across time zones and rejects invalid dates',()=>{
 const fn=exports.deadlineMayHavePassed;
 assert.equal(fn('2027-01-06',Date.parse('2027-01-07T23:59:59Z')),false);
 assert.equal(fn('2027-01-06',Date.parse('2027-01-08T00:00:00Z')),true);
 assert.equal(fn('2027-02-30',Date.parse('2028-01-01T00:00:00Z')),false);
 assert.equal(fn('',Date.now()),false);
});
test('verified overseas schools are searchable by Chinese aliases',()=>{
 for(const [school,alias] of [['University of Oxford','牛津大学'],['Carnegie Mellon University','卡内基梅隆大学'],['Stanford University','斯坦福大学'],['National University of Singapore','新加坡国立大学']]){
  assert.ok(exports.programSearchText({school,name:'MS',direction:''}).includes(alias));
 }
});
test('verification age warning does not infer a change',()=>{
 const now=Date.parse('2027-01-15T00:00:00Z');
 assert.equal(exports.verificationMayBeStale('2026-11-10',now),true);
 assert.equal(exports.verificationMayBeStale('2027-01-01',now),false);
 assert.equal(exports.verificationMayBeStale('',now),false);
});
test('program country filter maps verified institutions and leaves others unlabelled',()=>{
 assert.equal(exports.programCountry({school:'University of Melbourne'}),'澳大利亚');
 assert.equal(exports.programCountry({school:'University of Sydney'}),'澳大利亚');
 assert.equal(exports.programCountry({school:'University of New South Wales'}),'澳大利亚');
 assert.equal(exports.programCountry({school:'Unknown University'}),'未标注');
 assert.ok(exports.programSearchText({school:'University of New South Wales',name:'MIT',direction:''}).includes('新南威尔士大学'));
});
