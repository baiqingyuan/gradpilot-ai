export const AGENT_STORE_KEY='gp-agent-apis';

export type AgentProviderId='deepseek'|'openai'|'moonshot'|'dashscope'|'custom';

export type AgentConnection={
 id:string;
 name:string;
 provider:AgentProviderId;
 baseUrl:string;
 apiKey:string;
 model:string;
};

export type AgentStore={
 activeId:string;
 agents:AgentConnection[];
};

export const agentProviders:{id:AgentProviderId;label:string;baseUrl:string;model:string}[]=[
 {id:'deepseek',label:'DeepSeek',baseUrl:'https://api.deepseek.com',model:'deepseek-chat'},
 {id:'openai',label:'OpenAI',baseUrl:'https://api.openai.com/v1',model:'gpt-4o-mini'},
 {id:'moonshot',label:'月之暗面',baseUrl:'https://api.moonshot.cn/v1',model:'moonshot-v1-8k'},
 {id:'dashscope',label:'通义千问',baseUrl:'https://dashscope.aliyuncs.com/compatible-mode/v1',model:'qwen-plus'},
 {id:'custom',label:'自定义兼容接口',baseUrl:'',model:''},
];

const blockedHosts=new Set(['localhost','127.0.0.1','::1','0.0.0.0','metadata.google.internal']);

export function providerOf(id:string){
 return agentProviders.find(item=>item.id===id)||agentProviders[agentProviders.length-1];
}

export function clipText(value:unknown,max:number){
 return typeof value==='string'?value.trim().slice(0,max):'';
}

export function normalizeBaseUrl(value:string){
 const text=value.trim().replace(/\/+$/,'');
 return text.replace(/\/chat\/completions$/i,'');
}

export function publicHttpsBaseUrl(value:string){
 try{
  const url=new URL(normalizeBaseUrl(value));
  if(url.protocol!=='https:')return '';
  const host=url.hostname.toLowerCase();
  if(!host||blockedHosts.has(host)||host.endsWith('.localhost')||host.endsWith('.local'))return '';
  if(/^(10\.|127\.|169\.254\.|192\.168\.|0\.)/.test(host))return '';
  if(/^172\.(1[6-9]|2\d|3[0-1])\./.test(host))return '';
  if(host.includes(':'))return '';
  return url.origin+(url.pathname==='/'?'':url.pathname.replace(/\/+$/,''));
 }catch{
  return '';
 }
}

export function sanitizeAgent(value:unknown):AgentConnection|null{
 if(!value||typeof value!=='object')return null;
 const row=value as Record<string,unknown>;
 const provider=providerOf(clipText(row.provider,20)).id;
 const preset=providerOf(provider);
 const baseUrl=publicHttpsBaseUrl(clipText(row.baseUrl,200)||preset.baseUrl);
 const apiKey=clipText(row.apiKey,200);
 const model=clipText(row.model,80)||preset.model;
 const name=clipText(row.name,40)||preset.label;
 const id=clipText(row.id,40);
 if(!id||!baseUrl||!apiKey||!model)return null;
 return {id,name,provider,baseUrl,apiKey,model};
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
 const root=publicHttpsBaseUrl(baseUrl);
 return root?`${root}/chat/completions`:'';
}

export function maskApiKey(key:string){
 if(key.length<=8)return '••••';
 return `${key.slice(0,3)}••••${key.slice(-2)}`;
}

export function newAgentId(){
 return `agent-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
}
