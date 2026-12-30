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

test('program action tasks stay unique and readable',()=>{
 const {programActionTask,addUniqueTask,hasActionTask}=run('lib/action-list.ts');
 const text=programActionTask('滑铁卢大学','Computer Science - Master of Math (MMath)');
 assert.equal(text,'核对 滑铁卢大学 · Computer Science - Master of Math (MMath) 申请材料与截止时间');
 const first=addUniqueTask([],text);
 assert.equal(first.added,true);
 assert.equal(first.tasks.length,1);
 const again=addUniqueTask(first.tasks,text);
 assert.equal(again.added,false);
 assert.equal(again.exists,true);
 assert.equal(again.tasks.length,1);
 assert.equal(hasActionTask(again.tasks,text),true);
 assert.equal(addUniqueTask(['已有'],'  ').added,false);
 const long=programActionTask('示例大学','甲'.repeat(200));
 assert.equal(long.length<=120,true);
 assert.match(long,/^核对 /);
 assert.match(long,/申请材料与截止时间$/);
});
