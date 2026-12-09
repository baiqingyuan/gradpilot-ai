import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
const source=await readFile(new URL('../app/api/official-lookup/route.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function setup(){const exports={};const context={exports,require:(name)=>{assert.equal(name,'next/server');return {NextResponse:{json:(data,opts={})=>({data,...opts})}}},URL};vm.runInNewContext(js,context);return exports.GET}
test('finds verified sources without fetching external content',async()=>{
 const get=setup();const result=await get(new Request('https://example.com/api?q='+encodeURIComponent('牛津')));
 assert.equal(result.data.results[0].id,'oxford-acs');assert.equal(result.data.results[0].verifiedAt,'2026-11-06');assert.match(result.headers['Cache-Control'],/s-maxage/);
 const cmu=await get(new Request('https://example.com/api?q=cmu'));assert.equal(cmu.data.results[0].id,'cmu-mscs');
 const unsupported=await get(new Request('https://example.com/api?q='+encodeURIComponent('牛津法律')));assert.equal(unsupported.data.status,'unsupported');
 for(const [q,id] of [['牛津大学','oxford-acs'],['卡内基梅隆大学','cmu-mscs'],['新加坡国立大学','nus-mcomp'],['University of Oxford','oxford-acs']]){
  const named=await get(new Request('https://example.com/api?q='+encodeURIComponent(q)));
  assert.equal(named.data.results.length,1,q);assert.equal(named.data.results[0].id,id);
 }
});
test('rejects empty or excessive queries',async()=>{
 const get=setup();for(const q of ['a','x'.repeat(101)])assert.equal((await get(new Request('https://example.com/api?q='+q))).status,400);
});
