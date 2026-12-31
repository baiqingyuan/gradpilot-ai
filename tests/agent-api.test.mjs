import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';

function run(file){
 const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};
 vm.runInNewContext(js,{exports:module.exports,module,URL,Date,Math,JSON},{filename:file});
 return module.exports;
}

test('agent api store keeps public https endpoints and local ollama addresses',()=>{
 const api=run('lib/agent-api.ts');
 assert.equal(api.publicHttpsBaseUrl('https://api.deepseek.com/'),'https://api.deepseek.com');
 assert.equal(api.publicHttpsBaseUrl('https://api.openai.com/v1/chat/completions'),'https://api.openai.com/v1');
 assert.equal(api.publicHttpsBaseUrl('http://api.deepseek.com'),'');
 assert.equal(api.publicHttpsBaseUrl('https://127.0.0.1/v1'),'');
 assert.equal(api.publicHttpsBaseUrl('https://localhost/v1'),'');
 assert.equal(api.allowedAgentBaseUrl('http://localhost:11434/v1'),'http://localhost:11434/v1');
 assert.equal(api.allowedAgentBaseUrl('http://127.0.0.1:11434/v1'),'http://127.0.0.1:11434/v1');
 assert.equal(api.allowedAgentBaseUrl('http://192.168.1.8/v1'),'');
 assert.equal(api.allowedAgentBaseUrl('https://api.anthropic.com/v1'),'https://api.anthropic.com/v1');
 assert.equal(api.chatCompletionsUrl('https://api.moonshot.cn/v1'),'https://api.moonshot.cn/v1/chat/completions');
 assert.equal(api.anthropicMessagesUrl('https://api.anthropic.com/v1'),'https://api.anthropic.com/v1/messages');
 assert.equal(api.protocolOf('anthropic','https://api.anthropic.com/v1'),'anthropic');
 assert.equal(api.protocolOf('gemini','https://generativelanguage.googleapis.com/v1beta/openai'),'openai');
 assert.equal(api.protocolOf('gemini','https://generativelanguage.googleapis.com/v1beta'),'gemini');
 assert.equal(api.agentProviders.length>=14,true);
 assert.equal(api.providerOf('siliconflow').baseUrl,'https://api.siliconflow.cn/v1');
 assert.equal(api.providerOf('openrouter').baseUrl,'https://openrouter.ai/api/v1');
 assert.equal(api.providerOf('zhipu').baseUrl,'https://open.bigmodel.cn/api/paas/v4');
 assert.equal(api.providerOf('volcengine').baseUrl,'https://ark.cn-beijing.volces.com/api/v3');
 assert.equal(api.providerOf('ollama').baseUrl,'http://localhost:11434/v1');
 const saved=api.upsertAgent(api.emptyAgentStore(),{id:'a1',name:'我的接口',provider:'deepseek',baseUrl:'https://api.deepseek.com/v1',apiKey:'sk-test-123456',model:'deepseek-chat'});
 assert.equal(saved.activeId,'a1');
 assert.equal(api.activeAgent(saved).model,'deepseek-chat');
 assert.equal(api.activeAgent(saved).protocol,'openai');
 assert.equal(api.readAgentStore(api.serializeAgentStore(saved)).agents.length,1);
 assert.equal(api.maskApiKey('sk-test-123456').includes('sk-'),true);
 assert.equal(api.removeAgent(saved,'a1').agents.length,0);
 const local=api.upsertAgent(api.emptyAgentStore(),{id:'o1',name:'本地',provider:'ollama',baseUrl:'http://localhost:11434/v1',apiKey:'ollama',model:'llama3.2'});
 assert.equal(local.agents[0].baseUrl,'http://localhost:11434/v1');
 const home=readFileSync('components/home-app.tsx','utf8');
 const settings=readFileSync('components/settings-panel.tsx','utf8');
 const nav=readFileSync('lib/search-state.ts','utf8');
 const panel=readFileSync('components/agent-api-panel.tsx','utf8');
 assert.match(home,/API 接入设置/);
 assert.match(home,/openSettings\('api'\)/);
 assert.doesNotMatch(home,/onClick=\{\(\)=>S\('API 接入'\)\}/);
 assert.match(settings,/AgentApiPanel/);
 assert.match(settings,/管理后台/);
 assert.match(nav,/settingsViews=\['API 接入','关于数据','管理后台'\]/);
 assert.match(nav,/items:\['信息雷达','行动清单','升学顾问'\]/);
 assert.match(panel,/获取可用模型/);
 assert.match(panel,/agent-provider-chip/);
 assert.match(panel,/手动输入模型 ID/);
});
