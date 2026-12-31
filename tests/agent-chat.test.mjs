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
  URL,Date,Math,JSON,
 },{filename:file});
 return module.exports;
}

test('advisor chat helpers speak openai, anthropic and gemini without leaking secrets',()=>{
 const api=run('lib/agent-api.ts');
 const chat=run('lib/agent-chat.ts',{'./agent-api':api});
 assert.equal(chat.chatEndpoint('https://api.openai.com/v1','openai','gpt-4o-mini'),'https://api.openai.com/v1/chat/completions');
 assert.equal(chat.chatEndpoint('https://api.anthropic.com/v1','anthropic','claude-sonnet-4-5'),'https://api.anthropic.com/v1/messages');
 assert.equal(chat.chatEndpoint('https://generativelanguage.googleapis.com/v1beta','gemini','gemini-2.0-flash'),'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent');
 assert.equal(chat.readChatAnswer('openai',{choices:[{message:{content:' 可以先核对官网。 '}}]}),'可以先核对官网。');
 assert.equal(chat.readChatAnswer('anthropic',{content:[{type:'text',text:'先看截止日期。'}]}),'先看截止日期。');
 assert.equal(chat.readChatAnswer('gemini',{candidates:[{content:{parts:[{text:'先整理材料。'}]}}]}),'先整理材料。');
 assert.equal(chat.chatHeaders('anthropic','sk-ant')['x-api-key'],'sk-ant');
 const advisor=readFileSync('app/api/advisor/route.ts','utf8');
 assert.match(advisor,/protocolOf/);
 assert.match(advisor,/agentProvider/);
 assert.doesNotMatch(advisor,/console\.(log|info|debug|error)/);
});
