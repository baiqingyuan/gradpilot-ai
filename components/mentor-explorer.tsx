'use client';
import ChoiceSelect from '@/components/choice-select';
import {useMemo,useState} from 'react';
import {ArrowUpRight,UsersRound} from 'lucide-react';
import {mentors} from '@/lib/people';
import {relevance} from '@/lib/relevance';
import type {Profile} from '@/lib/profile';
export default function MentorExplorer({profile}:{profile:Profile}){
 const [q,Q]=useState(''),[school,S]=useState('全部');
 const rows=useMemo(()=>mentors.filter(m=>(school==='全部'||m.school===school)&&[m.name,m.school,m.department,...m.fields].join(' ').toLocaleLowerCase().includes(q.toLocaleLowerCase().trim())).sort((a,b)=>relevance(profile,{school:b.school,text:b.department+' '+b.fields.join(' ')}).score-relevance(profile,{school:a.school,text:a.department+' '+a.fields.join(' ')}).score),[q,school,profile]);
 return <><div className="page-intro"><p className="micro-label">PEOPLE / RESEARCH</p><h1>导师与研究者</h1><p className="muted">从研究方向出发，发现值得进一步了解的学者。</p></div><div className="radar-disclaimer">当前仅收录 {mentors.length} 条人工核验的官网资料，最后核验 2026-11-06；列表仅按所填学校及专业关键词排序，不代表导师当前招生、具备招生资格或与你匹配。请以本人及院校官网为准。</div><div className="filter-bar"><input aria-label="搜索导师" value={q} onChange={e=>Q(e.target.value)} placeholder="搜索姓名、学校或研究方向"/><ChoiceSelect label="导师所在学校" value={school} onChange={S} options={[{value:'全部',label:'全部院校'},...Array.from(new Set(mentors.map(m=>m.school))).sort().map(x=>({value:x,label:x}))]}/></div>{rows.length===0?<div className="card muted">没有匹配的导师记录。目前收录范围有限，可换个关键词或直接查院系官网。</div>:<div className="people-grid">{rows.map(m=><article className="card person-card" key={m.id}><div className="person-icon"><UsersRound size={21}/></div><div className="person-top"><span className="micro-label">OFFICIAL PROFILE</span><span className="pill">招生状态待核实</span></div><h2>{m.name}</h2><p>{m.school}</p><p className="muted">{m.department}</p>{relevance(profile,{school:m.school,text:m.department+' '+m.fields.join(' ')}).reasons.length>0&&<p className="muted">排序依据：{relevance(profile,{school:m.school,text:m.department+' '+m.fields.join(' ')}).reasons.join(' · ')}</p>}<div className="person-tags">{m.fields.map(f=><span key={f}>{f}</span>)}</div><div className="person-footer"><small>人工核验 {m.checked}</small><a href={m.source} target="_blank" rel="noopener noreferrer">查看个人官网 <ArrowUpRight size={15}/></a></div></article>)}</div>}</>
}
