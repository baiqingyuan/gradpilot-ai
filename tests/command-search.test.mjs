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

test('command search matches school aliases, programs and mentors',()=>{
 const browse=run('lib/school-browse.ts');
 const program=run('lib/program.ts');
 const radarSource=run('lib/radar.ts');
 const radarSchool=run('lib/radar-school.ts',{'./program':program,'./radar':radarSource});
 const radar=run('lib/radar-filter.ts',{'./radar':radarSource,'./radar-school':radarSchool});
 const timeline=run('lib/program-timeline.ts',{'./program':program});
 const search=run('lib/search-state.ts',{'./school-browse':browse,'./program':program,'./radar-filter':radar,'./program-timeline':timeline});
 const api=run('lib/command-search.ts',{'./program':program,'./search-state':search});
 const schools=[
  {id:'whu',name:'武汉大学',aliases:['武大'],city:'武汉',country:'中国内地'},
  {id:'hku',name:'University of Hong Kong',aliases:['HKU'],city:'Hong Kong',country:'中国香港'},
  {id:'bit',name:'北京理工大学',aliases:[],city:'北京',country:'中国内地'},
  {id:'waterloo',name:'University of Waterloo',aliases:['Waterloo'],city:'Waterloo',country:'加拿大'},
  {id:'nyu',name:'New York University',aliases:['NYU'],city:'New York',country:'美国'},
  {id:'nankai',name:'南开大学',aliases:['南开'],city:'天津',country:'中国内地'},
  {id:'cityu',name:'City University of Hong Kong',aliases:['CityU'],city:'Hong Kong',country:'中国香港'},
  {id:'edinburgh',name:'University of Edinburgh',aliases:['Edinburgh'],city:'Edinburgh',country:'英国'},
 ];
 const programs=[
  {id:'waterloo-mmath-cs',school:'University of Waterloo',name:'Computer Science - Master of Math (MMath)',region:'海外',direction:'计算机科学',degree:'硕士',cost:'待核实',requirement:'待核实'},
  {id:'bit-cs',school:'北京理工大学',name:'计算机学院 · 推免',region:'国内',direction:'计算机',degree:'硕士',cost:'待核实',requirement:'待核实'},
  {id:'nyu-mscs',school:'New York University',name:'Master of Science in Computer Science (MSCS)',region:'海外',direction:'计算机科学',degree:'硕士',cost:'待核实',requirement:'待核实'},
 ];
 const mentors=[
  {id:'m1',name:'许斌',school:'清华大学',department:'计算机科学与技术系',fields:['知识图谱']},
  {id:'m2',name:'Yarin Gal',school:'University of Oxford',department:'Computer Science',fields:['机器学习']},
 ];
 assert.equal(api.commandSchoolHits(schools,'武大')[0].schoolId,'whu');
 assert.equal(api.commandSchoolHits(schools,'港大')[0].schoolId,'hku');
 assert.equal(api.commandSchoolHits(schools,'北理')[0].schoolId,'bit');
 assert.equal(api.commandSchoolHits(schools,'滑铁卢')[0].schoolId,'waterloo');
 assert.equal(api.commandSchoolHits(schools,'NYU',24,{programSchools:['New York University'],officialSchools:['New York University']})[0].schoolId,'nyu');
 assert.equal(api.commandSchoolHits(schools,'南开')[0].schoolId,'nankai');
 assert.equal(api.commandSchoolHits(schools,'港城大')[0].schoolId,'cityu');
 assert.equal(api.commandSchoolHits(schools,'爱丁堡')[0].schoolId,'edinburgh');
 assert.equal(api.commandProgramHits(programs,'滑铁卢')[0].programId,'waterloo-mmath-cs');
 assert.equal(api.commandProgramHits(programs,'NYU')[0].programId,'nyu-mscs');
 assert.equal(api.commandMentorHits(mentors,'许斌')[0].mentorQuery,'许斌');
 assert.equal(api.commandViewHits('雷达')[0].view,'信息雷达');
 const groups=api.commandSearchGroups({query:'滑铁卢',schools,programs,mentors});
 assert.ok(groups.some(group=>group.id==='school'));
 assert.ok(groups.some(group=>group.id==='program'));
 assert.equal(api.commandSearchGroups({query:'',schools,programs,mentors})[0].id,'view');
 assert.equal(api.moveCommandIndex(0,-1,3),2);
 assert.equal(api.flattenCommandHits(groups).length>0,true);
});

test('command search ranks covered schools first and previews four hits',()=>{
 const browse=run('lib/school-browse.ts');
 const program=run('lib/program.ts');
 const radarSource=run('lib/radar.ts');
 const radarSchool=run('lib/radar-school.ts',{'./program':program,'./radar':radarSource});
 const radar=run('lib/radar-filter.ts',{'./radar':radarSource,'./radar-school':radarSchool});
 const timeline=run('lib/program-timeline.ts',{'./program':program});
 const search=run('lib/search-state.ts',{'./school-browse':browse,'./program':program,'./radar-filter':radar,'./program-timeline':timeline});
 const api=run('lib/command-search.ts',{'./program':program,'./search-state':search});
 const schools=[
  {id:'nyu',name:'New York University',aliases:['NYU'],city:'New York',country:'美国'},
  {id:'nyu-ad',name:'New York University Abu Dhabi',aliases:['NYU Abu Dhabi'],city:'Abu Dhabi',country:'阿联酋'},
  {id:'nyu-fl',name:'New York University Florence',aliases:['NYU','NYU Florence'],city:'Florence',country:'意大利'},
  {id:'nyu-pa',name:'New York University Paris',aliases:['NYU Paris'],city:'Paris',country:'法国'},
  {id:'nyu-sh',name:'上海纽约大学',aliases:['NYU Shanghai'],city:'上海',country:'中国内地'},
  {id:'ucsd',name:'University of California San Diego',aliases:['UCSD'],city:'San Diego',country:'美国'},
  {id:'ucsd-do',name:'Universidad Católica Santo Domingo',aliases:['UCSD'],city:'Santo Domingo',country:'多米尼加'},
  {id:'hku',name:'University of Hong Kong',aliases:['HKU'],city:'Hong Kong',country:'中国香港'},
  {id:'bit',name:'北京理工大学',aliases:['BIT'],city:'北京',country:'中国内地'},
 ];
 const programs=[
  {id:'nyu-mscs',school:'New York University',name:'Master of Science in Computer Science (MSCS)',region:'海外',direction:'计算机科学',degree:'硕士',cost:'待核实',requirement:'待核实'},
  {id:'ucsd-ms',school:'University of California San Diego',name:'MS in Computer Science · Fall 2027',region:'海外',direction:'计算机科学',degree:'硕士',cost:'待核实',requirement:'待核实'},
  {id:'hku-msc',school:'University of Hong Kong',name:'MSc Computer Science',region:'港澳台',direction:'计算机科学',degree:'硕士',cost:'待核实',requirement:'待核实'},
  {id:'bit-cs',school:'北京理工大学',name:'计算机学院 · 推免',region:'国内',direction:'计算机',degree:'硕士',cost:'待核实',requirement:'待核实'},
 ];
 const coverage={programSchools:programs.map(row=>row.school),officialSchools:['New York University','University of California San Diego','University of Hong Kong','北京理工大学']};
 const nyu=api.commandSchoolHits(schools,'NYU',24,coverage);
 assert.equal(nyu[0].schoolId,'nyu');
 assert.ok(nyu.findIndex(hit=>hit.schoolId==='nyu')<nyu.findIndex(hit=>hit.schoolId==='nyu-fl'));
 assert.equal(api.commandSchoolHits(schools,'UCSD',24,coverage)[0].schoolId,'ucsd');
 assert.equal(api.commandSchoolHits(schools,'港大',24,coverage)[0].schoolId,'hku');
 assert.equal(api.commandSchoolHits(schools,'北理',24,coverage)[0].schoolId,'bit');
 const grouped=api.commandSearchGroups({query:'NYU',schools,programs,mentors:[],officialSchools:coverage.officialSchools});
 const preview=api.previewCommandGroups(grouped);
 const schoolGroup=preview.find(group=>group.id==='school');
 const programGroup=preview.find(group=>group.id==='program');
 assert.ok(schoolGroup.hits.length<=4);
 assert.equal(programGroup.hits[0].programId,'nyu-mscs');
 assert.ok(schoolGroup.hidden>=1);
 assert.equal(api.officialLookupSchoolName('New York University（纽约大学）'),'New York University');
});
