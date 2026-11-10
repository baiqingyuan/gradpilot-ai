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

test('HIT snapshots without source groups cannot replace the newer-format seed',()=>{
 const key='hit-cs-faculty', url='https://cs.hit.edu.cn/jsml/list.htm';
 const original={source_key:key,source_url:url,retrieved_at:'2026-11-07T00:00:00Z',entries:[{...entry,source_group:'智能机器人研究中心'}]};
 const incomplete={...original,retrieved_at:'2026-11-09T00:00:00Z',entries:[entry]};
 assert.equal(exports.chooseNewestSnapshots([original],[incomplete],{[key]:url},now)[0].retrieved_at,original.retrieved_at);
 const complete={...original,retrieved_at:'2026-11-09T00:00:00Z'};
 assert.equal(exports.chooseNewestSnapshots([original],[complete],{[key]:url},now)[0].retrieved_at,complete.retrieved_at);
});

test('a truncated or unexpectedly large update cannot replace an existing directory',()=>{
 const records=Array.from({length:100},(_,i)=>({...entry,name:'Teacher '+i}));
 const baseline={...seed,entries:records};
 for(const count of [1,49,201]){
  const replacement={...baseline,retrieved_at:'2026-11-09T00:00:00Z',entries:Array.from({length:count},(_,i)=>({...entry,name:'Teacher '+i}))};
  assert.equal(exports.chooseNewestSnapshots([baseline],[replacement],expected,now)[0].entries.length,100);
 }
 const withinBounds={...baseline,retrieved_at:'2026-11-09T00:00:00Z',entries:records.slice(0,80)};
 assert.equal(exports.chooseNewestSnapshots([baseline],[withinBounds],expected,now)[0].entries.length,80);
});
test('reports only relevant rejected updates while keeping valid data',()=>{
 const records=Array.from({length:100},(_,i)=>({...entry,name:'Teacher '+i}));
 const baseline={...seed,entries:records};
 const bad={...baseline,retrieved_at:'2026-11-09T00:00:00Z',entries:records.slice(0,10)};
 let result=exports.inspectSnapshotSelection([baseline],[bad],expected,now);
 assert.equal(result.snapshots[0].entries.length,100);assert.equal(result.rejectedKeys.length,1);assert.equal(result.rejectedKeys[0],'school');
 const older={...bad,retrieved_at:'2026-11-06T00:00:00Z'};
 assert.equal(exports.inspectSnapshotSelection([baseline],[older],expected,now).rejectedKeys.length,0);
 const malformed={...bad,retrieved_at:'invalid'};
 assert.equal(exports.inspectSnapshotSelection([baseline],[malformed],expected,now).rejectedKeys[0],'school');
 const unknown={...bad,source_key:'unlisted'};
 assert.equal(exports.inspectSnapshotSelection([baseline],[unknown],expected,now).rejectedKeys.length,0);
});
