import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import ts from 'typescript';
import vm from 'node:vm';

async function load(path, extras={}){
 const code=ts.transpileModule(await readFile(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};
 const context={exports,module:{exports},require:(name)=>{
  if(name==='./radar')return extras.radar;
  throw new Error(name);
 },AbortSignal,Date,Error,Map,Set,URL,fetch:extras.fetch||fetch,...extras};
 vm.runInNewContext(code,{...context,exports});
 return exports;
}

const radar={radarSources:[{id:'thu',url:'https://yz.tsinghua.edu.cn/zsxx/sszs/tjms.htm',title:'推荐免试招生栏目'}]};

test('source check classifies reachable, blocked and timeout results',async()=>{
 const api=await load('lib/source-check.ts',{radar});
 assert.equal(api.classifySourceCheck(200),'reachable');
 assert.equal(api.classifySourceCheck(403),'blocked');
 assert.equal(api.classifySourceCheck(412),'blocked');
 assert.equal(api.classifySourceCheck(null,true),'error');
 assert.match(api.sourceCheckNote('reachable',200),/官网可访问/);
 assert.match(api.sourceCheckNote('blocked',403),/403\/412/);
 assert.equal(api.extractPageTitle('<html><title> 推荐免试招生栏目 </title></html>'),'推荐免试招生栏目');
 assert.equal(api.radarSourceById('thu').url,'https://yz.tsinghua.edu.cn/zsxx/sszs/tjms.htm');
 assert.equal(api.radarSourceById('https://evil.example'),null);
});

test('source check looks up only registered radar ids and records blocked pages',async()=>{
 const api=await load('lib/source-check.ts',{radar});
 const unknown=await api.checkRadarSource('missing',async()=>{throw new Error('should not fetch')});
 assert.equal(unknown.ok,false);
 assert.match(unknown.note,/未登记/);
 const blocked=await api.checkRadarSource('thu',async(url,init)=>{
  assert.equal(url,'https://yz.tsinghua.edu.cn/zsxx/sszs/tjms.htm');
  assert.equal(init.redirect,'manual');
  return {status:403,headers:{get:()=>'text/html'},text:async()=>'no'};
 });
 assert.equal(blocked.status,'blocked');
 assert.equal(blocked.httpStatus,403);
 assert.equal(blocked.sourceId,'thu');
 const reachable=await api.checkRadarSource('thu',async()=>({status:200,headers:{get:()=>'text/html'},text:async()=>'<title>推荐免试招生栏目</title>'}));
 assert.equal(reachable.ok,true);
 assert.equal(reachable.status,'reachable');
 assert.equal(reachable.pageTitle,'推荐免试招生栏目');
});

test('source check throttle rejects a repeated source within a short window',async()=>{
 const api=await load('lib/source-check.ts',{radar});
 api.resetSourceCheckLimits();
 assert.equal(api.allowSourceCheck('thu',1_000).ok,true);
 assert.equal(api.allowSourceCheck('thu',2_000).ok,false);
 assert.equal(api.allowSourceCheck('pku',2_000).ok,true);
});

test('check route rejects arbitrary urls and unknown source ids',async()=>{
 const route=await readFile('app/api/sources/check/route.ts','utf8');
 assert.match(route,/sourceId/);
 assert.match(route,/不能提交外部地址/);
 assert.match(route,/radarSourceById/);
 assert.doesNotMatch(route,/body\.url/);
 const home=await readFile('components/home-app.tsx','utf8');
 const card=await readFile('components/radar-card.tsx','utf8');
 assert.match(home,/RadarCard/);
 assert.match(card,/立即核验/);
 assert.match(card,/\/api\/sources\/check/);
 assert.match(card,/访问官网/);
});
