import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import ts from 'typescript';
import vm from 'node:vm';
const code=ts.transpileModule(await readFile('lib/source-status.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const formatCode=ts.transpileModule(await readFile('lib/format-date.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function load(name){
 if(name==='./format-date'){const exports={};vm.runInNewContext(formatCode,{exports,Intl,Date});return exports}
 throw new Error(name);
}
const exports={};vm.runInNewContext(code,{exports,Date,Number,Set,Array,require:load,Intl});
const now=Date.parse('2026-11-10T08:00:00Z');
const row={source_key:'cmu-mscs-admissions',last_checked:'2026-11-10T06:00:00Z',last_status:'unchanged',last_changed:'2026-11-09T06:00:00Z'};
test('a previous change remains visible after later unchanged checks',()=>{
 const data={status:'ready',sources:[{...row,last_changed:'2026-11-10T01:00:00Z'}]};
 assert.match(exports.describeSourceStatus('cmu-mscs-fall2027','2026-11-10',data,now),/检测到变化/);
});
test('missing, failed, old and unmonitored sources do not claim freshness',()=>{
 assert.match(exports.describeSourceStatus('cmu-mscs-fall2027','2026-11-10',{status:'unavailable',sources:[]},now),/不可用/);
 assert.match(exports.describeSourceStatus('cmu-mscs-fall2027','2026-11-10',{status:'ready',sources:[{...row,last_status:'error'}]},now),/未成功/);
 assert.match(exports.describeSourceStatus('cmu-mscs-fall2027','2026-11-10',{status:'ready',sources:[{...row,last_checked:'2026-11-01T00:00:00Z'}]},now),/超过 48 小时/);
 assert.match(exports.describeSourceStatus('oxford-msc-acs-2027','2026-11-10',{status:'ready',sources:[]},now),/暂无可展示/);
});
test('public status removes unknown keys and extra fields',()=>{
 const rows=exports.sanitizeSourceRows([{...row,digest:'secret',detail:'private'},{...row,source_key:'unknown'}]);
 assert.equal(rows.length,1);assert.equal(rows[0].source_key,row.source_key);assert.equal(rows[0].digest,undefined);assert.equal(rows[0].detail,undefined);
});
test('a change on the Beijing verification date remains visible even if a source fails',()=>{
 const data={status:'ready',sources:[{...row,last_changed:'2026-11-09T16:30:00Z',last_status:'error'}]};
 const text=exports.describeSourceStatus('cmu-mscs-fall2027','2026-11-10',data,now);
 assert.match(text,/检测到变化/);assert.match(text,/检测未成功/);
});
test('a changed known source is not hidden by a missing second source',()=>{
 const data={status:'ready',sources:[{...row,source_key:'nus-mcomp-fees',last_changed:'2026-11-10T01:00:00Z'}]};
 const text=exports.describeSourceStatus('nus-mcomp-general-aug2027','2026-11-10',data,now);
 assert.match(text,/检测到变化/);assert.match(text,/检测未成功/);
});
test('BNU combines the daily index and its weekly department page',()=>{
 const id='bnu-masters-2027-042-045101';const verified='2026-11-01';
 const index={source_key:'bnu-2027-index',last_checked:'2026-11-10T06:00:00Z',last_status:'unchanged',last_changed:null};
 const dept={source_key:'bnu-2027-dept-042',last_checked:'2026-11-04T08:00:00Z',last_status:'unchanged',last_changed:null};
 assert.match(exports.describeSourceStatus(id,verified,{status:'ready',sources:[index,dept]},now),/未发现新变化/);
 assert.match(exports.describeSourceStatus(id,verified,{status:'ready',sources:[index]},now),/尚无检测记录/);
 assert.match(exports.describeSourceStatus(id,verified,{status:'ready',sources:[index,{...dept,last_checked:'2026-10-31T00:00:00Z'}]},now),/超过计划检查周期/);
 assert.match(exports.describeSourceStatus(id,verified,{status:'ready',sources:[index,{...dept,last_changed:'2026-11-09T00:00:00Z'}]},now),/检测到变化/);
 assert.equal(exports.monitoredKeys('bnu-ai-masters-2027-085410')[1],'bnu-2027-dept-040');
 assert.equal(exports.monitoredKeys('bnu-masters-2027-999-000000').length,0);
});
test('weekly recommendation notices distinguish missing, changed and overdue checks',()=>{
 const id='sdu-cs-recommend-2027-081200';const verified='2026-11-01';
 const notice={source_key:'sdu-recommend-2027',last_checked:'2026-11-05T06:00:00Z',last_status:'unchanged',last_changed:null};
 assert.match(exports.describeSourceStatus(id,verified,{status:'ready',sources:[]},now),/尚无检测记录/);
 assert.match(exports.describeSourceStatus(id,verified,{status:'ready',sources:[notice]},now),/未发现新变化/);
 assert.match(exports.describeSourceStatus(id,verified,{status:'ready',sources:[{...notice,last_checked:'2026-10-30T00:00:00Z'}]},now),/超过计划检查周期/);
 assert.match(exports.describeSourceStatus(id,verified,{status:'ready',sources:[{...notice,last_changed:'2026-11-09T00:00:00Z'}]},now),/检测到变化/);
 assert.equal(exports.monitoredKeys('sdu-cs-recommend-2027-081200')[0],'sdu-recommend-2027');
 assert.equal(exports.sanitizeSourceRows([{...notice,digest:'private'}])[0].digest,undefined);
});
test('Sydney displays missing baselines and respects the four-day source rotation',()=>{
 const id='sydney-cyber-2027';const keys=Array.from(exports.monitoredKeys(id));
 assert.deepEqual(keys,['sydney-application-dates','sydney-fee-guide','sydney-cyber-rules']);
 const sources=keys.map(source_key=>({...row,source_key,last_checked:'2026-11-07T06:00:00Z',last_changed:null}));
 const describe=(sources)=>exports.describeSourceStatus(id,'2026-11-05',{status:'ready',sources},now);
 assert.match(describe(sources),/未发现新变化/);
 assert.match(describe(sources.slice(0,-1)),/尚无检测记录/);
 assert.match(describe([{...sources[0],last_status:'baseline'},...sources.slice(1)]),/刚建立检测基线/);
 assert.match(describe([{...sources[0],last_checked:'2026-11-04T06:00:00Z'},...sources.slice(1)]),/超过计划检查周期/);
 assert.deepEqual(Array.from(exports.monitoredKeys('sydney-phd-eng-2027')),['sydney-rtp','sydney-fee-guide']);
});
