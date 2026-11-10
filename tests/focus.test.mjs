import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';
const code=ts.transpileModule(await readFile('lib/focus.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const exports={};vm.runInNewContext(code,{exports,Array});const focus=exports.focusProgram;
test('focuses on explicitly related programs without relying on school name',()=>{
 assert.equal(focus({name:'哲学学院 · 中国哲学',direction:''}),null);
 assert.equal(focus({name:'计算机学院 · 哲学',direction:''}),null);
 assert.ok(focus({name:'计算机学院 · 计算机科学与技术',direction:''}));
 assert.ok(focus({name:'密码与网络空间安全学院 · 密码（145200）',direction:''}));
 assert.ok(focus({name:'计算机学院 · 计算数学（070102）',direction:''}));
 assert.ok(focus({name:'Master of Science in Computer Science · 2027',direction:''}));
 assert.ok(focus({name:'计算机学院 · 电子信息',direction:''}));
 const system=focus({name:'计算机学院 · 电子信息',direction:'',directions:[{name:'操作系统'},{name:'人工智能'},{name:'其他未标注'}]});
 assert.equal(system.directions.length,2);assert.ok(system.directions.some(d=>d.name==='操作系统'));
});
test('keeps only related directions of cross-disciplinary programs and marks the subset',()=>{
 const p=focus({name:'哲学学院 · 应用伦理',direction:'',directions:[{name:'人工智能伦理',study_mode:'全日制'},{name:'医学伦理',study_mode:'全日制'}]});
 assert.equal(p.directions.length,1);assert.equal(p.directions[0].name,'人工智能伦理');assert.equal(p.scope_filtered,true);
 const full=focus({name:'人工智能学院 · 人工智能',direction:'',directions:[{name:'不设方向'}]});assert.equal(full.directions.length,1);assert.equal(full.scope_filtered,undefined);
});
