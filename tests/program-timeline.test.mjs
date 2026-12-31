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

const program=run('lib/program.ts');
const timeline=run('lib/program-timeline.ts',{'./program':program});

test('timeline keeps only explicit calendar deadlines and groups by month',()=>{
 const now=Date.parse('2026-12-30T04:00:00Z');
 assert.equal(timeline.programLayoutOf('timeline'),'timeline');
 assert.equal(timeline.programLayoutOf('cards'),'list');
 assert.equal(timeline.isExplicitDeadline('2027-01-31'),true);
 assert.equal(timeline.isExplicitDeadline('2027-02-30'),false);
 assert.equal(timeline.isExplicitDeadline('December 15'),false);
 assert.equal(timeline.deadlineMonthLabel('2027-01'),'2027 年 1 月');
 assert.equal(timeline.deadlineDaysLabel('2027-01-06',now),'距截止 7 天');
 assert.equal(timeline.deadlineDaysLabel('2026-12-30',now),'今天截止');
 assert.equal(timeline.deadlineDaysLabel('2026-12-16',now),'已过 14 天');
 assert.equal(timeline.deadlineDaysLabel('',now),'');
 const rows=[
  {id:'a',school:'牛津大学',name:'ACS',deadline:'2027-01-06'},
  {id:'b',school:'港大',name:'MSc',deadline:'2027-01-31'},
  {id:'c',school:'纽约大学',name:'MSCS',deadline:null},
  {id:'d',school:'UCSD',name:'MS',deadline:'2026-12-16'},
  {id:'e',school:'夹具学校',name:'夹具项目',deadline:'2027-01-05',isDemo:true},
  {id:'f',school:'剑桥',name:'MPhil',deadline:'2027-02-25'},
 ];
 const grouped=timeline.groupProgramsByDeadlineMonth(rows,now);
 assert.equal(grouped.upcoming.map(group=>group.label).join('|'),'2026 年 12 月|2027 年 1 月|2027 年 2 月');
 assert.equal(grouped.upcoming[1].programs.map(row=>row.name).join('|'),'ACS|MSc');
 assert.equal(grouped.passed.length,0);
 const later=timeline.groupProgramsByDeadlineMonth(rows,Date.parse('2027-01-04T04:00:00Z'));
 assert.equal(later.passed[0].label,'2026 年 12 月');
 assert.equal(timeline.passedTimelineCount(later.passed),1);
 assert.equal(later.upcoming.map(group=>group.label).join('|'),'2027 年 1 月|2027 年 2 月');
 assert.ok(!grouped.upcoming.concat(grouped.passed).some(group=>group.programs.some(row=>!row.deadline||row.isDemo)));
});
