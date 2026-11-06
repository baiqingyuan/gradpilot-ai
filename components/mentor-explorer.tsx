'use client';
import ChoiceSelect from '@/components/choice-select';
import {useEffect,useMemo,useState} from 'react';
import {ArrowUpRight,UsersRound} from 'lucide-react';
import {mentors} from '@/lib/people';
import {relevance,textRelated} from '@/lib/relevance';
import type {Profile} from '@/lib/profile';
type Raw={name:string;school:string;department:string;major:string;direction:string;listed_role:string;profile_url:string;source_url:string;retrieved_at:string};
type Person={id:string;name:string;school:string;department:string;major:string;fields:string[];roles:string[];source:string;listUrl?:string;checked:string;automatic:boolean};
const initial:Person[]=mentors.map(m=>({...m,major:'',roles:[],automatic:false}));
function groupRecords(records:Raw[]):Person[]{
 const byUrl=new Map<string,Person>();
 for(const r of records){
  if(!r.name||!r.profile_url||!r.direction||!r.source_url)continue;
  let p=byUrl.get(r.profile_url);
  if(!p){p={id:r.profile_url,name:r.name,school:r.school,department:r.department,major:r.major,fields:[],roles:[],source:r.profile_url,listUrl:r.source_url,checked:r.retrieved_at,automatic:true};byUrl.set(r.profile_url,p)}
  if(!p.fields.includes(r.direction))p.fields.push(r.direction);
  if(!p.roles.includes(r.listed_role))p.roles.push(r.listed_role);
 }
 return [...byUrl.values()];
}
export default function MentorExplorer({profile}:{profile:Profile}){
 const [q,Q]=useState(''),[school,S]=useState('全部'),[onlyRelated,OnlyRelated]=useState(Boolean(profile.major.trim()));
 const [automatic,Automatic]=useState<Person[]>([]),[status,Status]=useState('loading');
 useEffect(()=>{let active=true;fetch('/api/supervisors').then(async r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{if(!active)return;Automatic(groupRecords(Array.isArray(data.records)?data.records:[]));Status(data.status)}).catch(()=>{if(active)Status('unavailable')});return()=>{active=false}},[]);
 useEffect(()=>{OnlyRelated(Boolean(profile.major.trim()))},[profile.major]);
 const all=useMemo(()=>{const added=new Set(automatic.map(m=>m.school+'|'+m.name));return [...automatic,...initial.filter(m=>!added.has(m.school+'|'+m.name))]},[automatic]);
 const rows=useMemo(()=>all.filter(m=>(school==='全部'||m.school===school)&&(!onlyRelated||textRelated(profile.major,m.major+' '+m.department+' '+m.fields.join(' ')))&&[m.name,m.school,m.department,m.major,...m.fields].join(' ').toLocaleLowerCase().includes(q.toLocaleLowerCase().trim())).sort((a,b)=>relevance(profile,{school:b.school,text:b.major+' '+b.department+' '+b.fields.join(' ')}).score-relevance(profile,{school:a.school,text:a.major+' '+a.department+' '+a.fields.join(' ')}).score),[all,q,school,profile,onlyRelated]);
 return <><div className="page-intro"><p className="micro-label">PEOPLE / RESEARCH</p><h1>导师与研究者</h1><p className="muted">根据所填专业筛选已收录的研究方向，也可以查看全部。</p></div><div className="radar-disclaimer">仅覆盖少量来源，自动提取信息可能遗漏或过期；官网名单中的导师类别不代表当前有招生名额或适用于你的申请周期。请查看名单与教师个人官网核实。</div><p className="muted text-sm mt-3" role="status">{status==='loading'?'正在读取官网资料…':status==='unavailable'?'自动资料暂时不可用，当前展示人工整理的记录。':`共 ${all.length} 位已收录研究者，其中 ${automatic.length} 位来自北大计算机学院官网定期提取。`}</p><div className="filter-bar"><input aria-label="搜索导师" value={q} onChange={e=>Q(e.target.value)} placeholder="搜索姓名、学校或研究方向"/><ChoiceSelect label="导师所在学校" value={school} onChange={S} options={[{value:'全部',label:'全部院校'},...Array.from(new Set(all.map(m=>m.school))).sort().map(x=>({value:x,label:x}))]}/>{profile.major&&<button className="outline" aria-pressed={onlyRelated} onClick={()=>OnlyRelated(!onlyRelated)}>{onlyRelated?'✓ 只看专业相关':'查看专业相关'}</button>}</div>{rows.length===0?<div className="card muted">没有匹配的研究者。当前覆盖有限，可切换为全部，或查阅院系官网。{onlyRelated&&<button className="text-link ml-3" onClick={()=>OnlyRelated(false)}>查看全部 →</button>}</div>:<div className="people-grid">{rows.map(m=><article className="card person-card" key={m.id}><div className="person-icon"><UsersRound size={21}/></div><div className="person-top"><span className="micro-label">{m.automatic?'官网名单自动提取':'人工整理的官网资料'}</span><span className="pill">招生状态待核实</span></div><h2>{m.name}</h2><p>{m.school} · {m.department}</p>{m.major&&<p>官网所列专业：{m.major}</p>}{m.roles.length>0&&<p>官网名单类别：{m.roles.join(' / ')}</p>}{relevance(profile,{school:m.school,text:m.major+' '+m.department+' '+m.fields.join(' ')}).reasons.length>0&&<p className="muted">排序依据：{relevance(profile,{school:m.school,text:m.major+' '+m.department+' '+m.fields.join(' ')}).reasons.join(' · ')}</p>}<div className="person-tags">{m.fields.map(f=><span key={f}>{f}</span>)}</div><div className="person-footer"><small>{m.automatic?'抓取时间':'人工核验'} {m.automatic?new Date(m.checked).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'}):m.checked}</small><div>{m.listUrl&&<a href={m.listUrl} target="_blank" rel="noopener noreferrer">官网名单 ↗</a>} <a href={m.source} target="_blank" rel="noopener noreferrer">教师官网 <ArrowUpRight size={15}/></a></div></div></article>)}</div>}</>
}
