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
 {id:'openai',label:'OpenAI',group:'国际',protocol:'openai',baseUrl:'https://api.openai.com/v1',model:'gpt-5.4',models:['gpt-5.4','gpt-5.4-pro','gpt-5.4-mini','gpt-5.4-nano','gpt-5.2']},
 {id:'anthropic',label:'Anthropic (Claude)',group:'国际',protocol:'anthropic',baseUrl:'https://api.anthropic.com/v1',model:'claude-sonnet-5-6',models:['claude-sonnet-5-6','claude-opus-5-6','claude-sonnet-5-5','claude-opus-5-5','claude-opus-4-8','claude-sonnet-4-6']},
 {id:'gemini',label:'Google Gemini',group:'国际',protocol:'openai',baseUrl:'https://generativelanguage.googleapis.com/v1beta/openai',model:'gemini-4-neon',models:['gemini-4-neon','gemini-4-carbon','gemini-4-hydrogen','gemini-4-argon','gemini-3.8-flash']},
 {id:'xai',label:'xAI (Grok)',group:'国际',protocol:'openai',baseUrl:'https://api.x.ai/v1',model:'grok-4.7',models:['grok-4.7','grok-4.6','grok-4.5','grok-4.3','grok-4.1-fast']},
 {id:'groq',label:'Groq',group:'国际',protocol:'openai',baseUrl:'https://api.groq.com/openai/v1',model:'qwen/qwen3.8-27b',models:['qwen/qwen3.8-27b','llama-3.3-70b-versatile']},
 {id:'deepseek',label:'DeepSeek',group:'国内',protocol:'openai',baseUrl:'https://api.deepseek.com/v1',model:'deepseek-chat',models:['deepseek-chat','deepseek-reasoner']},
 {id:'dashscope',label:'通义千问 / 阿里云百炼',group:'国内',protocol:'openai',baseUrl:'https://dashscope.aliyuncs.com/compatible-mode/v1',model:'qwen4-max',models:['qwen4-max','qwen4-35b-a3b','qwen3.7-plus','qwen3.8-flash']},
 {id:'moonshot',label:'月之暗面 Kimi',group:'国内',protocol:'openai',baseUrl:'https://api.moonshot.cn/v1',model:'kimi-k3.1-pro',models:['kimi-k3.1-pro','kimi-k3','kimi-k2.7-code']},
 {id:'zhipu',label:'智谱 GLM',group:'国内',protocol:'openai',baseUrl:'https://open.bigmodel.cn/api/paas/v4',model:'glm-5.4',models:['glm-5.4','glm-5.3','glm-5.3-flash','glm-5.1']},
 {id:'volcengine',label:'火山方舟 / 豆包',group:'国内',protocol:'openai',baseUrl:'https://ark.cn-beijing.volces.com/api/v3',model:'doubao-seed-2.2-turbo',models:['doubao-seed-2.2-turbo','doubao-seed-2.1-pro','doubao-seed-2.1-turbo']},
 {id:'minimax',label:'MiniMax',group:'国内',protocol:'openai',baseUrl:'https://api.minimax.chat/v1',model:'MiniMax-M4',models:['MiniMax-M4','MiniMax-M3.1-Flash']},
 {id:'siliconflow',label:'硅基流动 SiliconFlow',group:'聚合',protocol:'openai',baseUrl:'https://api.siliconflow.cn/v1',model:'deepseek-ai/DeepSeek-V4',models:['deepseek-ai/DeepSeek-V4','Qwen/Qwen4-35B-A3B','zai-org/GLM-5.4']},
 {id:'openrouter',label:'OpenRouter',group:'聚合',protocol:'openai',baseUrl:'https://openrouter.ai/api/v1',model:'anthropic/claude-sonnet-5.6',models:['anthropic/claude-sonnet-5.6','anthropic/claude-opus-5.6','openai/gpt-5.4','google/gemini-4-neon','x-ai/grok-4.7','deepseek/deepseek-v4']},
 {id:'ollama',label:'Ollama / 自定义兼容接口',group:'本地',protocol:'openai',baseUrl:'http://localhost:11434/v1',model:'qwen4:35b',models:['qwen4:35b','deepseek-r1:latest','llama3.3:latest']},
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
