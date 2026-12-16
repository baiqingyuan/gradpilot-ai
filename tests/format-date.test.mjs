import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';

const js=ts.transpileModule(readFileSync('lib/format-date.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const module={exports:{}};
vm.runInNewContext(js,{exports:module.exports,module,Intl,Date},{filename:'lib/format-date.ts'});
const {formatDate,formatDateTime}=module.exports;

test('calendar dates stay ISO and instants use Beijing time',()=>{
 assert.equal(formatDate('2026-11-13'),'2026-11-13');
 assert.equal(formatDate('2026-12-15'),'2026-12-15');
 assert.equal(formatDate('2026-11-10T16:30:00Z'),'2026-11-11');
 assert.equal(formatDate(''),'日期待核实');
 assert.equal(formatDateTime('2026-11-10T06:00:00Z'),'2026-11-10 14:00');
 assert.equal(formatDateTime('2026-12-15'),'2026-12-15');
 assert.doesNotMatch(formatDate('2026-11-13'),/\//);
 assert.doesNotMatch(formatDateTime('2026-11-10T06:00:00Z'),/\//);
});
