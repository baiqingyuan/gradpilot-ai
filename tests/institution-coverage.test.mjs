import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';
import ts from 'typescript';

async function load(path,dependencies={}){
 const exports={};
 const {outputText}=ts.transpileModule(await readFile(path,'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
 });
 vm.runInNewContext(outputText,{exports,require:(name)=>dependencies[name],Date,Map,Set,Intl});
 return exports;
}

const program=await load('lib/program.ts');
const {institutionResolver,summarizeInstitutionCoverage,coverageKind,coverageMatches}=await load('lib/institution-coverage.ts',{'./program':program});
const now=Date.parse('2026-11-18T12:00:00Z');
const schools=[
 {id:'city',name:'City University of Hong Kong',aliases:['CityU','共享别名']},
 {id:'other',name:'Other University',aliases:['共享别名','City University of Hong Kong']},
 {id:'sources',name:'有入口的大学',aliases:[]},
 {id:'directory',name:'只有目录的大学',aliases:[]},
];

test('school matching prefers an exact name and rejects ambiguous aliases and campus substrings',()=>{
 const resolve=institutionResolver(schools);
 assert.equal(resolve('City University of Hong Kong'),'city');
 assert.equal(resolve('港城大'),'city');
 assert.equal(resolve('  CityU  '),'city');
 assert.equal(resolve('共享别名'),undefined);
 assert.equal(resolve('City University of Hong Kong (Dongguan)'),undefined);
 assert.equal(resolve('不存在的大学'),undefined);
});

test('coverage counts actual records and dates without classifying demos as data',()=>{
 const resolve=institutionResolver(schools);
 const verified={id:'p1',school:'City University of Hong Kong',sourceKind:'official_checked',verifiedAt:'2026-11-18'};
 const rows=summarizeInstitutionCoverage(resolve,[
   verified,verified,
   {id:'p2',school:'CityU',sourceKind:'catalogue_snapshot',verifiedAt:'2026-09-01'},
   {id:'p3',school:'Other University',sourceKind:'official_checked',verifiedAt:'2026-11-19'},
   {id:'demo',school:'有入口的大学',isDemo:true},
 ],[
   {key:'cs',school:'CityU',entries:52,withDirections:51,retrievedAt:'2026-11-17T02:00:00Z'},
   {key:'ds',school:'港城大',entries:32,withDirections:32,retrievedAt:'2026-11-18T03:00:00Z'},
 ],[{school:'港城大'}],['有入口的大学'],now);
 const city=rows.get('city');
 assert.equal(city.programmes.length,2);
 assert.equal(city.verifiedProgrammes,1);
 assert.equal(city.catalogueProgrammes,1);
 assert.equal(city.olderProgrammes,1);
 assert.equal(city.newestProgrammeCheck,'2026-11-18');
 assert.equal(city.facultyRecords,84);
 assert.equal(city.facultyWithDirections,83);
 assert.equal(city.newestFacultySnapshot,'2026-11-18T03:00:00Z');
 assert.equal(city.manualResearchers,1);
 assert.equal(rows.get('other').verifiedProgrammes,0);
 assert.equal(rows.get('other').newestProgrammeCheck,null);
 assert.equal(coverageKind(city),'both');
 assert.ok(coverageMatches(city,'programmes'));
 assert.ok(coverageMatches(city,'researchers'));
 assert.equal(coverageKind(rows.get('sources')),'sources');
 assert.equal(coverageKind(rows.get('directory')),'directory');
});

test('current verified programme schools all resolve to real catalog records',async()=>{
 const institutions=JSON.parse(gunzipSync(await readFile('public/data/universities.json.gz')));
 const resolve=institutionResolver(institutions);
 const programmes=JSON.parse(await readFile('data/verified-programs.json','utf8'));
 for(const school of new Set(programmes.map(row=>row.school)))assert.ok(resolve(school),school);
});
