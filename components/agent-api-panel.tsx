'use client';
import {useEffect,useState,type FormEvent} from 'react';
import ChoiceSelect from '@/components/choice-select';
import {AGENT_STORE_KEY,activeAgent,agentProviders,maskApiKey,newAgentId,providerOf,readAgentStore,removeAgent,sanitizeAgent,serializeAgentStore,upsertAgent,type AgentConnection,type AgentProviderId,type AgentStore} from '@/lib/agent-api';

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
 baseUrl:providerOf('deepseek').baseUrl,
 apiKey:'',
 model:providerOf('deepseek').model,
});

export default function AgentApiPanel({compact=false}:{compact?:boolean}){
 const [store,setStore]=useState<AgentStore>({activeId:'',agents:[]});
 const [draft,setDraft]=useState(blankDraft);
 const [status,setStatus]=useState('');
 const [testing,setTesting]=useState(false);
 useEffect(()=>{setStore(loadStore())},[]);
 function persist(next:AgentStore){
  setStore(next);
  saveStore(next);
 }
 function chooseProvider(provider:AgentProviderId){
  const preset=providerOf(provider);
  setDraft(current=>({...current,provider,baseUrl:preset.baseUrl||current.baseUrl,model:preset.model||current.model,name:current.name||preset.label}));
 }
 function edit(agent:AgentConnection){
  setDraft({...agent});
  setStatus('');
 }
 function save(event?:FormEvent){
  event?.preventDefault();
  const candidate={...draft,id:draft.id||newAgentId()};
  if(!sanitizeAgent(candidate)){
   setStatus('请填写可用的 HTTPS 接口地址、模型名和 API Key。');
   return;
  }
  const next=upsertAgent(store,candidate);
  persist(next);
  setDraft(blankDraft());
  setStatus('已保存到这台浏览器。');
 }
 async function testConnection(){
  setTesting(true);
  setStatus('正在测试连接…');
  try{
   const response=await fetch('/api/agent-test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({baseUrl:draft.baseUrl,apiKey:draft.apiKey,model:draft.model})});
   const data=await response.json();
   setStatus(response.ok?(data.message||'连接成功。'):(data.error||'连接失败。'));
  }catch{
   setStatus('连接失败。');
  }finally{
   setTesting(false);
  }
 }
 const current=activeAgent(store);
 return <div className={compact?'agent-api-panel is-compact':'agent-api-panel'}>
  <h3>API 接入</h3>
  <p className="muted">把各智能体的接口保存在这台浏览器。密钥不会上传保存到网站数据库。升学顾问会优先使用当前选用的接口。</p>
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
   <div className="profile-editor-select"><span>服务商</span><ChoiceSelect label="服务商" value={draft.provider} onChange={value=>chooseProvider(value as AgentProviderId)} options={agentProviders.map(item=>({value:item.id,label:item.label}))}/></div>
   <label>显示名称<input value={draft.name} maxLength={40} placeholder="例如：我的 DeepSeek" onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
   <label>接口地址<input value={draft.baseUrl} maxLength={200} placeholder="https://api.example.com/v1" onChange={e=>setDraft({...draft,baseUrl:e.target.value})}/></label>
   <label>模型<input value={draft.model} maxLength={80} placeholder="例如：deepseek-chat" onChange={e=>setDraft({...draft,model:e.target.value})}/></label>
   <label>API Key<input type="password" value={draft.apiKey} maxLength={200} placeholder="只保存在这台浏览器" autoComplete="off" onChange={e=>setDraft({...draft,apiKey:e.target.value})}/></label>
   <p className="settings-actions">
    <button type="submit" className="action">保存接口</button>
    <button type="button" className="pill-btn" disabled={testing||!draft.baseUrl||!draft.apiKey||!draft.model} onClick={()=>void testConnection()}>{testing?'正在测试…':'测试连接'}</button>
    {draft.id&&<button type="button" className="text-link" onClick={()=>{setDraft(blankDraft());setStatus('')}}>取消编辑</button>}
   </p>
  </form>
  {current&&<p className="muted">当前顾问接口：{current.name} · {current.model}</p>}
  {status&&<p className="status-line" role="status">{status}</p>}
 </div>;
}
