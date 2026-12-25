import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';

const js=ts.transpileModule(readFileSync('lib/reading-marks.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const module={exports:{}};
vm.runInNewContext(js,{exports:module.exports,module},{filename:'lib/reading-marks.ts'});
const {parentheticalParts,titleNameParts}=module.exports;

test('closing parentheses stick to a trailing full stop or semicolon',()=>{
 const stop=parentheticalParts('页面写明硕士申请截止日期为2026年12月8日，入学季度为秋季。');
 assert.equal(stop.head,'页面写明硕士申请截止日期为2026年12月8日，入学');
 assert.equal(stop.stick,'季度为秋季。');
 const semi=parentheticalParts('北美东部时间23:59；');
 assert.equal(semi.stick,'23:59；');
 assert.equal(parentheticalParts('英国时间中午 12:00').stick,'0');
 assert.equal(parentheticalParts(''),null);
});

test('list cards keep phrase and closing-parenthesis spans inline',()=>{
 const css=readFileSync('app/globals.css','utf8');
 assert.match(css,/\.phrase \{ display: inline-block; white-space: nowrap; \}/);
 assert.match(css,/\.entry-list li \.phrase \{ display: inline-block; white-space: nowrap; \}/);
 assert.match(css,/\.entry-list li \.muted, \.entry-list li \.close-paren, \.entry-list li \.num \{ display: inline; \}/);
 assert.match(css,/\.close-paren \{ margin-left: -0\.75em; \}/);
 assert.match(css,/\.paren-note \{ overflow-wrap: break-word; word-break: normal; line-break: strict; \}/);
 assert.match(css,/\.compare-table \{ table-layout: fixed; min-width: 0; \}/);
 assert.match(css,/\.content-wrap\.compare-wrap \{ max-width: 1180px; \}/);
});

test('year ranges stay together in programme titles',()=>{
 const parts=titleNameParts('MS in Computer Science · 2026–27申请轮次');
 assert.equal(parts.map(part=>part.text).join('|'),'MS in Computer Science · |2026–27|申请轮次');
 assert.equal(parts.find(part=>part.keep).text,'2026–27');
 assert.equal(titleNameParts('计算机科学硕士').every(part=>!part.keep),true);
});

test('a trailing full-width title parenthesis stays with its opening',()=>{
 const parts=titleNameParts('计算机学院 · 信息与通信工程（081000，推免）');
 assert.equal(parts.map(part=>part.text).join('|'),'计算机学院 · 信息与通信工程|（081000，推免）');
 assert.equal(parts.find(part=>part.keep).text,'（081000，推免）');
});
