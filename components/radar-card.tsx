'use client';
import {useState} from 'react';
import type {RadarSource} from '@/lib/radar';
import {verificationMayBeStale} from '@/lib/program';
import {StaggerItem} from '@/components/motion-ui';

type CheckState={status:'idle'|'loading'|'reachable'|'blocked'|'error';note:string};

export default function RadarCard({source,index,label,schoolId,onOpenSchool}:{source:RadarSource;index:number;label:string;schoolId:string;onOpenSchool:(id:string)=>void}){
 const [check,SetCheck]=useState<CheckState>({status:'idle',note:''});
 async function verify(){
  if(check.status==='loading')return;
  SetCheck({status:'loading',note:'正在核验官网…'});
  try{
   const response=await fetch('/api/sources/check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sourceId:source.id})});
   const data=await response.json();
   if(response.status===429){SetCheck({status:'error',note:data.error||'核验请求过于频繁，请稍后再试。'});return}
   if(!response.ok&&!data.status){SetCheck({status:'error',note:data.error||'这次没能完成自动核验，请稍后重试。'});return}
   const status=data.status==='reachable'||data.status==='blocked'||data.status==='error'?data.status:'error';
   SetCheck({status,note:data.note||'这次没能完成自动核验，请点访问官网人工查看'});
  }catch{
   SetCheck({status:'error',note:'这次没能完成自动核验，请稍后重试或点访问官网人工查看'});
  }
 }
 return <StaggerItem index={index} className="radar-card">
  <div className="card-top">{schoolId?<button type="button" className="pill school-pill" onClick={()=>onOpenSchool(schoolId)}>{label}</button>:<span className="pill">{label}</span>}<span className="card-pills"><span className="pill">{source.category}</span><span className="pill">{source.kind}</span></span></div>
  <h2>{source.title}</h2>
  <p className="index-meta">{source.published?`${source.published} · `:''}核验于 <span className="num date-keep">{source.verified}</span></p>
  <details className="more"><summary>摘要</summary><p>{source.description}</p><p className="index-meta">{source.institution}</p></details>
  {verificationMayBeStale(source.verified)&&<p className="status-line" role="status">距上次核验已超过 45 天。</p>}
  {check.status!=='idle'&&<p className={check.status==='blocked'||check.status==='error'?'status-line radar-check-note is-alert':'status-line radar-check-note'} role="status">{check.note}</p>}
  <p className="entry-actions card-actions">
   <a className="pill-btn" href={source.url} target="_blank" rel="noopener noreferrer">访问官网</a>
   <button type="button" className="pill-btn" onClick={()=>void verify()} disabled={check.status==='loading'}>{check.status==='loading'?'正在核验…':'立即核验'}</button>
  </p>
 </StaggerItem>;
}
