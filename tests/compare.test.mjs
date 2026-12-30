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

test('compare diff filter hides identical rows and keeps the program title',()=>{
 const {compareValuesSame,filterCompareRows,keepCompareRow,compareSummaryText,programOfficialUrl}=run('lib/compare.ts');
 assert.equal(compareValuesSame(['海外 · 加拿大','海外 · 加拿大']),true);
 assert.equal(compareValuesSame(['硕士','博士']),false);
 assert.equal(keepCompareRow('地区',['海外','海外'],true),false);
 assert.equal(keepCompareRow('项目',['A','A'],true),true);
 const rows=[
  {label:'项目',values:['滑铁卢 MMath','港大 MSc']},
  {label:'地区',values:['海外 · 加拿大','海外 · 中国香港']},
  {label:'学位',values:['硕士','硕士']},
 ];
 assert.equal(filterCompareRows(rows,false).length,3);
 assert.equal(filterCompareRows(rows,true).map(row=>row.label).join(','),'项目,地区');
 const text=compareSummaryText([{school:'滑铁卢大学',name:'Computer Science - Master of Math (MMath)',deadline:null,cost:'待核实',requirement:'需要荣誉学士学位',url:'https://uwaterloo.ca/future-graduate-students/programs/by-faculty/math/computer-science-master-math-mmath'}]);
 assert.match(text,/滑铁卢大学 · Computer Science - Master of Math \(MMath\)/);
 assert.match(text,/截止：待核实/);
 assert.match(text,/官网：https:\/\/uwaterloo\.ca/);
 assert.match(text,/不估计录取概率/);
 assert.equal(compareSummaryText([]),'当前没有可复制的比较项目。');
 assert.equal(programOfficialUrl({requirementUrl:'https://example.edu/req',deadlineUrl:'https://example.edu/deadline'}),'https://example.edu/deadline');
});
test('favorite and compare labels keep the four-item limit visible',()=>{
 const {compareAddHint,favoriteToggleLabel,compareLimit}=run('lib/compare.ts');
 assert.equal(compareLimit,4);
 assert.equal(favoriteToggleLabel(false),'收藏');
 assert.equal(favoriteToggleLabel(true),'已收藏');
 assert.equal(compareAddHint(0,false),'加入比较 1/4');
 assert.equal(compareAddHint(3,false),'加入比较 4/4');
 assert.equal(compareAddHint(4,false),'比较已满 4 项');
 assert.equal(compareAddHint(2,true),'已在比较');
});
