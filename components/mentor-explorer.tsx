'use client';
import {facultyFreshnessWarning} from '@/lib/faculty-freshness';
import FacultyCoveragePanel from '@/components/faculty-coverage-panel';
import type {FacultyCoverage} from '@/lib/faculty-coverage';
import ChoiceSelect from '@/components/choice-select';
import {useEffect,useMemo,useRef,useState} from 'react';
import {loadSupervisors,mergeSupervisors,type Person} from '@/lib/supervisor-data';
import {relevance,textRelated} from '@/lib/relevance';
import {directoryStatusLabel,facultyDirectories} from '@/lib/faculty-directories';
import {schoolDisplayName,schoolSearchTerms} from '@/lib/program';
import {presentRole,presentSchoolName} from '@/lib/role-label';
import {facultyStatusNote} from '@/lib/data-status';
import type {MentorSearchState} from '@/lib/search-state';
import type {Profile} from '@/lib/profile';

function roleLine(role:string){
 const shown=presentRole(role);
 return shown.note?`${shown.primary}（${shown.note}）`:shown.primary;
}

export default function MentorExplorer({profile,browse,onBrowse}:{profile:Profile;browse:MentorSearchState;onBrowse:(next:MentorSearchState)=>void}){
 const [coverage,Coverage]=useState<FacultyCoverage[]>([]);
 const [automatic,Automatic]=useState<Person[]>([]),[status,Status]=useState('loading'),[database,Database]=useState(''),[warningSchools,WarningSchools]=useState<string[]>([]);
 useEffect(()=>{let active=true;loadSupervisors().then(data=>{if(!active)return;Automatic(data.people);Coverage(data.coverage);Status(data.status);Database(data.database);WarningSchools(data.warningSchools)}).catch(()=>{if(active)Status('unavailable')});return()=>{active=false}},[]);
 const majorSeen=useRef(profile.major);
 useEffect(()=>{
  if(majorSeen.current===profile.major)return;
  const previous=majorSeen.current;
  majorSeen.current=profile.major;
  if(!previous||!browse.related)return;
  onBrowse({...browse,related:false});
 },[profile.major,browse,onBrowse]);
 const all=useMemo(()=>mergeSupervisors(automatic),[automatic]);
 const rows=useMemo(()=>all.filter(m=>(browse.school==='全部'||m.school===browse.school)&&(!browse.related||textRelated(profile.major,m.major+' '+m.fields.join(' ')))&&[m.name,...schoolSearchTerms(m.school),m.department,m.major,...(m.sourceGroups||[]),...m.fields].join(' ').toLocaleLowerCase().includes(browse.q.toLocaleLowerCase().trim())).sort((a,b)=>relevance(profile,{school:b.school,text:b.major+' '+b.fields.join(' ')}).score-relevance(profile,{school:a.school,text:a.major+' '+a.fields.join(' ')}).score),[all,browse,profile]);
 const groups=useMemo(()=>{
  const order:string[]=[];const map=new Map<string,Person[]>();
  for(const person of rows){
   if(!map.has(person.school)){map.set(person.school,[]);order.push(person.school)}
   map.get(person.school)?.push(person);
  }
  return order.map(school=>({school,people:map.get(school)||[]}));
 },[rows]);
 return <><div className="page-intro"><h1>导师与研究者</h1><p className="muted">按学校分组。能对上已核对中文名的学校，标题用中文，并附校名原文。职称只在整段或开头能确定时给出中文，其余保留官网原文。排序只看你填的学校和专业，不代表招生意向。</p></div><p className="note">只覆盖少量来源。自动提取可能遗漏或过期。官网名单里的职称和导师类别，都不代表当前有招生名额。招生状态要看名单和教师个人页面。</p><p className="result-count" role="status">{facultyStatusNote(status,database,all.length)}</p>{warningSchools.length>0&&<p className="note" role="status">{warningSchools.join('、')}的部分较新资料未通过完整性或格式检查，正在展示其他可用资料，请核对官网。</p>}<div className="filter-bar"><input aria-label="搜索导师" value={browse.q} onChange={e=>onBrowse({...browse,q:e.target.value})} placeholder="搜索姓名、学校或研究方向"/><ChoiceSelect label="导师所在学校" value={browse.school} onChange={school=>onBrowse({...browse,school})} options={[{value:'全部',label:'全部院校'},...Array.from(new Set([...all.map(m=>m.school),...facultyDirectories.map(d=>d.school)])).sort().map(x=>({value:x,label:schoolDisplayName(x)||x}))]}/>{profile.major&&<button className="line-btn" aria-pressed={browse.related} onClick={()=>onBrowse({...browse,related:!browse.related})}>{browse.related?'只看专业相关':'查看专业相关'}</button>}</div><FacultyCoveragePanel sources={coverage} school={browse.school} status={status}/><section className="fold"><details><summary>各校官方师资目录</summary><p className="muted">下面是目录入口。教师名录不等于当前招生名单。标成「只有目录入口 / 待核实」的条目没有自动名单，访问受限时不会绕过验证。</p>{facultyDirectories.filter(d=>(browse.school==='全部'||d.school===browse.school)&&(!browse.q.trim()||[...schoolSearchTerms(d.school),d.title].join(' ').toLocaleLowerCase().includes(browse.q.trim().toLocaleLowerCase()))).map(d=><div className="detail-row" key={d.url}><b>{schoolDisplayName(d.school)||d.school} · {d.title}</b>{directoryStatusLabel(d)&&<span>{directoryStatusLabel(d)}</span>}<span>{d.scope} · 入口检查：{d.checked}</span><a className="text-link" href={d.url} target="_blank" rel="noopener noreferrer">查看学校官网</a></div>)}{!facultyDirectories.some(d=>(browse.school==='全部'||d.school===browse.school)&&(!browse.q.trim()||[...schoolSearchTerms(d.school),d.title].join(' ').toLocaleLowerCase().includes(browse.q.trim().toLocaleLowerCase())))&&<p className="muted">暂无匹配的已收录目录。</p>}</details></section>{rows.length===0?<p className="empty" role="status">没有匹配的研究者。当前覆盖有限，可以清空条件，或查阅院系官网。{browse.related&&<button className="text-link" onClick={()=>onBrowse({...browse,related:false})}>查看全部</button>}</p>:<div className="group-stack">{groups.map(group=>{const shown=presentSchoolName(group.school,schoolDisplayName(group.school));return <section key={group.school}><h2>{shown.primary}</h2>{shown.note&&<p className="name-note">{shown.note}</p>}<ul className="entry-list">{group.people.map(m=><li key={m.id}><h3>{m.name}{/\(emeritus\)/i.test(m.name)&&<span className="name-note">官网标注荣休</span>}</h3><p className="index-meta">{m.kind==='faculty'?(m.automatic?'官网教师名录自动提取':'官网教师名录人工核验'):m.kind==='supervisor'?(m.automatic?'官网导师名单自动提取':'官网导师名单人工核验'):'人工整理的官网资料'} · {m.department||'院系待核实'}{/[A-Za-z]{4,}/.test(m.department)&&!/[\u4e00-\u9fff]/.test(m.department)?' · 院系名称保留官网原文':''}</p>{facultyFreshnessWarning(m.checked,m.automatic)&&<p role="status">{facultyFreshnessWarning(m.checked,m.automatic)}</p>}{m.major&&<p>官网所列专业：{m.major}</p>}{!!m.sourceGroups?.length&&<p>官网名录分组：{m.sourceGroups.join('、')}</p>}{!!m.listedRoles?.length&&<p>官网所列职称／身份：{m.listedRoles.map(roleLine).join('；')}。招生情况须另行核实。</p>}{m.listings.length>0&&<p>官网所列指导信息：{m.listings.map(x=>x.direction?`${x.direction}（${roleLine(x.role)}）`:roleLine(x.role)).join('；')}</p>}{relevance(profile,{school:m.school,text:m.major+' '+m.fields.join(' ')}).reasons.length>0&&<p className="muted">排序依据：{relevance(profile,{school:m.school,text:m.major+' '+m.fields.join(' ')}).reasons.join(' · ')}</p>}{m.fields.length===0?<p className="muted">研究方向待核实，请查看官网资料。</p>:<p>研究方向：{m.fields.join('、')}</p>}<p className="entry-actions"><small>{m.automatic?'抓取时间':'人工核验'} {m.automatic&&!/^\d{4}-\d{2}-\d{2}$/.test(m.checked)?new Date(m.checked).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'}):m.checked}</small>{m.listUrl&&<a href={m.listUrl} target="_blank" rel="noopener noreferrer">官网名单</a>}{m.source!==m.listUrl?<a href={m.source} target="_blank" rel="noopener noreferrer">教师官网</a>:<span className="muted">个人主页待核实</span>}</p></li>)}</ul></section>})}</div>}</>;
}
