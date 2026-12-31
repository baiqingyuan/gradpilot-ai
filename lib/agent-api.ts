export const AGENT_STORE_KEY='gp-agent-apis';

export type AgentProtocol='openai'|'anthropic'|'gemini';
export type AgentProviderGroup='国际'|'国内'|'聚合'|'本地';

export type AgentProviderId=
 |'openai'
 |'anthropic'
 |'gemini'
 |'deepseek'
 |'dashscope'
 |'moonshot'
 |'zhipu'
 |'volcengine'
 |'minimax'
 |'siliconflow'
 |'openrouter'
 |'xai'
 |'groq'
 |'ollama'
 |'custom';

export type AgentProvider={
 id:AgentProviderId;
 label:string;
 group:AgentProviderGroup;
 protocol:AgentProtocol;
 baseUrl:string;
 model:string;
 models:string[];
};

export type AgentConnection={
 id:string;
 name:string;
 provider:AgentProviderId;
 protocol:AgentProtocol;
 baseUrl:string;
 apiKey:string;
 model:string;
};

export type AgentStore={
 activeId:string;
 agents:AgentConnection[];
};

export const agentProviderGroups:AgentProviderGroup[]=['国际','国内','聚合','本地'];

export const agentProviders:AgentProvider[]=[
 {id:'openai',label:'OpenAI',group:'国际',protocol:'openai',baseUrl:'https://api.openai.com/v1',model:'gpt-4o-mini',models:['gpt-4o-mini','gpt-4o','gpt-4.1-mini','gpt-4.1','o4-mini']},
 {id:'anthropic',label:'Anthropic (Claude)',group:'国际',protocol:'anthropic',baseUrl:'https://api.anthropic.com/v1',model:'claude-sonnet-4-5',models:['claude-sonnet-4-5','claude-opus-4-5','claude-haiku-4-5','claude-3-5-sonnet-latest']},
 {id:'gemini',label:'Google Gemini',group:'国际',protocol:'openai',baseUrl:'https://generativelanguage.googleapis.com/v1beta/openai',model:'gemini-2.0-flash',models:['gemini-2.0-flash','gemini-2.5-flash','gemini-2.5-pro','gemini-1.5-pro']},
 {id:'xai',label:'xAI (Grok)',group:'国际',protocol:'openai',baseUrl:'https://api.x.ai/v1',model:'grok-3-mini',models:['grok-3-mini','grok-3','grok-2']},
 {id:'groq',label:'Groq',group:'国际',protocol:'openai',baseUrl:'https://api.groq.com/openai/v1',model:'llama-3.3-70b-versatile',models:['llama-3.3-70b-versatile','llama-3.1-8b-instant','mixtral-8x7b-32768']},
 {id:'deepseek',label:'DeepSeek',group:'国内',protocol:'openai',baseUrl:'https://api.deepseek.com/v1',model:'deepseek-chat',models:['deepseek-chat','deepseek-reasoner']},
 {id:'dashscope',label:'通义千问 / 阿里云百炼',group:'国内',protocol:'openai',baseUrl:'https://dashscope.aliyuncs.com/compatible-mode/v1',model:'qwen-plus',models:['qwen-plus','qwen-turbo','qwen-max','qwen-long']},
 {id:'moonshot',label:'月之暗面 Kimi',group:'国内',protocol:'openai',baseUrl:'https://api.moonshot.cn/v1',model:'moonshot-v1-8k',models:['moonshot-v1-8k','moonshot-v1-32k','moonshot-v1-128k','kimi-k2-0711-preview']},
 {id:'zhipu',label:'智谱 GLM',group:'国内',protocol:'openai',baseUrl:'https://open.bigmodel.cn/api/paas/v4',model:'glm-4-flash',models:['glm-4-flash','glm-4-air','glm-4-plus','glm-4.5']},
 {id:'volcengine',label:'火山方舟 / 豆包',group:'国内',protocol:'openai',baseUrl:'https://ark.cn-beijing.volces.com/api/v3',model:'doubao-pro-32k',models:['doubao-pro-32k','doubao-lite-32k','doubao-1.5-pro-32k']},
 {id:'minimax',label:'MiniMax',group:'国内',protocol:'openai',baseUrl:'https://api.minimax.chat/v1',model:'MiniMax-Text-01',models:['MiniMax-Text-01','abab6.5s-chat','abab6.5-chat']},
 {id:'siliconflow',label:'硅基流动 SiliconFlow',group:'聚合',protocol:'openai',baseUrl:'https://api.siliconflow.cn/v1',model:'deepseek-ai/DeepSeek-V3',models:['deepseek-ai/DeepSeek-V3','Qwen/Qwen2.5-72B-Instruct','deepseek-ai/DeepSeek-R1']},
 {id:'openrouter',label:'OpenRouter',group:'聚合',protocol:'openai',baseUrl:'https://openrouter.ai/api/v1',model:'openai/gpt-4o-mini',models:['openai/gpt-4o-mini','anthropic/claude-sonnet-4','google/gemini-2.0-flash-001']},
 {id:'ollama',label:'Ollama / 自定义兼容接口',group:'本地',protocol:'openai',baseUrl:'http://localhost:11434/v1',model:'llama3.2',models:['llama3.2','llama3.1','qwen2.5']},
 {id:'custom',label:'自定义兼容接口',group:'本地',protocol:'openai',baseUrl:'',model:'',models:[]},
];

const blockedHosts=new Set(['::1','0.0.0.0','metadata.google.internal']);
const localHosts=new Set(['localhost','127.0.0.1']);

export function providerOf(id:string){
 return agentProviders.find(item=>item.id===id)||agentProviders[agentProviders.length-1];
}

export function protocolOf(provider:string,baseUrl=''):AgentProtocol{
 const preset=providerOf(provider);
 const root=normalizeBaseUrl(baseUrl||preset.baseUrl).toLowerCase();
 if(preset.id==='anthropic'||root.includes('api.anthropic.com'))return 'anthropic';
 if(root.includes('generativelanguage.googleapis.com')&&!root.includes('/openai'))return 'gemini';
 if(preset.id==='gemini'&&root.includes('/openai'))return 'openai';
 return preset.protocol;
}

export function clipText(value:unknown,max:number){
 return typeof value==='string'?value.trim().slice(0,max):'';
}

export function normalizeBaseUrl(value:string){
 const text=value.trim().replace(/\/+$/,'');
 return text.replace(/\/chat\/completions$/i,'').replace(/\/messages$/i,'').replace(/\/models$/i,'');
}

function hostBlocked(host:string){
 if(!host||blockedHosts.has(host)||host.endsWith('.localhost')||host.endsWith('.local'))return true;
 if(/^(10\.|169\.254\.|192\.168\.|0\.)/.test(host))return true;
 if(/^172\.(1[6-9]|2\d|3[0-1])\./.test(host))return true;
 if(host.includes(':'))return true;
 return false;
}

function cleanedUrl(url:URL){
 return url.origin+(url.pathname==='/'?'':url.pathname.replace(/\/+$/,''));
}

export function isLocalAgentHost(host:string){
 return localHosts.has(host.toLowerCase());
}

export function publicHttpsBaseUrl(value:string){
 try{
  const url=new URL(normalizeBaseUrl(value));
  if(url.protocol!=='https:')return '';
  const host=url.hostname.toLowerCase();
  if(isLocalAgentHost(host)||hostBlocked(host))return '';
  return cleanedUrl(url);
 }catch{
  return '';
 }
}

export function allowedAgentBaseUrl(value:string){
 try{
  const url=new URL(normalizeBaseUrl(value));
  const host=url.hostname.toLowerCase();
  if(isLocalAgentHost(host)){
   if(url.protocol!=='http:'&&url.protocol!=='https:')return '';
   return cleanedUrl(url);
  }
  if(url.protocol!=='https:')return '';
  if(hostBlocked(host))return '';
  return cleanedUrl(url);
 }catch{
  return '';
 }
}

export function sanitizeAgent(value:unknown):AgentConnection|null{
 if(!value||typeof value!=='object')return null;
 const row=value as Record<string,unknown>;
 const provider=providerOf(clipText(row.provider,24)).id;
 const preset=providerOf(provider);
 const baseUrl=allowedAgentBaseUrl(clipText(row.baseUrl,240)||preset.baseUrl);
 const apiKey=clipText(row.apiKey,256);
 const model=clipText(row.model,120)||preset.model;
 const name=clipText(row.name,40)||preset.label;
 const id=clipText(row.id,40);
 const protocol=protocolOf(provider,baseUrl);
 if(!id||!baseUrl||!apiKey||!model)return null;
 return {id,name,provider,protocol,baseUrl,apiKey,model};
}

export function emptyAgentStore():AgentStore{
 return {activeId:'',agents:[]};
}

export function readAgentStore(raw:string|null|undefined):AgentStore{
 if(!raw)return emptyAgentStore();
 try{
  const value=JSON.parse(raw) as Record<string,unknown>;
  const agents=Array.isArray(value.agents)?value.agents.map(sanitizeAgent).filter((item):item is AgentConnection=>!!item).slice(0,8):[];
  const activeId=clipText(value.activeId,40);
  return {activeId:agents.some(item=>item.id===activeId)?activeId:agents[0]?.id||'',agents};
 }catch{
  return emptyAgentStore();
 }
}

export function serializeAgentStore(store:AgentStore){
 return JSON.stringify({activeId:store.activeId,agents:store.agents.slice(0,8)});
}

export function activeAgent(store:AgentStore){
 return store.agents.find(item=>item.id===store.activeId)||store.agents[0]||null;
}

export function upsertAgent(store:AgentStore,agent:AgentConnection):AgentStore{
 const next=sanitizeAgent(agent);
 if(!next)return store;
 const agents=[...store.agents.filter(item=>item.id!==next.id),next].slice(0,8);
 return {activeId:store.activeId&&agents.some(item=>item.id===store.activeId)?store.activeId:next.id,agents};
}

export function removeAgent(store:AgentStore,id:string):AgentStore{
 const agents=store.agents.filter(item=>item.id!==id);
 return {activeId:agents.some(item=>item.id===store.activeId)?store.activeId:agents[0]?.id||'',agents};
}

export function chatCompletionsUrl(baseUrl:string){
 const root=allowedAgentBaseUrl(baseUrl);
 return root?`${root}/chat/completions`:'';
}

export function anthropicMessagesUrl(baseUrl:string){
 const root=allowedAgentBaseUrl(baseUrl);
 return root?`${root}/messages`:'';
}

export function geminiGenerateUrl(baseUrl:string,model:string){
 const root=allowedAgentBaseUrl(baseUrl);
 const id=clipText(model,120).replace(/^models\//,'');
 return root&&id?`${root}/models/${encodeURIComponent(id)}:generateContent`:'';
}

export function modelsListUrl(baseUrl:string,protocol:AgentProtocol){
 const root=allowedAgentBaseUrl(baseUrl);
 if(!root)return '';
 if(protocol==='gemini')return `${root}/models`;
 return `${root}/models`;
}

export function maskApiKey(key:string){
 if(key.length<=8)return '••••';
 return `${key.slice(0,3)}••••${key.slice(-2)}`;
}

export function newAgentId(){
 return `agent-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
}

export function agentHintLabel(agent:AgentConnection|null){
 if(!agent)return 'API 接入设置';
 return `API 接入设置 · ${providerOf(agent.provider).label} · ${agent.model}`;
}
