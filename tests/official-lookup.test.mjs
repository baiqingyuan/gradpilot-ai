import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
const source=await readFile(new URL('../app/api/official-lookup/route.ts',import.meta.url),'utf8');
const links=JSON.parse(await readFile(new URL('../data/official-lookup.json',import.meta.url),'utf8'));
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function setup(){const exports={};const context={exports,require:(name)=>{if(name==='@/data/official-lookup.json')return {default:links};assert.equal(name,'next/server');return {NextResponse:{json:(data,opts={})=>({data,...opts})}}},URL};vm.runInNewContext(js,context);return exports.GET}
test('finds verified sources without fetching external content',async()=>{
 const get=setup();const result=await get(new Request('https://example.com/api?q='+encodeURIComponent('牛津')));
 assert.equal(result.data.results[0].id,'oxford-acs');assert.equal(result.data.results[0].verifiedAt,'2026-11-06');assert.match(result.headers['Cache-Control'],/s-maxage/);
 const cmu=await get(new Request('https://example.com/api?q=cmu'));assert.equal(cmu.data.results[0].id,'cmu-mscs');assert.equal(cmu.data.results[0].verifiedAt,'2026-12-22');
 const unsupported=await get(new Request('https://example.com/api?q='+encodeURIComponent('牛津法律')));assert.equal(unsupported.data.status,'unsupported');
 for(const [q,id] of [['牛津大学','oxford-acs'],['卡内基梅隆大学','cmu-mscs'],['University of Oxford','oxford-acs']]){
  const named=await get(new Request('https://example.com/api?q='+encodeURIComponent(q)));
  assert.equal(named.data.results.length,1,q);assert.equal(named.data.results[0].id,id);
 }
 const nus=await get(new Request('https://example.com/api?q='+encodeURIComponent('新加坡国立大学')));
 assert.deepEqual(nus.data.results.map(r=>r.id),['nus-mcomp','nus-mcomp-ai','nus-phd-application','nus-mcomp-cs']);
 const gatech=await get(new Request('https://example.com/api?q='+encodeURIComponent('佐治亚理工')));
 assert.equal(gatech.data.results[0].id,'gatech-mscs');assert.equal(gatech.data.results[0].verifiedAt,'2026-12-22');
 const ruc=await get(new Request('https://example.com/api?q='+encodeURIComponent('人大 高瓴')));
 assert.ok(ruc.data.results.some(r=>r.id==='ruc-ai-academic-master'));
 const hunan=await get(new Request('https://example.com/api?q='+encodeURIComponent('湖大 推免')));
 assert.ok(hunan.data.results.some(r=>r.id==='hnu-cs-recommend-2027'));
 const xiamen=await get(new Request('https://example.com/api?q='+encodeURIComponent('厦大 港澳台')));
 assert.equal(xiamen.data.results[0].id,'xmu-informatics-hmt-2027');
 const tsinghua=await get(new Request('https://example.com/api?q='+encodeURIComponent('清华')));
 assert.deepEqual(tsinghua.data.results.map(r=>r.id),['tsinghua-recommend-catalog-2027','thu-cs-recommend-catalog-2027','thu-software-recommend-catalog-2027','thu-cyber-recommend-catalog-2027','thu-iiis-recommend-catalog-2027']);
 assert.equal(tsinghua.data.results[0].verifiedAt,'2026-12-25');
 assert.equal(tsinghua.data.results[0].program,'清华大学2027年硕士研究生招生专业目录_推荐免试');
 const cambridge=await get(new Request('https://example.com/api?q='+encodeURIComponent('剑桥')));
 assert.deepEqual(cambridge.data.results.map(r=>r.id),['cambridge-mphil-acs','cambridge-phd-cs']);
 const nankai=await get(new Request('https://example.com/api?q='+encodeURIComponent('南开')));
 assert.equal(nankai.data.results.length,1);assert.equal(nankai.data.results[0].id,'nankai-recommend-notice-2027');assert.equal(nankai.data.results[0].verifiedAt,'2026-12-22');
 const uiuc=await get(new Request('https://example.com/api?q='+encodeURIComponent('伊利诺伊')));
 assert.deepEqual(uiuc.data.results.map(r=>r.id),['uiuc-ms-program','uiuc-mcs-urbana']);
 assert.ok(cambridge.data.results.every(r=>r.verifiedAt==='2026-12-22'&&r.url.startsWith('https://www.cst.cam.ac.uk/')));
 const stanford=await get(new Request('https://example.com/api?q='+encodeURIComponent('斯坦福')));
 assert.equal(stanford.data.results.length,1);assert.equal(stanford.data.results[0].id,'stanford-deadlines');assert.equal(stanford.data.results[0].program,'Graduate Application Deadlines');
 const bjtu=await get(new Request('https://example.com/api?q='+encodeURIComponent('北交大')));
 assert.equal(bjtu.data.results[0].id,'bjtu-recommend-2027');
 const imperialAi=await get(new Request('https://example.com/api?q='+encodeURIComponent('帝国理工 人工智能')));
 assert.ok(imperialAi.data.results.some(r=>r.id==='imperial-ai-msc'));
 const bit=await get(new Request('https://example.com/api?q='+encodeURIComponent('北理工 推免')));
 assert.ok(bit.data.results.some(r=>r.id==='bit-cs-recommend-2027'));
 const waterloo=await get(new Request('https://example.com/api?q='+encodeURIComponent('滑铁卢')));
 assert.equal(waterloo.data.results[0].id,'waterloo-mmath-cs');
 const columbia=await get(new Request('https://example.com/api?q='+encodeURIComponent('哥大')));
 assert.equal(columbia.data.results[0].id,'columbia-cs-ms');
 assert.ok(links.every(s=>s.id&&s.school&&s.program&&s.url.startsWith('https://')&&/^\d{4}-\d{2}-\d{2}$/.test(s.verifiedAt)));
});
test('rejects empty or excessive queries',async()=>{
 const get=setup();for(const q of ['a','x'.repeat(101)])assert.equal((await get(new Request('https://example.com/api?q='+q))).status,400);
});
