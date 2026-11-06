import Link from 'next/link';
import { authorized, config } from '@/lib/admin';
import { login, logout } from './actions';
export const dynamic='force-dynamic';
type Check={id:number;source_name:string;source_url:string;checked_at:string;status:string;detail:string|null};
const label:Record<string,string>={baseline:'已建立基线',unchanged:'未检测到变化',changed:'可能有变化 · 待人工核验',blocked:'访问受限',error:'检查失败'};
export default async function Admin({searchParams}:{searchParams:Promise<{error?:string}>}) {
 const params=await searchParams; const auth=await authorized();
 let sources:{id:string,name:string,url:string,active:boolean}[]=[]; let failed=false; let checks:Check[]=[];let monitorFailed=false;
 if(auth){
  const [sourceResult,checkResult]=await Promise.allSettled([
   fetch(`${auth.url}/rest/v1/sources?select=id,name,url,active&order=name`,{headers:auth.headers,cache:'no-store'}),
   fetch(`${auth.url}/rest/v1/monitor_checks?select=id,source_name,source_url,checked_at,status,detail&order=checked_at.desc&limit=30`,{headers:auth.headers,cache:'no-store'})]);
  try{if(sourceResult.status!=='fulfilled'||!sourceResult.value.ok)throw Error();sources=await sourceResult.value.json()}catch{failed=true}
  try{if(checkResult.status!=='fulfilled'||!checkResult.value.ok)throw Error();checks=await checkResult.value.json()}catch{monitorFailed=true}
 }
 return <main className="max-w-4xl mx-auto p-6 md:p-12"><Link href="/" className="text-sm text-[#b6d9a4]">← 返回工作台</Link><h1 className="text-3xl font-bold mt-8">管理后台</h1><p className="muted">仅授权管理员可查看监测记录与数据源。</p>{auth?<><div className="card"><div className="flex justify-between"><div><h2 className="font-bold text-xl">官网监测记录</h2><p className="muted text-sm">页面变化仅作为核验线索，不会自动发布招生信息。</p></div><form action={logout}><button className="outline">退出登录</button></form></div>{monitorFailed?<p className="muted mt-5">监测表尚未配置或暂时不可用。</p>:checks.length===0?<p className="muted mt-5">暂无监测记录，定时任务可能尚未配置。</p>:<ul>{checks.map(c=><li key={c.id} className="border-t py-4"><div className="flex flex-wrap justify-between gap-2"><a className="underline" href={c.source_url} target="_blank" rel="noopener noreferrer">{c.source_name} ↗</a><span className="pill">{label[c.status]||'未知状态'}</span></div><p className="muted text-sm mt-2 mb-0">{new Date(c.checked_at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})}（北京时间）{c.detail?' · '+c.detail:''}</p></li>)}</ul>}</div><div className="card mt-4"><h2 className="font-bold text-xl">后台数据源</h2>{failed?<p role="alert" className="mt-5">数据源加载失败，请稍后重试。</p>:sources.length===0?<p className="muted mt-5">暂无后台数据源。</p>:<ul>{sources.map(s=><li key={s.id} className="border-t py-4"><b>{s.name}</b><p className="muted break-all text-sm">{s.url} · {s.active?'启用':'停用'}</p></li>)}</ul>}</div></>:<div className="card max-w-md"><h2 className="font-bold text-xl">管理员登录</h2>{!config()?<p className="muted">尚未配置 Supabase，管理功能不可用。</p>:<><p className="muted text-sm">需要已授权的管理员账号。</p>{params.error&&<p role="alert" className="text-red-700">登录失败，请检查账号信息或稍后重试。</p>}<form action={login} className="grid gap-4"><label>邮箱<input className="w-full mt-1" type="email" name="email" required autoComplete="username"/></label><label>密码<input className="w-full mt-1" type="password" name="password" required autoComplete="current-password"/></label><button className="action">登录</button></form><p className="muted text-sm mt-4">没有管理员权限的账号无法访问管理数据。</p></>}</div>}</main>
}
