import {allowedAgentBaseUrl,clipText,modelsListUrl,protocolOf,providerOf,type AgentProtocol} from './agent-api';

export type AgentModelOption={id:string;name:string};

export type AgentModelListResult=
 |{ok:true;models:AgentModelOption[];count:number}
 |{ok:false;error:string;status:number;models:AgentModelOption[]};

const MODEL_LIMIT=400;

export function uniqueModels(rows:AgentModelOption[]){
 const seen=new Map<string,AgentModelOption>();
 for(const row of rows){
  const id=clipText(row.id,120).replace(/^models\//,'');
  if(!id||seen.has(id))continue;
  const name=clipText(row.name,120)||id;
  seen.set(id, {id,name});
 }
 return [...seen.values()];
}

export function uniqueSortedModels(rows:AgentModelOption[]){
 return uniqueModels(rows).sort((a,b)=>a.id.localeCompare(b.id,'en')).slice(0,MODEL_LIMIT);
}

export function rankFetchedModels(models:AgentModelOption[],provider:string){
 const presets=presetModels(provider).map(item=>item.id);
 const rank=new Map(presets.map((id,index)=>[id,index]));
 return uniqueModels(models).sort((a,b)=>{
  const ai=rank.has(a.id)?rank.get(a.id)!:Number.POSITIVE_INFINITY;
  const bi=rank.has(b.id)?rank.get(b.id)!:Number.POSITIVE_INFINITY;
  if(ai!==bi)return ai-bi;
  return a.id.localeCompare(b.id,'en');
 }).slice(0,MODEL_LIMIT);
}

export function parseOpenAIModels(payload:unknown):AgentModelOption[]{
 const rows=Array.isArray(payload)?payload:payload&&typeof payload==='object'&&Array.isArray((payload as {data?:unknown}).data)?(payload as {data:unknown[]}).data:payload&&typeof payload==='object'&&Array.isArray((payload as {models?:unknown}).models)?(payload as {models:unknown[]}).models:[];
 return uniqueSortedModels(rows.map(item=>{
  if(typeof item==='string')return {id:item,name:item};
  if(!item||typeof item!=='object')return {id:'',name:''};
  const row=item as Record<string,unknown>;
  const id=clipText(row.id,120)||clipText(row.name,120);
  const name=clipText(row.display_name,120)||clipText(row.displayName,120)||clipText(row.name,120)||id;
  return {id,name};
 }));
}

export function parseAnthropicModels(payload:unknown):AgentModelOption[]{
 return parseOpenAIModels(payload);
}

export function parseGeminiModels(payload:unknown):AgentModelOption[]{
 const rows=payload&&typeof payload==='object'&&Array.isArray((payload as {models?:unknown}).models)?(payload as {models:unknown[]}).models:[];
 return uniqueSortedModels(rows.flatMap(item=>{
  if(!item||typeof item!=='object')return [];
  const row=item as Record<string,unknown>;
  const methods=Array.isArray(row.supportedGenerationMethods)?row.supportedGenerationMethods.map(value=>String(value)):[];
  if(methods.length&&!methods.includes('generateContent'))return [];
  const raw=clipText(row.name,160)||clipText(row.id,120);
  const id=raw.replace(/^models\//,'');
  const name=clipText(row.displayName,120)||clipText(row.display_name,120)||id;
  return id?[{id,name}]:[];
 }));
}

export function presetModels(provider:string):AgentModelOption[]{
 return uniqueModels(providerOf(provider).models.map(id=>({id,name:id}))).slice(0,MODEL_LIMIT);
}

export function filterModels(models:AgentModelOption[],query:string){
 const q=query.trim().toLocaleLowerCase();
 if(!q)return models;
 return models.filter(item=>`${item.id} ${item.name}`.toLocaleLowerCase().includes(q));
}

export function modelListHeaders(protocol:AgentProtocol,apiKey:string):Record<string,string>{
 if(protocol==='anthropic')return {'x-api-key':apiKey,'anthropic-version':'2023-06-01'};
 if(protocol==='gemini')return {'x-goog-api-key':apiKey};
 return {Authorization:`Bearer ${apiKey}`};
}

export function modelListError(status:number){
 if(status===401||status===403)return '密钥无效或没有权限读取模型列表。仍可使用预设模型，或手动输入模型 ID。';
 if(status===404||status===405||status===501)return '这个接口没有提供模型列表。仍可使用预设模型，或手动输入模型 ID。';
 if(status===429)return '模型列表请求过于频繁，请稍后再试。仍可使用预设模型，或手动输入模型 ID。';
 return '暂时读不到这个接口的模型列表。仍可使用预设模型，或手动输入模型 ID。';
}

export async function fetchProviderModels(input:{
 provider?:string;
 baseUrl:string;
 apiKey:string;
 fetchImpl?:typeof fetch;
}):Promise<AgentModelListResult>{
 const provider=clipText(input.provider,24)||'custom';
 const fallback=presetModels(provider);
 const baseUrl=allowedAgentBaseUrl(input.baseUrl);
 const apiKey=clipText(input.apiKey,256);
 if(!baseUrl)return {ok:false,error:'接口地址必须是 HTTPS，或本机 http://localhost / http://127.0.0.1。',status:400,models:fallback};
 if(!apiKey)return {ok:false,error:'请先填写 API Key。',status:400,models:fallback};
 const protocol=protocolOf(provider,baseUrl);
 const endpoint=modelsListUrl(baseUrl,protocol);
 if(!endpoint)return {ok:false,error:'接口地址无效。',status:400,models:fallback};
 const fetchImpl=input.fetchImpl||fetch;
 try{
  const response=await fetchImpl(endpoint,{
   method:'GET',
   headers:modelListHeaders(protocol,apiKey),
   signal:AbortSignal.timeout(12000),
  });
  if(!response.ok)return {ok:false,error:modelListError(response.status),status:response.status===401||response.status===403?401:502,models:fallback};
  const payload=await response.json();
  const parsed=protocol==='gemini'?parseGeminiModels(payload):protocol==='anthropic'?parseAnthropicModels(payload):parseOpenAIModels(payload);
  const models=rankFetchedModels(parsed,provider);
  if(!models.length)return {ok:false,error:'这个接口没有返回可用模型。仍可使用预设模型，或手动输入模型 ID。',status:502,models:fallback};
  return {ok:true,models,count:models.length};
 }catch{
  return {ok:false,error:'暂时连不上这个接口。仍可使用预设模型，或手动输入模型 ID。',status:502,models:fallback};
 }
}
