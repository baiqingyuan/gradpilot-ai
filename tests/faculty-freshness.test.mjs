import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';
const code=ts.transpileModule(await readFile('lib/faculty-freshness.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const exports={};vm.runInNewContext(code,{exports,Date,Number});
const warn=exports.facultyFreshnessWarning,now=Date.parse('2026-11-13T12:00:00Z');
test('snapshot age warns on overdue weekly and manual records without asserting admissions changes',()=>{
 assert.equal(warn('2026-11-10T12:00:00Z',true,now),null);
 assert.equal(warn('2026-11-05T12:00:00Z',true,now),null);
 assert.match(warn('2026-11-05T11:59:59Z',true,now),/超过 8 天/);
 assert.equal(warn('2026-11-01',false,now),null);
 assert.match(warn('2026-09-01',false,now),/超过 45 天/);
 assert.match(warn('invalid',true,now),/异常/);
 assert.match(warn('2026-11-14',true,now),/异常/);
});
