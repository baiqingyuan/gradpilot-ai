import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';
async function load(path){const exports={};const code=ts.transpileModule(await readFile(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;vm.runInNewContext(code,{exports,Set,Map,Date,Number,URL});return exports;}
const {facultyCoverage}=await load('lib/faculty-coverage.ts');
const {inspectSnapshotSelection}=await load('lib/snapshot-selection.ts');
const entry={name:'教师',direction:'机器学习',profile_url:'https://example.edu/person',role:'',source_group:'教授'};
const seed={source_key:'one',source_url:'https://example.edu/list',retrieved_at:'2026-11-10T00:00:00Z',entries:[entry,{...entry,name:'教师乙',direction:''}]};
const specs={one:{school:'学校',department:'学院'}};
test('coverage follows selected snapshots and counts actual rows with explicit directions',()=>{
 const [row]=facultyCoverage([seed],[seed],specs);
 assert.equal(row.origin,'bundled');assert.equal(row.entries,2);assert.equal(row.withDirections,1);assert.equal(row.groups.length,1);
 const newer={...seed,retrieved_at:'2026-11-12T00:00:00Z',entries:[entry]};
 const selected=inspectSnapshotSelection([seed],[newer],{one:seed.source_url},Date.parse('2026-11-13'));
 const [database]=facultyCoverage(selected.snapshots,[seed],specs,selected.rejectedKeys);
 assert.equal(database.origin,'database');assert.equal(database.entries,1);assert.equal(database.retrievedAt,newer.retrieved_at);
});
test('a rejected update keeps baseline provenance and an explicit warning',()=>{
 const broken={...seed,retrieved_at:'2026-11-12T00:00:00Z',entries:[]};
 const selected=inspectSnapshotSelection([seed],[broken],{one:seed.source_url},Date.parse('2026-11-13'));
 const [row]=facultyCoverage(selected.snapshots,[seed],specs,selected.rejectedKeys);
 assert.equal(row.origin,'bundled');assert.equal(row.entries,2);assert.equal(row.rejectedUpdate,true);
 assert.equal(facultyCoverage([seed],[seed],{}).length,0);
});
