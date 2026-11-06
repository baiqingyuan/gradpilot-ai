import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

const source=await readFile(new URL('../lib/catalog-cache.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function setup({stored=null,failStorage=false}={}) {
 let saved=stored,requests=0;
 const cache={match:async()=>saved?.clone(),delete:async()=>{saved=null;return true},put:async(_key,response)=>{saved=response.clone()}};
 const caches={open:async()=>{if(failStorage)throw Error('storage blocked');return cache}};
 const sandbox={exports:{},window:{caches},caches,Response,Blob,TextDecoder,Uint8Array,DecompressionStream,fetch:async()=>{requests++;return new Response(JSON.stringify([{id:'school'}]))}};
 vm.runInNewContext(js,sandbox);
 return {load:sandbox.exports.loadCatalog,requests:()=>requests,cached:()=>saved};
}
test('catalog is fetched once and reused in the same page session',async()=>{
 const state=setup();
 const [a,b]=await Promise.all([state.load(),state.load()]);
 assert.equal(a[0].id,'school');assert.equal(b[0].id,'school');assert.equal(state.requests(),1);assert.ok(state.cached());
});
test('valid persistent cache avoids a network request',async()=>{
 const state=setup({stored:new Response('[{"id":"cached"}]')});
 assert.equal((await state.load())[0].id,'cached');assert.equal(state.requests(),0);
});
test('invalid or unavailable cache falls back to the network',async()=>{
 for (const options of [{stored:new Response('broken')},{failStorage:true}]) {
  const state=setup(options);assert.equal((await state.load())[0].id,'school');assert.equal(state.requests(),1);
 }
});
