import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';
const code=ts.transpileModule(await readFile('lib/program.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const exports={};vm.runInNewContext(code,{exports,Date,Number});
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
});
test('verified overseas schools are searchable by Chinese aliases',()=>{
 for(const [school,alias] of [['University of Oxford','牛津大学'],['Carnegie Mellon University','卡内基梅隆大学'],['Stanford University','斯坦福大学'],['National University of Singapore','新加坡国立大学']]){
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
});
