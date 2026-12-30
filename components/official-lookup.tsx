'use client';
import {useEffect,useRef,useState} from 'react';
import {StaggerItem} from '@/components/motion-ui';
import SearchField from '@/components/search-field';
import ScopeNote from '@/components/scope-note';
type Result={id:string;school:string;program:string;url:string;verifiedAt:string};
export default function OfficialLookup({initialQuery='',onQuery,open=false,onOpen}:{initialQuery?:string;onQuery?:(query:string)=>void;open?:boolean;onOpen?:(open:boolean)=>void}){
 const [query,Query]=useState(initialQuery),[status,Status]=useState('idle'),[results,Results]=useState<Result[]>([]),[lastQuery,LastQuery]=useState('');
 const ran=useRef('');
 async function lookup(raw=query){
  const q=raw.trim();if(q.length<2)return;
  ran.current=q;Query(q);LastQuery(q);onQuery?.(q);Status('loading');Results([]);
  try{const r=await fetch('/api/official-lookup?q='+encodeURIComponent(q));const data=await r.json();if(!r.ok)throw Error();Results(data.results);Status(data.status)}catch{Status('unavailable')}
 }
 useEffect(()=>{
  Query(initialQuery);
  const q=initialQuery.trim();
  if(q.length>=2&&ran.current!==q)void lookup(q);
 },[initialQuery]);
 const searchUrl='https://www.bing.com/search?q='+encodeURIComponent(query.trim()+' 研究生 招生 graduate admissions official');
 return <details className="lookup" id="lookup" open={open} onToggle={event=>onOpen?.(event.currentTarget.open)}><summary>查找已核对的官网入口</summary><ScopeNote><p>只搜已经打开官网、核对过名称的页面，不会搜下面的项目列表。点击搜索不会访问官网。</p></ScopeNote><div className="lookup-row"><SearchField label="搜索官网入口" value={query} onChange={Query} placeholder="学校或通知，例如：港大、南开" hotkey={false} onEnter={()=>void lookup()}/><button className="line-btn" onClick={()=>void lookup()} disabled={query.trim().length<2||status==='loading'}>{status==='loading'?'正在查找…':'搜索入口'}</button></div>{query.trim()&&<p className="lookup-extra"><a className="text-link" href={searchUrl} target="_blank" rel="noopener noreferrer">用必应查找公开页面</a></p>}{status==='unsupported'&&<p role="status" className="muted">「{lastQuery}」还没有核对过的官网入口。可以用下面的项目列表继续找。</p>}{status==='unavailable'&&<p role="alert" className="status-line is-alert">官网入口暂时查不了。请稍后重试。</p>}{status==='ok'&&<p className="result-count" role="status">找到 {results.length} 条已核对入口</p>}{status==='ok'&&<ul className="entry-list">{results.map((r,index)=><StaggerItem key={r.id} index={index}><p className="entry-title">{r.school}</p><p>{r.program}</p><p className="index-meta">核对于 <span className="num">{r.verifiedAt}</span></p><a className="text-link" href={r.url} target="_blank" rel="noopener noreferrer">打开官网</a></StaggerItem>)}</ul>}</details>;
}
