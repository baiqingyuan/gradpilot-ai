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

test('radar rows expose the related school without inventing a campus',()=>{
 const radar=run('lib/radar.ts');
 const program=run('lib/program.ts');
 const api=run('lib/radar-school.ts',{'./program':program,'./radar':radar});
 const nyu=radar.radarSources.find(source=>source.id==='nyu-mscs');
 const cmu=radar.radarSources.find(source=>source.id==='cmu');
 const nus=radar.radarSources.find(source=>source.id==='nus');
 const pku=radar.radarSources.find(source=>source.id==='pku');
 assert.equal(api.radarSchoolOf(nyu.institution).label,'纽约大学');
 assert.equal(api.radarSchoolOf(cmu.institution).label,'卡内基梅隆大学');
 assert.equal(api.radarSchoolOf(nus.institution).label,'新加坡国立大学');
 assert.equal(api.radarSchoolOf(pku.institution).school,'北京大学');
 assert.equal(api.radarSchoolOf('未知机构').school,'');
 assert.equal(api.matchesRadarQuery(nyu,'NYU'),true);
 assert.equal(api.matchesRadarQuery(nyu,'纽约大学'),true);
 assert.equal(api.matchesRadarQuery(cmu,'MSCS'),true);
 assert.equal(api.matchesRadarQuery(nus,'MComp'),true);
 assert.equal(api.matchesRadarQuery(nyu,'滑铁卢'),false);
 for(const source of radar.radarSources){
  const mapped=api.radarSchoolOf(source.institution);
  assert.ok(mapped.label);
 }
 const resolve=name=>name==='四川大学'||name==='四川大学教务处'?'scu':name==='清华大学'||name==='清华大学研究生招生网'?'thu':'';
 const scu=api.radarSourcesForSchool(radar.radarSources,'四川大学',resolve);
 assert.ok(scu.some(source=>source.id==='scu-academic'));
 assert.ok(scu.every(source=>source.institution.startsWith('四川大学')));
 assert.equal(api.radarSourcesForSchool(radar.radarSources,'未知大学',resolve).length,0);
});
