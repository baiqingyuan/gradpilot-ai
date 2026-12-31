import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';
const code=ts.transpileModule(await readFile('lib/program.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const exports={};vm.runInNewContext(code,{exports,Date,Number,Intl});
test('a repeated intake sentence is omitted without a space before the closing punctuation',()=>{
 const intake='秋季入学，不能春季入学。已关闭的一轮未在该段写明入学年份；下一轮对应 2028 年秋季入学。';
 const note='美国东部时间（EST）15:00。页面写明申请已于该时点关闭，并将于 2027 年秋季重新开放，对应 2028 年秋季入学。已关闭的一轮未在该段写明入学年份。';
 const out=exports.deadlineNoteBeside(intake,note);
 assert.equal(out,'美国东部时间（EST）15:00。页面写明申请已于该时点关闭，并将于 2027 年秋季重新开放，对应 2028 年秋季入学。');
 assert.equal(out.endsWith('入学。'),true);
 assert.equal(out.includes('已关闭的一轮'),false);
 assert.doesNotMatch(out,/。\s|；$|；。|。。|\s$/);
 assert.equal(exports.deadlineNoteBeside('2027年秋季入学','北美东部时间23:59；适用2027年秋季入学'),'北美东部时间23:59；适用2027年秋季入学');
 assert.equal(exports.deadlineNoteBeside('','说明。 '),'说明。');
});
test('deadline warning waits beyond the date across time zones and rejects invalid dates',()=>{
 const fn=exports.deadlineMayHavePassed;
 assert.equal(fn('2027-01-06',Date.parse('2027-01-07T23:59:59Z')),false);
 assert.equal(fn('2027-01-06',Date.parse('2027-01-08T00:00:00Z')),true);
 assert.equal(fn('2027-02-30',Date.parse('2028-01-01T00:00:00Z')),false);
 assert.equal(fn('',Date.now()),false);
 assert.equal(fn('2026-12-15',Date.parse('2026-12-22T00:00:00Z')),true);
 assert.equal(fn('2026-12-21',Date.parse('2026-12-22T00:00:00Z')),false);
});
test('deadline filters and sorts keep undated records separate from dates that may have passed',()=>{
 const now=Date.parse('2026-12-22T00:00:00Z');
 const rows=[
  {school:'乙大学',name:'乙',deadline:'2027-01-06'},
  {school:'甲大学',name:'甲',deadline:'2026-12-09'},
  {school:'丙大学',name:'丙',deadline:null},
  {school:'丁大学',name:'丁',deadline:'2026-12-31'},
 ];
 assert.equal(exports.matchesDeadlineFilter(rows[1],'可能已过',now),true);
 assert.equal(exports.matchesDeadlineFilter(rows[0],'可能已过',now),false);
 assert.equal(exports.matchesDeadlineFilter(rows[3],'仍有截止日期',now),true);
 assert.equal(exports.matchesDeadlineFilter(rows[2],'截止待核实',now),true);
 assert.equal(exports.matchesDeadlineFilter(rows[0],'全部',now),true);
 assert.equal(exports.deadlineFilterOf('录取概率'),'全部');
 const ordered=[...rows].sort((a,b)=>exports.compareProgramsByDeadline(a,b,now)).map(row=>row.name);
 assert.deepEqual(ordered,['丁','乙','丙','甲']);
 const earlier=exports.earlierRoundMayHavePassed([{label:'第一轮',date:'2026-12-01',note:''},{label:'第二轮',date:'2027-03-01',note:''}],'2027-03-01',now);
 assert.equal(earlier.date,'2026-12-01');
 assert.equal(exports.earlierRoundMayHavePassed([{label:'截止',date:'2026-12-09',note:''}],'2026-12-09',now),null);
});
test('countdown and upcoming lists use only explicit calendar dates',()=>{
 const now=Date.parse('2026-12-30T04:00:00Z');
 assert.equal(exports.deadlineDaysRemaining('2027-01-06',now),7);
 assert.equal(exports.deadlineSoonLabel('2027-01-06',now),'距截止 7 天');
 assert.equal(exports.deadlineSoonLabel('2027-03-22',now),null);
 assert.equal(exports.deadlineSoonLabel('2026-12-16',now),null);
 assert.equal(exports.deadlineSoonLabel('',now),null);
 assert.equal(exports.deadlineSoonLabel('Feb 12',now),null);
 assert.equal(exports.deadlineDaysRemaining('2027-02-30',now),null);
 const rows=[
  {school:'牛津大学',name:'ACS',deadline:'2027-01-06'},
  {school:'纽约大学',name:'MSCS',deadline:null},
  {school:'UCSD',name:'MS',deadline:'2026-12-16'},
  {school:'港大',name:'MSc',deadline:'2027-01-04'},
  {school:'夹具学校',name:'夹具项目',deadline:'2027-01-05',isDemo:true},
 ];
 assert.deepEqual(exports.upcomingDeadlinePrograms(rows,4,now).map(row=>row.name),['MSc','ACS']);
 const verified=[
  {school:'乙',name:'旧',verifiedAt:'2026-11-10'},
  {school:'甲',name:'新',verifiedAt:'2026-12-30'},
  {school:'丙',name:'无'},
 ];
 assert.deepEqual([...verified].sort(exports.compareProgramsByVerified).map(row=>row.name),['新','旧','无']);
 assert.equal(exports.programSortOf('核验'),'核验');
 assert.equal(exports.programSortLabels['截止日期'],'近期截止优先');
});
test('verified overseas schools are searchable by Chinese aliases',()=>{
 for(const [school,alias] of [['University of Oxford','牛津大学'],['Carnegie Mellon University','卡内基梅隆大学'],['Stanford University','斯坦福大学'],['National University of Singapore','新加坡国立大学'],['University of Waterloo','滑铁卢大学'],['Columbia University','哥伦比亚大学'],['ETH Zurich','苏黎世联邦理工学院'],['Cornell University','康奈尔']]){
  assert.ok(exports.programSearchText({school,name:'MS',direction:''}).includes(alias));
 }
});
test('cards show the canonical Chinese name while search keeps shorter aliases',()=>{
 assert.equal(exports.schoolDisplayName('University of Melbourne'),'墨尔本大学');
 assert.equal(exports.schoolDisplayName('The University of Melbourne'),'墨尔本大学');
 assert.equal(exports.schoolDisplayName('National University of Singapore'),'新加坡国立大学');
 assert.equal(exports.schoolDisplayName('未知大学'),'');
 const text=exports.programSearchText({school:'University of Melbourne',name:'MCS',direction:''});
 assert.ok(text.includes('墨尔本大学'));
 assert.ok(text.includes('墨大'));
 assert.ok(text.includes('UniMelb'));
 assert.equal(exports.schoolChineseName('University of Melbourne').includes('UniMelb'),true);
});
test('verification age warning does not infer a change',()=>{
 const now=Date.parse('2027-01-15T00:00:00Z');
 assert.equal(exports.verificationMayBeStale('2026-11-10',now),true);
 assert.equal(exports.verificationMayBeStale('2027-01-01',now),false);
 assert.equal(exports.verificationMayBeStale('',now),false);
});
test('program country filter maps verified institutions and leaves others unlabelled',()=>{
 assert.equal(exports.programCountry({school:'University of Melbourne'}),'澳大利亚');
 assert.equal(exports.programCountry({school:'University of Sydney'}),'澳大利亚');
 assert.equal(exports.programCountry({school:'University of New South Wales'}),'澳大利亚');
 assert.equal(exports.programCountry({school:'Unknown University'}),'未标注');
 assert.ok(exports.programSearchText({school:'University of New South Wales',name:'MIT',direction:''}).includes('新南威尔士大学'));
 assert.ok(exports.programSearchText({school:'武汉大学',name:'计算机技术',direction:''}).includes('武大'));
 assert.ok(exports.programSearchText({school:'清华大学',name:'电子信息',direction:''}).includes('清华'));
 assert.equal(exports.schoolDisplayName('武汉大学'),'武汉大学');
 assert.equal(exports.programCountry({school:'湖南大学'}),'中国内地');
 assert.equal(exports.programCountry({school:'厦门大学'}),'中国内地');
 assert.ok(exports.programSearchText({school:'湖南大学',name:'计算机科学与技术',direction:''}).includes('湖大'));
 assert.ok(exports.programSearchText({school:'厦门大学',name:'人工智能',direction:''}).includes('厦大'));
});
test('direction and study mode filters match the same official direction',()=>{
 const p={direction:'',directions:[{name:'教育管理',study_mode:'非全日制'},{name:'数学教育',study_mode:'全日制'}]};
 assert.equal(exports.matchesProgramFilters(p,'教育管理','非全日制'),true);
 assert.equal(exports.matchesProgramFilters(p,'教育管理','全日制'),false);
 assert.equal(exports.matchesProgramFilters({...p,direction:'教育管理'},'教育管理','全日制'),false);
 assert.equal(exports.matchesProgramFilters(p,'全部','全日制'),true);
 assert.equal(exports.matchesProgramFilters(p,'全部','未标注'),false);
 assert.equal(exports.matchesProgramFilters({direction:'计算机',directions:[]},'计算机','未标注'),true);
 assert.equal(exports.matchesProgramFilters({direction:'计算机',directions:[]},'计算机','全日制'),false);
 assert.equal(exports.matchesProgramFilters({direction:'',directions:[{name:'甲',study_mode:''}]},'甲','未标注'),true);
 assert.equal(exports.matchesProgramFilters(p,'不存在','全部'),false);
});
test('filter options include official directions without treating remarks as directions',()=>{
 const dirs=exports.programDirections([{direction:'人工智能',directions:[{name:'机器学习',study_mode:'全日制',note:'仅统考'}]},{direction:'人工智能',directions:[]}]);
 assert.equal(dirs.length,2);assert.ok(dirs.includes('人工智能'));assert.ok(dirs.includes('机器学习'));assert.ok(!dirs.includes('仅统考'));
});
test('program-level study modes are used without inventing direction rows',()=>{
 const p={direction:'机器学习',studyModes:['全日制'],directions:[]};
 assert.equal(exports.matchesProgramFilters(p,'机器学习','全日制'),true);
 assert.equal(exports.matchesProgramFilters(p,'机器学习','非全日制'),false);
 assert.equal(exports.matchesProgramFilters(p,'全部','未标注'),false);
 assert.equal(exports.programCountry({school:'University College London'}),'英国');
 assert.equal(exports.programCountry({school:'University of Cambridge'}),'英国');
 assert.equal(exports.programCountry({school:'University of Toronto'}),'加拿大');
 assert.equal(exports.programCountry({school:'McGill University'}),'加拿大');
 assert.equal(exports.programCountry({school:'University of California, Berkeley'}),'美国');
 assert.ok(exports.programSearchText({school:'McGill University',name:'MSc',direction:''}).includes('麦吉尔大学'));
 assert.ok(exports.programSearchText({school:'University of California, Berkeley',name:'MS',direction:''}).includes('伯克利'));
});
