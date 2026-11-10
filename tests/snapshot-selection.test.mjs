import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import ts from 'typescript';
import vm from 'node:vm';
const code=ts.transpileModule(await readFile('lib/snapshot-selection.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const exports={};vm.runInNewContext(code,{exports,URL,Date,Map,Number,Array});
const expected={school:'https://university.example/faculty'};
const entry={name:'Teacher',profile_url:'https://university.example/person',direction:'',role:''};
const seed={source_key:'school',source_url:expected.school,retrieved_at:'2026-11-07T00:00:00Z',entries:[entry]};
const now=Date.parse('2026-11-10T00:00:00Z');
test('uses the newest trustworthy version for each source',()=>{
 const older={...seed,retrieved_at:'2026-11-06T00:00:00Z'};
 const newer={...seed,retrieved_at:'2026-11-09T00:00:00Z'};
 assert.equal(exports.chooseNewestSnapshots([seed],[older],expected,now)[0].retrieved_at,seed.retrieved_at);
 assert.equal(exports.chooseNewestSnapshots([seed],[newer],expected,now)[0].retrieved_at,newer.retrieved_at);
});
test('rejects invalid, future or wrong-source database snapshots without erasing the seed',()=>{
 for(const bad of [
  {...seed,retrieved_at:'2099-01-01T00:00:00Z'},
  {...seed,retrieved_at:'2026-11-09T00:00:00Z',entries:[]},
  {...seed,retrieved_at:'2026-11-09T00:00:00Z',source_url:'https://evil.example/list'},
  {...seed,retrieved_at:'2026-11-09T00:00:00Z',entries:[{...entry,profile_url:'javascript:alert(1)'}]},
 ])assert.equal(exports.chooseNewestSnapshots([seed],[bad],expected,now)[0].retrieved_at,seed.retrieved_at);
});
