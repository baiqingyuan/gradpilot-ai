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

test('agent api store keeps public https endpoints and rejects local addresses',()=>{
 const api=run('lib/agent-api.ts');
 assert.equal(api.publicHttpsBaseUrl('https://api.deepseek.com/'),'https://api.deepseek.com');
 assert.equal(api.publicHttpsBaseUrl('https://api.openai.com/v1/chat/completions'),'https://api.openai.com/v1');
 assert.equal(api.publicHttpsBaseUrl('http://api.deepseek.com'),'');
 assert.equal(api.publicHttpsBaseUrl('https://127.0.0.1/v1'),'');
 assert.equal(api.publicHttpsBaseUrl('https://localhost/v1'),'');
 assert.equal(api.chatCompletionsUrl('https://api.moonshot.cn/v1'),'https://api.moonshot.cn/v1/chat/completions');
 const saved=api.upsertAgent(api.emptyAgentStore(),{id:'a1',name:'我的接口',provider:'deepseek',baseUrl:'https://api.deepseek.com',apiKey:'sk-test-123456',model:'deepseek-chat'});
 assert.equal(saved.activeId,'a1');
 assert.equal(api.activeAgent(saved).model,'deepseek-chat');
 assert.equal(api.readAgentStore(api.serializeAgentStore(saved)).agents.length,1);
 assert.equal(api.maskApiKey('sk-test-123456').includes('sk-'),true);
 assert.equal(api.removeAgent(saved,'a1').agents.length,0);
 const home=readFileSync('components/home-app.tsx','utf8');
 const settings=readFileSync('components/settings-panel.tsx','utf8');
 const nav=readFileSync('lib/search-state.ts','utf8');
 assert.match(home,/API 接入/);
 assert.match(home,/AgentApiPanel/);
 assert.match(settings,/AgentApiPanel/);
 assert.match(settings,/管理后台/);
 assert.match(nav,/settingsViews=\['关于数据','管理后台'\]/);
});
