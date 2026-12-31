import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';

function run(file,requireMap={}){
 const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};
 vm.runInNewContext(js,{exports:module.exports,module,require:(name)=>{if(requireMap[name])return requireMap[name];throw new Error(name)},Date,Number,Intl,Map,Set},{filename:file});
 return module.exports;
}

test('sidebar groups cover every view once and keep the original labels',()=>{
 const browse=run('lib/school-browse.ts');
 const program=run('lib/program.ts');
 const radarSource=run('lib/radar.ts');
 const radarSchool=run('lib/radar-school.ts',{'./program':program,'./radar':radarSource});
 const radar=run('lib/radar-filter.ts',{'./radar':radarSource,'./radar-school':radarSchool});
 const timeline=run('lib/program-timeline.ts',{'./program':program});
 const api=run('lib/search-state.ts',{'./school-browse':browse,'./program':program,'./radar-filter':radar,'./program-timeline':timeline});
 const labels=api.viewItems.map(item=>item.label);
 const grouped=api.viewGroups.flatMap(group=>[...group.items]);
 const hidden=api.settingsViews;
 assert.deepEqual([...grouped,...hidden].sort(),[...labels].sort());
 assert.equal(new Set([...grouped,...hidden]).size,labels.length);
 assert.equal(api.viewGroups[0].label,'核心浏览');
 assert.equal(api.viewGroups[1].label,'资讯与规划');
 assert.equal(api.viewGroups.length,2);
 assert.ok(!grouped.includes('API 接入'));
 assert.ok(!grouped.includes('关于数据'));
 assert.ok(!grouped.includes('管理后台'));
 assert.ok(hidden.includes('API 接入'));
});
