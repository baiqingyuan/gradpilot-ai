'use client';
import {useEffect,useMemo,useState} from 'react';
import type {FacultyCoverage} from '@/lib/faculty-coverage';
import {facultyFreshnessWarning} from '@/lib/faculty-freshness';
import {formatDateTime} from '@/lib/format-date';
import {directoryStatusLabel,facultyDirectories} from '@/lib/faculty-directories';
import {schoolDisplayName,schoolSearchTerms} from '@/lib/program';
import {loadSupervisorCoverage} from '@/lib/supervisor-data';

function matchesQuery(text:string,query:string){
 return !query||text.toLocaleLowerCase().includes(query);
}

export default function FacultySourceBrowser(){
 const [coverage,setCoverage]=useState<FacultyCoverage[]>([]);
 const [status,setStatus]=useState('loading');
 const [query,setQuery]=useState('');
 useEffect(()=>{
  let active=true;
  loadSupervisorCoverage().then(data=>{
   if(!active)return;
   setCoverage(data.coverage);
   setStatus(data.status);
  }).catch(()=>{if(active)setStatus('unavailable')});
  return()=>{active=false};
 },[]);
 const needle=query.trim().toLocaleLowerCase();
 const coverageRows=useMemo(()=>coverage.filter(row=>matchesQuery([row.school,schoolDisplayName(row.school),row.department,...row.groups].join(' '),needle)),[coverage,needle]);
 const directories=useMemo(()=>facultyDirectories.filter(row=>matchesQuery([...schoolSearchTerms(row.school),row.title,row.scope].join(' '),needle)),[needle]);
 return <div className="settings-faculty">
  <label className="settings-search">
   <span className="sr-only">搜索师资来源与目录</span>
   <input value={query} onChange={event=>setQuery(event.target.value)} placeholder="学校、院系或目录名称" autoComplete="off"/>
  </label>
  <section className="settings-faculty-block">
   <h3>已加载师资来源与时效（{status==='loading'?'…':coverageRows.length} 个目录）</h3>
   <p className="muted">统计当前加载的师资目录，条目可能跨目录重复。请向院系确认教师在申请批次的招生情况。采集时间按北京时间。</p>
   {status==='loading'?<p role="status">正在读取来源…</p>:status==='unavailable'?<p className="muted" role="status">来源状态暂时读不出来。可以先查看下方官方师资目录。</p>:!coverageRows.length?<p className="muted">没有匹配的来源状态。</p>:<ul className="settings-source-list">{coverageRows.map(row=>{
    const reviewed=row.origin==='reviewed';
    const when=/^\d{4}-\d{2}-\d{2}$/.test(row.retrievedAt)?row.retrievedAt:formatDateTime(row.retrievedAt);
    const warning=facultyFreshnessWarning(row.retrievedAt,!reviewed);
    const school=schoolDisplayName(row.school)||row.school;
    return <li key={row.key} className="bubble-card settings-source-card">
     <b>{school} · {row.department}{row.groups.length?` · ${row.groups.join('、')}`:''}</b>
     <span>{row.entries} 条目录记录，其中 {row.withDirections} 条含研究方向</span>
     <span>{reviewed?`人工核验于 ${when}`:`${row.origin==='bundled'?'随网站发布的快照':'数据库快照'} · 采集于 ${when}`}</span>
     {warning&&<span role="status">{warning}</span>}
     {row.rejectedUpdate&&<span role="status">部分较新更新未通过检查，当前保留其他可用资料。</span>}
     <a className="text-link" href={row.url} target="_blank" rel="noopener noreferrer">核对官网目录</a>
    </li>;
   })}</ul>}
  </section>
  <section className="settings-faculty-block">
   <h3>各校官方师资目录</h3>
   <p className="muted">下面是目录入口。教师名录不等于当前招生名单。标成「只有目录入口 / 待核实」的条目没有自动名单。</p>
   {!directories.length?<p className="muted">没有匹配的已收录目录。</p>:<ul className="settings-source-list">{directories.map(row=><li key={row.url} className="bubble-card settings-source-card">
    <b>{schoolDisplayName(row.school)||row.school} · {row.title}</b>
    {directoryStatusLabel(row)&&<span>{directoryStatusLabel(row)}</span>}
    <span>{row.scope} · 入口检查：<span className="num">{row.checked}</span></span>
    <a className="text-link" href={row.url} target="_blank" rel="noopener noreferrer">查看学校官网</a>
   </li>)}</ul>}
  </section>
 </div>;
}
