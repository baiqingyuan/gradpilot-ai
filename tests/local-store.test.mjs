import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';

function run(file){
 const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};
 vm.runInNewContext(js,{exports:module.exports,module,require:()=>{throw new Error('unexpected')}},{filename:file});
 return module.exports;
}

test('stored lists ignore broken JSON, objects and blank or repeated ids',()=>{
 const {readStoredStringList,keepKnownIds,favoriteExportText}=run('lib/local-store.ts');
 assert.equal(readStoredStringList(null).join(','),'');
 assert.equal(readStoredStringList('{').join(','),'');
 assert.equal(readStoredStringList('{"a":1}').join(','),'');
 assert.equal(readStoredStringList('[" oxford ","oxford","",1,null,"cmu"]').join(','),'oxford,cmu');
 assert.equal(keepKnownIds(['oxford','missing','cmu'],['cmu','oxford']).join(','),'oxford,cmu');
 const text=favoriteExportText([{school:'牛津大学',name:'MSc ACS',degree:'硕士',deadline:'2027-01-06',cost:'待核实'}]);
 assert.match(text,/牛津大学 · MSc ACS/);
 assert.match(text,/不估计录取概率/);
 assert.equal(favoriteExportText([]),'当前没有可导出的收藏项目。');
});

test('page numbers stay inside the available range',()=>{
 const {clampPage,pageSlice}=run('lib/page-window.ts');
 assert.equal(clampPage(9,40,20),2);
 assert.equal(clampPage(0,40,20),1);
 assert.equal(clampPage(3,0,20),1);
 assert.equal(pageSlice(['a','b','c'],2,2).join(','),'c');
});
