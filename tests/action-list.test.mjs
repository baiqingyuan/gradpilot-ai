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
 const {programActionTask,addUniqueTask,hasActionTask,readActionTasks,toggleActionTask,filterActionTasks,clearCompletedTasks,serializeActionTasks}=run('lib/action-list.ts');
 const text=programActionTask('滑铁卢大学','Computer Science - Master of Math (MMath)');
 assert.equal(text,'核对 滑铁卢大学 · Computer Science - Master of Math (MMath) 申请材料与截止时间');
 const first=addUniqueTask([],text);
 assert.equal(first.added,true);
 assert.equal(first.tasks.length,1);
 assert.equal(first.tasks[0].done,false);
 const again=addUniqueTask(first.tasks,text);
 assert.equal(again.added,false);
 assert.equal(again.exists,true);
 assert.equal(again.tasks.length,1);
 assert.equal(hasActionTask(again.tasks,text),true);
 assert.equal(addUniqueTask([{text:'已有',done:false}],'  ').added,false);
 const long=programActionTask('夹具学校甲','甲'.repeat(200));
 assert.equal(long.length<=120,true);
 assert.match(long,/^核对 /);
 assert.match(long,/申请材料与截止时间$/);
 const legacy=readActionTasks(JSON.stringify(['核对材料','核对材料','']));
 assert.equal(legacy.length,1);
 assert.equal(legacy[0].done,false);
 const marked=toggleActionTask(legacy,'核对材料');
 assert.equal(marked[0].done,true);
 assert.equal(filterActionTasks(marked,'已完成').length,1);
 assert.equal(filterActionTasks(marked,'待办').length,0);
 assert.equal(clearCompletedTasks(marked).length,0);
 assert.equal(JSON.parse(serializeActionTasks(marked))[0].text,'核对材料');
});

test('mentor action tasks stay unique and readable',()=>{
 const {mentorActionTask,addUniqueTask,hasActionTask}=run('lib/action-list.ts');
 const text=mentorActionTask('唐杰','清华大学');
 assert.equal(text,'查看 唐杰（清华大学） 导师主页与套磁准备');
 const first=addUniqueTask([],text);
 assert.equal(first.added,true);
 const again=addUniqueTask(first.tasks,text);
 assert.equal(again.added,false);
 assert.equal(again.exists,true);
 assert.equal(hasActionTask(again.tasks,text),true);
 const long=mentorActionTask('甲'.repeat(80),'夹具学校甲');
 assert.equal(long.length<=120,true);
 assert.match(long,/^查看 /);
 assert.match(long,/导师主页与套磁准备$/);
});
