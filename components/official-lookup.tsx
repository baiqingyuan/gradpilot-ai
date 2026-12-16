'use client';
import {useEffect,useState} from 'react';
type Result={id:string;school:string;program:string;url:string;verifiedAt:string};
export default function OfficialLookup({initialQuery='',onQuery}:{initialQuery?:string;onQuery?:(query:string)=>void}){
 const [query,Query]=useState(initialQuery),[status,Status]=useState('idle'),[results,Results]=useState<Result[]>([]),[lastQuery,LastQuery]=useState('');
 async function lookup(raw=query){
  const q=raw.trim();if(q.length<2)return;
  Query(q);LastQuery(q);onQuery?.(q);Status('loading');Results([]);
  try{const r=await fetch('/api/official-lookup?q='+encodeURIComponent(q));const data=await r.json();if(!r.ok)throw Error();Results(data.results);Status(data.status)}catch{Status('unavailable')}
 }
 useEffect(()=>{if(initialQuery.trim().length>=2)void lookup(initialQuery)},[]);
 const searchUrl='https://www.bing.com/search?q='+encodeURIComponent(query.trim()+' 研究生 招生 graduate admissions official');
 return <section className="lookup" id="lookup" aria-label="官网查询"><h2>查找已核对的官网入口</h2><p className="muted">这里只搜已经打开官网、核对过名称的入口，不是全部已收录项目。点击搜索不会访问官网。搜索词会留在网址里，复制链接就能把结果发给别人。没找到时，可以用下面的项目列表，或打开必应查看公开结果。</p><div className="lookup-row"><input aria-label="搜索官网入口" value={query} onChange={e=>Query(e.target.value)} placeholder="学校或通知，例如：港大、南开、计算机硕士" onKeyDown={e=>{if(e.key==='Enter')void lookup()}}/><button className="line-btn" onClick={()=>void lookup()} disabled={query.trim().length<2||status==='loading'}>{status==='loading'?'正在查找…':'搜索'}</button></div>{query.trim()&&<p className="lookup-extra"><a className="text-link" href={searchUrl} target="_blank" rel="noopener noreferrer">用必应查找招生信息</a></p>}{status==='unsupported'&&<p role="status" className="muted">“{lastQuery}”还没有核对过的官网入口。</p>}{status==='unavailable'&&<p role="alert" className="muted">查询暂时不可用，请稍后重试。</p>}{status==='ok'&&<p className="result-count" role="status">找到 {results.length} 条已核对入口</p>}{status==='ok'&&<ul className="entry-list">{results.map(r=><li key={r.id}><b>{r.school} · {r.program}</b><span className="index-meta">打开核对日期：{r.verifiedAt}。页面内容之后可能变过。</span><a className="text-link" href={r.url} target="_blank" rel="noopener noreferrer">打开官网</a></li>)}</ul>}</section>;
}
