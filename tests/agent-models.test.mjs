import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';

function run(file,requireMap={}){
 const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};
 vm.runInNewContext(js,{
  exports:module.exports,
  module,
  require:(name)=>{if(requireMap[name])return requireMap[name];throw new Error(name)},
  URL,Date,Math,JSON,AbortSignal,fetch,
 },{filename:file});
 return module.exports;
}

test('model list parsers keep every unique id and support search fallback',()=>{
 const api=run('lib/agent-api.ts');
 const models=run('lib/agent-models.ts',{'./agent-api':api});
 const openai=models.parseOpenAIModels({data:[{id:'gpt-4o'},{id:'gpt-4o-mini'},{id:'gpt-4o'}]});
 assert.equal(openai.map(item=>item.id).join(','),'gpt-4o,gpt-4o-mini');
 const anthropic=models.parseAnthropicModels({data:[{id:'claude-sonnet-4-5',display_name:'Claude Sonnet 4.5'}]});
 assert.equal(anthropic[0].name,'Claude Sonnet 4.5');
 const gemini=models.parseGeminiModels({models:[
  {name:'models/gemini-2.0-flash',displayName:'Gemini 2.0 Flash',supportedGenerationMethods:['generateContent']},
  {name:'models/embedding-001',displayName:'Embedding',supportedGenerationMethods:['embedContent']},
 ]});
 assert.equal(gemini.map(item=>item.id).join(','),'gemini-2.0-flash');
 assert.equal(models.filterModels(openai,'mini').length,1);
 assert.equal(models.presetModels('deepseek').some(item=>item.id==='deepseek-chat'),true);
 assert.match(models.modelListError(401),/密钥无效/);
 assert.match(models.modelListError(404),/没有提供模型列表/);
});

test('model list fetch uses provider headers and never needs to echo the key',async()=>{
 const api=run('lib/agent-api.ts');
 const models=run('lib/agent-models.ts',{'./agent-api':api});
 const calls=[];
 const ok=await models.fetchProviderModels({
  provider:'openai',
  baseUrl:'https://api.openai.com/v1',
  apiKey:'sk-secret-key',
  fetchImpl:async(url,init)=>{
   calls.push({url,headers:init.headers});
   return {ok:true,status:200,json:async()=>({data:[{id:'gpt-4o-mini'},{id:'gpt-4.1'}]})};
  },
 });
 assert.equal(ok.ok,true);
 assert.equal(ok.count,2);
 assert.equal(calls[0].url,'https://api.openai.com/v1/models');
 assert.equal(calls[0].headers.Authorization,'Bearer sk-secret-key');
 const denied=await models.fetchProviderModels({
  provider:'anthropic',
  baseUrl:'https://api.anthropic.com/v1',
  apiKey:'sk-ant-secret',
  fetchImpl:async(url,init)=>{
   calls.push({url,headers:init.headers});
   return {ok:false,status:401,json:async()=>({})};
  },
 });
 assert.equal(denied.ok,false);
 assert.match(denied.error,/密钥无效/);
 assert.equal(denied.error.includes('sk-ant-secret'),false);
 assert.equal(calls[1].headers['x-api-key'],'sk-ant-secret');
 assert.equal(calls[1].headers['anthropic-version'],'2023-06-01');
 const local=await models.fetchProviderModels({
  provider:'ollama',
  baseUrl:'http://localhost:11434/v1',
  apiKey:'ollama',
  fetchImpl:async()=>({ok:true,status:200,json:async()=>({data:[{id:'llama3.2'}]})}),
 });
 assert.equal(local.ok,true);
 assert.equal(local.models[0].id,'llama3.2');
 const blocked=await models.fetchProviderModels({provider:'custom',baseUrl:'http://example.com/v1',apiKey:'sk'});
 assert.equal(blocked.ok,false);
 assert.match(blocked.error,/HTTPS/);
 const route=readFileSync('app/api/advisor/models/route.ts','utf8');
 const chat=readFileSync('lib/agent-chat.ts','utf8');
 assert.match(route,/fetchProviderModels/);
 assert.match(route,/resolveModelsEndpoint/);
 assert.doesNotMatch(route,/console\.(log|info|debug|error)/);
 assert.match(chat,/anthropic/);
 assert.match(chat,/x-goog-api-key/);
});
