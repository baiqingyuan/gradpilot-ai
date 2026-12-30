import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';

const js=ts.transpileModule(readFileSync('lib/reading-marks.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const module={exports:{}};
vm.runInNewContext(js,{exports:module.exports,module},{filename:'lib/reading-marks.ts'});
const {parentheticalParts,titleNameParts,closeParenTightens,factClauses,keepPunctuationWithPrevious,keepTimesTogether}=module.exports;

test('closing parentheses stick to a trailing full stop or semicolon',()=>{
 const stop=parentheticalParts('页面写明硕士申请截止日期为2026年12月8日，入学季度为秋季。');
 assert.equal(stop.head,'页面写明硕士申请截止日期为2026年12月8日，入学');
 assert.equal(stop.stick,'季度为秋季。');
 const semi=parentheticalParts('北美东部时间23:59；');
 assert.equal(semi.stick,'23:59；');
 assert.equal(parentheticalParts('英国时间中午 12:00').stick,'12:00');
 assert.equal(parentheticalParts('香港时间中午 12:00').head,'香港时间中午 ');
 assert.equal(keepTimesTogether('中午12:00').includes('\u2060:\u2060'),true);
 assert.equal(parentheticalParts(''),null);
});

test('closing parentheses tighten only after a full-width stop or semicolon',()=>{
 assert.equal(closeParenTightens('页面写明硕士申请截止日期为2026年12月8日，入学季度为秋季。'),true);
 assert.equal(closeParenTightens('北美东部时间23:59；'),true);
 assert.equal(closeParenTightens('英国时间中午 12:00'),false);
 assert.equal(closeParenTightens('香港时间中午 12:00'),false);
 assert.equal(closeParenTightens('补录轮截止，香港时间中午 12:00'),false);
 const css=readFileSync('app/globals.css','utf8');
 const marks=readFileSync('components/reading-marks.tsx','utf8');
 assert.match(css,/\.close-paren \{ margin-left: 0; \}/);
 assert.match(css,/\.close-paren\.is-tight \{ margin-left: -0\.75em; \}/);
 assert.match(marks,/closeParenTightens/);
 assert.match(marks,/is-tight/);
 assert.match(marks,/FactInline/);
 assert.match(marks,/className="phrase"/);
});

test('list cards keep phrase and closing-parenthesis spans inline',()=>{
 const css=readFileSync('app/globals.css','utf8');
 assert.match(css,/\.phrase \{ display: inline-block; white-space: nowrap; \}/);
 assert.match(css,/\.entry-list li \.phrase \{ display: inline-block; white-space: nowrap; \}/);
 assert.match(css,/\.entry-list li \.muted, \.entry-list li \.close-paren, \.entry-list li \.num, \.entry-list li \.fact-text \{ display: inline; \}/);
 assert.match(css,/\.entry-list li \.fact-line \{ display: block; \}/);
 assert.match(css,/\.close-paren \{ margin-left: 0; \}/);
 assert.match(css,/\.close-paren\.is-tight \{ margin-left: -0\.75em; \}/);
 assert.match(css,/\.paren-note \{ overflow-wrap: break-word; word-break: normal; line-break: strict; \}/);
 assert.match(css,/\.compare-table \{ table-layout: fixed; min-width: 0; \}/);
 assert.match(css,/\.content-wrap\.compare-wrap \{ max-width: 1180px; \}/);
 assert.match(css,/\.fact-clauses \{ display: block; margin: 0; padding: 0; \}/);
 assert.match(css,/\.fact-clauses > span \{ display: block; margin: 0 0 0\.35em;/);
});

test('fee and requirement clauses split on full-width semicolons without dropping facts',()=>{
 const cost=factClauses('学费 S$76,409（含 9% GST，最多 52 学分）；申请费 S$109，另有学生杂费等，具体以官网为准。');
 assert.equal(cost.join('|'),'学费 S$76,409（含 9% GST，最多 52 学分）|申请费 S$109，另有学生杂费等，具体以官网为准。');
 const req=factClauses('官网说明 General Track 适合非计算机学位背景申请者；要求良好的荣誉学士学位或同等学历，并提交适用的 GRE/GMAT 与英语考试成绩，具体门槛及适用情况请查看入学要求官网。');
 assert.equal(req.length,2);
 assert.match(req[0],/非计算机学位背景/);
 assert.match(req[1],/GRE\/GMAT/);
 assert.equal(factClauses('待核实').join('|'),'待核实');
 const kept=keepPunctuationWithPrevious('申请费 S$109，另有学生杂费等。');
 assert.equal(kept.includes('\u2060，'),true);
 assert.equal(kept.includes('\u2060。'),true);
 assert.equal(kept.replace(/\u2060/g,''),'申请费 S$109，另有学生杂费等。');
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
