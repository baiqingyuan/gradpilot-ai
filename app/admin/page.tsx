import Link from 'next/link';
import { authorized, config } from '@/lib/admin';
import { formatDateTime } from '@/lib/format-date';
import { login, logout, reviewCandidate } from './actions';
export const dynamic='force-dynamic';
type Candidate={id:number;source_name:string;url:string;title:string;discovered_at:string;status:'pending'|'reviewed'|'dismissed'};
type Check={id:number;source_name:string;source_url:string;checked_at:string;status:string;detail:string|null};
const label:Record<string,string>={baseline:'已建立基线',unchanged:'未检测到变化',changed:'可能有变化 · 待人工核验',blocked:'访问受限',error:'检查失败'};
export default async function Admin({searchParams}:{searchParams:Promise<{error?:string;review_error?:string}>}) {
 const params=await searchParams; const auth=await authorized();
 let sources:{id:string,name:string,url:string,active:boolean}[]=[]; let failed=false; let checks:Check[]=[];let monitorFailed=false;let candidates:Candidate[]=[];let candidatesFailed=false;
 if(auth){
  const [sourceResult,checkResult,candidateResult]=await Promise.allSettled([
   fetch(`${auth.url}/rest/v1/sources?select=id,name,url,active&order=name`,{headers:auth.headers,cache:'no-store'}),
   fetch(`${auth.url}/rest/v1/monitor_checks?select=id,source_name,source_url,checked_at,status,detail&order=checked_at.desc&limit=30`,{headers:auth.headers,cache:'no-store'}),
   fetch(`${auth.url}/rest/v1/source_candidates?select=id,source_name,url,title,discovered_at,status&order=discovered_at.desc&limit=50`,{headers:auth.headers,cache:'no-store'})]);
  try{if(sourceResult.status!=='fulfilled'||!sourceResult.value.ok)throw Error();sources=await sourceResult.value.json()}catch{failed=true}
  try{if(checkResult.status!=='fulfilled'||!checkResult.value.ok)throw Error();checks=await checkResult.value.json()}catch{monitorFailed=true}
  try{if(candidateResult.status!=='fulfilled'||!candidateResult.value.ok)throw Error();candidates=await candidateResult.value.json()}catch{candidatesFailed=true}
 }
 return <main className="plain-page"><p><Link href="/" className="text-link">返回首页</Link></p><header className="page-intro"><h1>管理后台</h1><p>仅授权管理员可查看监测记录与数据源。时间均为北京时间。</p></header>{auth?<>
  <section><div className="entry-actions"><div><h2>官网监测记录</h2><p className="muted">页面变化只作为核验线索，不会自动发布招生信息。</p></div><form action={logout}><button className="line-btn">退出登录</button></form></div>{monitorFailed?<p className="empty">监测表尚未配置或暂时不可用。</p>:checks.length===0?<p className="empty">暂无监测记录，定时任务可能尚未配置。</p>:<ul className="entry-list">{checks.map(c=><li key={c.id}><p className="entry-actions"><a href={c.source_url} target="_blank" rel="noopener noreferrer">{c.source_name}</a><span className="pill">{label[c.status]||'未知状态'}</span></p><p className="index-meta"><span className="num">{formatDateTime(c.checked_at)}</span>{c.detail?` · ${c.detail}`:''}</p></li>)}</ul>}</section>
  <section><h2>待核验的官网线索</h2><p className="muted">标题和链接由程序筛选，只供管理员核验。不会自动发布，也不代表最新通知或招生资格。</p>{params.review_error&&<p className="status-line is-alert" role="alert">操作失败，请确认管理员权限后重试。</p>}{candidatesFailed?<p className="empty">候选线索功能尚未配置或暂时不可用。</p>:candidates.length===0?<p className="empty">暂无线索。需要先启用候选采集，并等待定时检查。</p>:<ul className="entry-list">{candidates.map(c=><li key={c.id}><a href={c.url} target="_blank" rel="noopener noreferrer">{c.title}</a><p className="index-meta">{c.source_name} · 发现于 <span className="num">{formatDateTime(c.discovered_at)}</span> · {c.status==='pending'?'待核验':c.status==='reviewed'?'已核验':'已忽略'}</p><div className="entry-actions">{(['reviewed','dismissed','pending'] as const).filter(status=>status!==c.status).map(status=><form action={reviewCandidate} key={status}><input type="hidden" name="id" value={c.id}/><input type="hidden" name="status" value={status}/><button className="line-btn">{status==='reviewed'?'标记已核验':status==='dismissed'?'忽略':'恢复待核验'}</button></form>)}</div></li>)}</ul>}</section>
  <section><h2>后台数据源</h2>{failed?<p className="status-line is-alert" role="alert">数据源没有加载出来。请稍后重试。</p>:sources.length===0?<p className="empty">暂无后台数据源。</p>:<ul className="entry-list">{sources.map(s=><li key={s.id}><b>{s.name}</b><p className="url">{s.url}</p><p className="index-meta">{s.active?'启用':'停用'}</p></li>)}</ul>}</section>
 </>: <section><h2>管理员登录</h2>{!config()?<p className="muted">当前环境没有配置数据库（需要 SUPABASE_URL 和 SUPABASE_ANON_KEY）。管理后台的登录和监测记录依赖数据库，所以现在不能登录。前台资料仍使用随网站发布的快照。</p>:<>
  <p className="muted">需要已授权的管理员账号。</p>
  {params.error&&<p className="status-line is-alert" role="alert">登录失败，请检查账号信息或稍后重试。</p>}
  <form action={login} className="group-stack"><label className="profile-field">邮箱<input type="email" name="email" required autoComplete="username"/></label><label className="profile-field">密码<input type="password" name="password" required autoComplete="current-password"/></label><p><button className="action">登录</button></p></form>
  <p className="muted">没有管理员权限的账号无法访问管理数据。</p>
 </>}</section>}</main>
}
