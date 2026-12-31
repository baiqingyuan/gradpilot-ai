'use client';
import {useEffect,useMemo,useRef,useState,type FormEvent} from 'react';
import {AGENT_STORE_KEY,activeAgent,agentHintLabel,agentProviderGroups,agentProviders,allowedAgentBaseUrl,maskApiKey,newAgentId,providerOf,protocolOf,readAgentStore,removeAgent,sanitizeAgent,serializeAgentStore,upsertAgent,type AgentConnection,type AgentProviderId,type AgentStore} from '@/lib/agent-api';
import {filterModels,presetModels,rankFetchedModels,type AgentModelOption} from '@/lib/agent-models';

const MODEL_FETCH_DEBOUNCE_MS=600;

function loadStore():AgentStore{
 try{return readAgentStore(localStorage.getItem(AGENT_STORE_KEY))}catch{return {activeId:'',agents:[]}}
}

function saveStore(store:AgentStore){
 try{localStorage.setItem(AGENT_STORE_KEY,serializeAgentStore(store))}catch{}
}

const blankDraft=()=>({
 id:'',
 name:'',
 provider:'deepseek' as AgentProviderId,
 protocol:providerOf('deepseek').protocol,
 baseUrl:providerOf('deepseek').baseUrl,
 apiKey:'',
 model:providerOf('deepseek').model,
});

export default function AgentApiPanel({compact=false}:{compact?:boolean}){
 const [store,setStore]=useState<AgentStore>({activeId:'',agents:[]});
 const [draft,setDraft]=useState(blankDraft);
 const [status,setStatus]=useState('');
 const [testing,setTesting]=useState(false);
 const [fetching,setFetching]=useState(false);
 const [models,setModels]=useState<AgentModelOption[]>(presetModels('deepseek'));
 const [modelQuery,setModelQuery]=useState('');
 const [fetchedCount,setFetchedCount]=useState(0);
 const draftRef=useRef(draft);
 const fetchSeq=useRef(0);
 draftRef.current=draft;
 useEffect(()=>{setStore(loadStore())},[]);
 const visibleModels=useMemo(()=>filterModels(models,modelQuery),[models,modelQuery]);
 function persist(next:AgentStore){
  setStore(next);
  saveStore(next);
 }
 function resetModels(provider:string){
  fetchSeq.current+=1;
  setModels(presetModels(provider));
  setFetchedCount(0);
  setModelQuery('');
  setFetching(false);
 }
 function chooseProvider(provider:AgentProviderId){
  const preset=providerOf(provider);
  setDraft(current=>({
   ...current,
   provider,
   protocol:protocolOf(provider,preset.baseUrl||current.baseUrl),
   baseUrl:preset.baseUrl||current.baseUrl,
   model:preset.model||current.model,
   name:!current.name||current.name===providerOf(current.provider).label?preset.label:current.name,
  }));
  resetModels(provider);
  setStatus('');
 }
 function edit(agent:AgentConnection){
  setDraft({...agent});
  resetModels(agent.provider);
  setStatus('');
 }
 function save(event?:FormEvent){
  event?.preventDefault();
  const candidate={...draft,id:draft.id||newAgentId(),protocol:protocolOf(draft.provider,draft.baseUrl)};
  if(!sanitizeAgent(candidate)){
   setStatus('请填写可用的接口地址、模型名和 API Key。地址需为 HTTPS，或本机 localhost。');
   return;
  }
  const next=upsertAgent(store,candidate);
  persist(next);
  setDraft(blankDraft());
  resetModels('deepseek');
  setStatus('已保存到这台浏览器。');
 }
 async function testConnection(){
  setTesting(true);
  setStatus('正在测试连接…');
  try{
   const response=await fetch('/api/agent-test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({provider:draft.provider,baseUrl:draft.baseUrl,apiKey:draft.apiKey,model:draft.model})});
   const data=await response.json();
   setStatus(response.ok?(data.message||'连接成功。'):(data.error||'连接失败。'));
  }catch{
   setStatus('连接失败。');
  }finally{
   setTesting(false);
  }
 }
 async function fetchModels(){
  const current=draftRef.current;
  if(!allowedAgentBaseUrl(current.baseUrl)){
   setStatus('请先填写可用的接口地址。');
   return;
  }
  if(!current.apiKey.trim()){
   setStatus('请先填写 API Key。');
   return;
  }
  const seq=++fetchSeq.current;
  setFetching(true);
  setStatus('正在获取可用模型…');
  try{
   const response=await fetch('/api/advisor/models',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({provider:current.provider,baseUrl:current.baseUrl,apiKey:current.apiKey})});
   const data=await response.json();
   if(seq!==fetchSeq.current)return;
   const next=Array.isArray(data.models)?rankFetchedModels(data.models.filter((item:AgentModelOption)=>item&&typeof item.id==='string'),current.provider):[];
   if(next.length)setModels(next);
   if(response.ok){
    const count=typeof data.count==='number'?data.count:next.length;
    setFetchedCount(count);
    setStatus(`已从接口拉取 ${count} 个可用模型`);
   }else{
    setFetchedCount(0);
    setStatus(data.error||'暂时读不到这个接口的模型列表。仍可使用预设模型，或手动输入模型 ID。');
   }
  }catch{
   if(seq!==fetchSeq.current)return;
   setFetchedCount(0);
   setStatus('暂时连不上这个接口。仍可使用预设模型，或手动输入模型 ID。');
  }finally{
   if(seq===fetchSeq.current)setFetching(false);
  }
 }
 useEffect(()=>{
  const key=draft.apiKey.trim();
  const base=allowedAgentBaseUrl(draft.baseUrl);
  if(!key||!base){
   if(!key){
    fetchSeq.current+=1;
    setFetching(false);
    setFetchedCount(0);
    setModels(presetModels(draft.provider));
   }
   return;
  }
  const timer=window.setTimeout(()=>{void fetchModels()},MODEL_FETCH_DEBOUNCE_MS);
  return()=>{
   window.clearTimeout(timer);
   fetchSeq.current+=1;
  };
 },[draft.apiKey,draft.baseUrl,draft.provider]);
 const current=activeAgent(store);
 return <div className={compact?'agent-api-panel is-compact':'agent-api-panel'}>
  <h3>API 接入</h3>
  <p className="muted">接口和密钥只保存在这台浏览器。升学顾问会优先使用当前选用的接口。</p>
  {store.agents.length===0?<p className="muted">还没有接入智能体。先选一个服务商，填入 API Key。</p>:<ul className="agent-api-list">{store.agents.map(agent=><li key={agent.id} className={agent.id===store.activeId?'bubble-card agent-api-card is-active':'bubble-card agent-api-card'}>
   <div className="agent-api-card-top">
    <b>{agent.name}</b>
    {agent.id===store.activeId&&<span className="pill">当前使用</span>}
   </div>
   <span>{providerOf(agent.provider).label} · {agent.model}</span>
   <span>{agent.baseUrl}</span>
   <span>密钥 {maskApiKey(agent.apiKey)}</span>
   <p className="entry-actions">
    {agent.id!==store.activeId&&<button type="button" className="pill-btn" onClick={()=>persist({...store,activeId:agent.id})}>设为当前</button>}
    <button type="button" className="pill-btn" onClick={()=>edit(agent)}>编辑</button>
    <button type="button" className="text-link" onClick={()=>persist(removeAgent(store,agent.id))}>移除</button>
   </p>
  </li>)}</ul>}
  <form className="settings-profile agent-api-form" onSubmit={save}>
   <h3>{draft.id?'编辑接口':'新增接口'}</h3>
   <div className="agent-provider-groups" role="group" aria-label="服务商">
    {agentProviderGroups.map(group=><div className="agent-provider-group" key={group}>
     <p className="agent-provider-label">{group}</p>
     <div className="agent-provider-grid">
      {agentProviders.filter(item=>item.group===group).map(item=><button
       key={item.id}
       type="button"
       className={draft.provider===item.id?'agent-provider-chip is-active':'agent-provider-chip'}
       aria-pressed={draft.provider===item.id}
       onClick={()=>chooseProvider(item.id)}
      >{item.label}</button>)}
     </div>
    </div>)}
   </div>
   <label>显示名称<input value={draft.name} maxLength={40} placeholder="例如：我的 DeepSeek" onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
   <label>接口地址<input value={draft.baseUrl} maxLength={240} placeholder="https://api.example.com/v1" onChange={e=>setDraft({...draft,baseUrl:e.target.value,protocol:protocolOf(draft.provider,e.target.value)})}/></label>
   <label>API Key<input type="password" value={draft.apiKey} maxLength={256} placeholder="只保存在这台浏览器" autoComplete="off" onChange={e=>setDraft({...draft,apiKey:e.target.value})}/></label>
   <div className="agent-model-block">
    <div className="agent-model-toolbar">
     <span>模型</span>
     <button type="button" className="pill-btn" disabled={fetching||!draft.baseUrl||!draft.apiKey} onClick={()=>void fetchModels()}>{fetching?'正在获取…':fetchedCount>0?'刷新模型':'获取可用模型'}</button>
    </div>
    {fetchedCount>0
     ?<p className="agent-model-hint">已从接口拉取 {fetchedCount} 个可用模型</p>
     :<p className="agent-model-hint">以下为常用最新预设；填入 API Key 后会自动拉取该接口下的全部可用模型。</p>}
    <label className="settings-search">搜索模型<input value={modelQuery} maxLength={80} placeholder="输入关键词过滤模型" onChange={e=>setModelQuery(e.target.value)}/></label>
    <div className="agent-model-list" role="listbox" aria-label="可用模型">
     {visibleModels.length===0?<p className="muted">没有匹配的模型。可以改关键词，或在下方手动输入。</p>:visibleModels.map(item=><button
      key={item.id}
      type="button"
      role="option"
      aria-selected={draft.model===item.id}
      className={draft.model===item.id?'agent-model-chip is-active':'agent-model-chip'}
      onClick={()=>setDraft({...draft,model:item.id})}
     >{item.name===item.id?item.id:`${item.name} · ${item.id}`}</button>)}
    </div>
    <label>手动输入模型 ID<input value={draft.model} maxLength={120} placeholder="例如：deepseek-chat 或火山方舟 Endpoint ID" onChange={e=>setDraft({...draft,model:e.target.value})}/></label>
   </div>
   <p className="settings-actions">
    <button type="submit" className="action">保存接口</button>
    <button type="button" className="pill-btn" disabled={testing||!draft.baseUrl||!draft.apiKey||!draft.model} onClick={()=>void testConnection()}>{testing?'正在测试…':'测试连接'}</button>
    {draft.id&&<button type="button" className="text-link" onClick={()=>{setDraft(blankDraft());resetModels('deepseek');setStatus('')}}>取消编辑</button>}
   </p>
  </form>
  {current&&<p className="muted">当前顾问接口：{agentHintLabel(current)}</p>}
  {status&&<p className="status-line" role="status">{status}</p>}
 </div>;
}
