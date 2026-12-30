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

test('radar filters keep old links and split recommend, exam and overseas sources',()=>{
 const radar=run('lib/radar.ts');
 const program=run('lib/program.ts');
 const school=run('lib/radar-school.ts',{'./program':program,'./radar':radar});
 const api=run('lib/radar-filter.ts',{'./radar':radar,'./radar-school':school});
 assert.equal(api.radarFilterOf('四川大学推免资格'),'推免');
 assert.equal(api.radarFilterOf('海外申请'),'海外');
 assert.equal(api.radarFilterOf('统考'),'统考');
 const sources=radar.radarSources;
 assert.ok(sources.filter(source=>api.matchesRadarFilter(source,'推免')).some(source=>source.id==='scu-academic'));
 assert.ok(sources.filter(source=>api.matchesRadarFilter(source,'推免')).some(source=>source.id==='bit-cs-recommend-2027'));
 assert.ok(sources.filter(source=>api.matchesRadarFilter(source,'统考')).some(source=>source.id==='seu-masters-2027'));
 assert.ok(sources.filter(source=>api.matchesRadarFilter(source,'海外')).every(source=>source.category==='海外申请'));
 assert.equal(sources.filter(source=>api.matchesRadarFilter(source,'全部')).length,sources.length);
 assert.equal(sources.filter(source=>api.matchesRadarFilter(source,'国内院校接收')).every(source=>source.category==='国内院校接收'),true);
 const counts=api.radarFilterCounts(sources);
 assert.equal(counts['全部'],sources.length);
 assert.ok(counts['推免']>0);
 assert.ok(counts['统考']>0);
 assert.ok(counts['海外']>0);
 const nyu=api.radarFilterCounts(sources,'NYU');
 assert.equal(nyu['海外']>=1,true);
 assert.equal(nyu['全部']<counts['全部'],true);
});
