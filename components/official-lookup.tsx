'use client';
import {useState} from 'react';
type Result={id:string;school:string;program:string;url:string;verifiedAt:string};
export default function OfficialLookup({query}:{query:string}){
 const [status,Status]=useState('idle'),[results,Results]=useState<Result[]>([]),[lastQuery,LastQuery]=useState('');
 async function lookup(){
  const q=query.trim();if(q.length<2)return;
  LastQuery(q);Status('loading');Results([]);
  try{const r=await fetch('/api/official-lookup?q='+encodeURIComponent(q));const data=await r.json();if(!r.ok)throw Error();Results(data.results);Status(data.status)}catch{Status('unavailable')}
 }
 const searchUrl='https://www.bing.com/search?q='+encodeURIComponent(query.trim()+' 研究生 招生 graduate admissions official');
 return <section className="card mb-5" aria-label="官网查询"><h2 className="font-bold">查找官网招生信息</h2><p className="muted">从已核验的少量项目官网入口中搜索。目前只有牛津大学、卡内基梅隆大学、新加坡国立大学三条计算机硕士相关页面，尚未覆盖所有学校或专业。剑桥大学已有教师目录，这里没有对应招生项目。其他已收录项目请到「项目探索」按校名或别名检索。点击查询不会实时抓取官网。</p><div className="flex gap-3 flex-wrap"><button className="outline" onClick={lookup} disabled={query.trim().length<2||status==='loading'}>{status==='loading'?'正在查找…':'搜索已收录的官网'}</button>{query.trim()&&<a className="text-link" href={searchUrl} target="_blank" rel="noopener noreferrer">在必应查找相关招生信息 ↗</a>}</div>{status==='unsupported'&&<p role="status" className="muted mt-3">“{lastQuery}”暂无匹配的已收录官网；可使用搜索入口查找。</p>}{status==='unavailable'&&<p role="alert" className="muted mt-3">查询暂时不可用，请稍后重试。</p>}{status==='ok'&&results.map(r=><div className="detail-row mt-3" key={r.id}><b>{r.school} · {r.program}</b><span>官网链接人工核验：{r.verifiedAt}；信息可能已变化。</span><a className="text-link" href={r.url} target="_blank" rel="noopener noreferrer">打开官网查看要求、截止日期与费用 ↗</a><p className="muted">该链接是信息入口，不代表当前招生状态；具体专业、申请时间及费用请在官网核实。</p></div>)}</section>;
}
