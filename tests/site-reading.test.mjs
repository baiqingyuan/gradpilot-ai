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

test('role labels keep the official wording beside a reliable Chinese rank',()=>{
 const {presentRole,presentSchoolName}=run('lib/role-label.ts');
 const associate=presentRole('Associate Professor');
 assert.equal(associate.primary,'副教授');
 assert.equal(associate.note,'官网原文：Associate Professor');
 assert.equal(presentRole('Lecturer in Computer Sciences (Education Focused)').primary,'讲师');
 assert.match(presentRole('Lecturer in Computer Sciences (Education Focused)').note,/官网原文/);
 assert.equal(presentRole('教授').note,'');
 assert.match(presentRole('Nanyang Assistant Professor').note,/没有可靠的中文对照/);
 assert.match(presentRole("Provost's Chair Professor").note,/没有可靠的中文对照/);
 assert.match(presentRole('Chair Professor and Head').note,/没有可靠的中文对照/);
 assert.equal(presentRole('Chair Professor').primary,'讲座教授');
 assert.equal(presentRole('副教授；Vice-Dean').note,'中英混合，按官网原文保留。');
 const sydney=presentSchoolName('University of Sydney','悉尼大学');
 assert.equal(sydney.primary,'悉尼大学');
 assert.equal(sydney.note,'校名原文：University of Sydney');
 assert.equal(presentSchoolName('南京大学','').note,'');
 assert.match(presentSchoolName('Example College','').note,/保留原文/);
});

test('school browse stays focused until a person searches or opens the full catalog',()=>{
 const {catalogIsFocused,catalogSchoolHeading,focusedCatalogIncludes,emptySchoolBrowse}=run('lib/school-browse.ts');
 assert.equal(catalogSchoolHeading('复旦大学','','Fudan University 復旦大學'.split(' ')),'复旦大学');
 assert.equal(catalogSchoolHeading('复旦大学','',['復旦大學']),'复旦大学');
 assert.equal(catalogSchoolHeading('University of Melbourne','墨尔本大学',['墨大']),'墨尔本大学');
 const base={q:'',country:'全部',province:'全部',tag:'全部',coverage:'全部',catalog:'focused'};
 assert.equal(catalogIsFocused(base),true);
 assert.equal(catalogIsFocused({...base,q:'清华'}),false);
 assert.equal(catalogIsFocused({...base,catalog:'all'}),false);
 assert.equal(catalogIsFocused({...base,country:'中国内地'}),false);
 assert.equal(catalogIsFocused({...base,coverage:'programmes'}),false);
 assert.equal(focusedCatalogIncludes('directory'),false);
 assert.equal(focusedCatalogIncludes('both'),true);
 assert.equal(focusedCatalogIncludes('sources'),true);
 assert.equal(emptySchoolBrowse.catalog,'focused');
 assert.equal(emptySchoolBrowse.light,'全部');
 assert.equal(catalogIsFocused({...base,light:'programmes'}),true);
});

test('shared links keep the active view and do not invent a readership',()=>{
 const browse=run('lib/school-browse.ts');
 const program=run('lib/program.ts');
 const radarSource=run('lib/radar.ts');
 const radarSchool=run('lib/radar-school.ts',{'./program':program,'./radar':radarSource});
 const radar=run('lib/radar-filter.ts',{'./radar':radarSource,'./radar-school':radarSchool});
 const timeline=run('lib/program-timeline.ts',{'./program':program});
 const api=run('lib/search-state.ts',{'./school-browse':browse,'./program':program,'./radar-filter':radar,'./program-timeline':timeline});
 const search=api.searchRecord({
  page:'院校搜索',query:'',region:'全部',place:'全部',direction:'全部',mode:'全部',degree:'全部',onlyFav:false,detail:null,lookup:'',
  school:{...browse.emptySchoolBrowse,q:'清华',page:2},
  mentor:{q:'',school:'全部',related:false},radar:'全部',compare:['nus-mcomp'],
 });
 assert.equal(search.v,'schools');
 assert.equal(search.q,'清华');
 assert.equal(search.page,'2');
 assert.equal(search.cmp,'nus-mcomp');
 const again=api.schoolBrowseFromSearch(search);
 assert.equal(again.q,'清华');
 assert.equal(again.page,2);
 assert.equal(again.light,'全部');
 const lightSearch=api.searchRecord({
  page:'院校搜索',query:'',region:'全部',place:'全部',direction:'全部',mode:'全部',degree:'全部',onlyFav:false,detail:null,lookup:'',
  school:{...browse.emptySchoolBrowse,light:'programmes'},
  mentor:{q:'',school:'全部',related:false},radar:'全部',compare:[],
 });
 assert.equal(lightSearch.light,'programmes');
 assert.equal(api.schoolBrowseFromSearch(lightSearch).light,'programmes');
 assert.equal(api.pageTitle(search),'GradPilot · 院校搜索：清华');
 assert.equal(api.pageTitle({v:'programs',pid:'cmu-mscs-fall2027'}),'GradPilot · 项目详情');
 assert.equal(api.pageTitle({v:'schools',id:'school-1'}),'GradPilot · 院校详情');
 assert.equal(api.pageTitle({v:'about'}),'GradPilot · 关于数据');
 assert.doesNotMatch(api.pageDescription(),/用户|背书|万人/);
 assert.match(api.pageDescription(),/不估计录取概率/);
 assert.match(api.pageDescription({v:'mentors'}),/名录不是当年招生名单/);
 assert.match(api.pageDescription({v:'about'}),/不估计录取概率/);
 const programs=api.programStateFromSearch({v:'programs',region:'海外',mode:'未标注',fav:'1',pid:'oxford-acs',lookup:'港大'});
 assert.equal(programs.region,'海外');
 assert.equal(programs.mode,'未标注');
 assert.equal(programs.onlyFav,true);
 assert.equal(programs.detail,'oxford-acs');
 assert.equal(programs.lookup,'港大');
 assert.equal(api.programStateFromSearch({v:'schools',q:'清华'}).query,'');
 const round=api.searchRecord({
  page:'项目探索',query:'港大',region:'海外',place:'全部',direction:'全部',mode:'未标注',degree:'全部',onlyFav:true,detail:'oxford-acs',lookup:'港大',
  school:browse.emptySchoolBrowse,mentor:{q:'',school:'全部',related:false},radar:'全部',compare:[],
 });
 assert.equal(api.programStateFromSearch(round).query,'港大');
 assert.equal(api.programStateFromSearch(round).onlyFav,true);
 const timed=api.programStateFromSearch({v:'programs',due:'可能已过',sort:'截止日期',page:'3'});
 assert.equal(timed.due,'可能已过');
 assert.equal(timed.sort,'截止日期');
 assert.equal(timed.page,3);
 assert.equal(api.programStateFromSearch({v:'programs',due:'昨天',sort:'录取率',page:'0'}).due,'全部');
 assert.equal(api.programStateFromSearch({v:'programs',due:'昨天',sort:'录取率',page:'0'}).sort,'相关');
 assert.equal(api.programStateFromSearch({v:'programs',due:'昨天',sort:'录取率',page:'0'}).page,1);
 assert.equal(api.programStateFromSearch({v:'programs',layout:'timeline'}).layout,'timeline');
 assert.equal(api.programStateFromSearch({v:'programs',layout:'cards'}).layout,'list');
 const layoutRound=api.searchRecord({
  page:'项目探索',query:'',region:'全部',place:'全部',direction:'全部',mode:'全部',degree:'全部',onlyFav:false,detail:null,lookup:'',
  due:'全部',sort:'相关',programPage:1,layout:'timeline',
  school:browse.emptySchoolBrowse,mentor:{q:'',school:'全部',related:false,page:1},radar:'全部',compare:[],
 });
 assert.equal(layoutRound.layout,'timeline');
 const timedRound=api.searchRecord({
  page:'项目探索',query:'',region:'全部',place:'全部',direction:'全部',mode:'全部',degree:'全部',onlyFav:false,detail:null,lookup:'',
  due:'仍有截止日期',sort:'学校',programPage:2,
  school:browse.emptySchoolBrowse,mentor:{q:'',school:'全部',related:false,page:1},radar:'全部',compare:[],
 });
 assert.equal(timedRound.due,'仍有截止日期');
 assert.equal(timedRound.sort,'学校');
 assert.equal(timedRound.page,'2');
 assert.equal(api.mentorStateFromSearch({v:'mentors',page:'4'}).page,4);
 const mentorRound=api.searchRecord({
  page:'导师搜索',query:'',region:'全部',place:'全部',direction:'全部',mode:'全部',degree:'全部',onlyFav:false,detail:null,lookup:'',
  school:browse.emptySchoolBrowse,mentor:{q:'清华',school:'清华大学',related:false,page:1,region:'中国内地',direction:'知识图谱'},radar:'全部',compare:[],
 });
 assert.equal(mentorRound.v,'mentors');
 assert.equal(mentorRound.region,'中国内地');
 assert.equal(mentorRound.direction,'知识图谱');
 assert.equal(api.mentorStateFromSearch(mentorRound).region,'中国内地');
 assert.equal(api.mentorStateFromSearch(mentorRound).direction,'知识图谱');
 const radarSearch=api.searchRecord({
  page:'信息雷达',query:'',region:'全部',place:'全部',direction:'全部',mode:'全部',degree:'全部',onlyFav:false,detail:null,lookup:'',
  school:browse.emptySchoolBrowse,mentor:{q:'',school:'全部',related:false,page:1},radar:'海外',radarQuery:'NYU',compare:[],
 });
 assert.equal(radarSearch.v,'radar');
 assert.equal(radarSearch.cat,'海外');
 assert.equal(radarSearch.q,'NYU');
 assert.equal(api.radarQueryFromSearch(radarSearch),'NYU');
 assert.equal(api.pageTitle(radarSearch),'GradPilot · 信息雷达：NYU');
});

test('database messages distinguish a missing configuration from a failed connection',()=>{
 const {programStatusNote,facultyStatusNote}=run('lib/data-status.ts');
 assert.match(programStatusNote('snapshot'),/没有配置数据库/);
 assert.match(programStatusNote('partial'),/暂时连不上/);
 assert.doesNotMatch(programStatusNote('snapshot'),/没加载出来/);
 assert.match(facultyStatusNote('partial','unconfigured',12),/没有配置数据库/);
 assert.match(facultyStatusNote('partial','unreachable',12),/暂时连不上/);
});
