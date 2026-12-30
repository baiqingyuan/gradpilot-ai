import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';
const exports={};vm.runInNewContext(ts.transpileModule(await readFile('lib/program.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,Array,Set,Date,Number,Intl});
test('key dates keep labels and notes, sort chronologically and reject invalid calendar dates',()=>{
 const rows=exports.programKeyDates([{label:'最终',date:'2027-02-01',note:'视余位'},{label:'提前',date:'2026-12-01'},{label:'提前',date:'2026-12-01'},{label:'坏日期',date:'2027-02-30'},{label:'未列年份',date:'December 1'},{label:'',date:'2027-01-01'},null]);
 assert.equal(rows.length,2);assert.equal(rows[0].label,'提前');assert.equal(rows[1].note,'视余位');assert.equal(exports.programKeyDates(null).length,0);
});
