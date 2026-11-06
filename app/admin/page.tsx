import Link from 'next/link';
import { authorized, config } from '@/lib/admin';
import { login, logout } from './actions';
export const dynamic='force-dynamic';
export default async function Admin({searchParams}:{searchParams:Promise<{error?:string}>}) {
 const params=await searchParams; const auth=await authorized();
 let sources:{id:string,name:string,url:string,active:boolean}[]=[]; let failed=false;
 if(auth){try{const r=await fetch(`${auth.url}/rest/v1/sources?select=id,name,url,active&order=name`,{headers:auth.headers,cache:'no-store'});if(!r.ok)throw Error();sources=await r.json()}catch{failed=true}}
 return <main className="max-w-4xl mx-auto p-6 md:p-12"><Link href="/" className="text-sm text-[#145a46]">← 返回工作台</Link><h1 className="text-3xl font-bold mt-8">管理后台</h1><p className="muted">仅授权管理员可查看数据源。</p>{auth?<div className="card"><div className="flex justify-between"><h2 className="font-bold text-xl">数据源</h2><form action={logout}><button className="outline">退出登录</button></form></div>{failed?<p role="alert" className="mt-5">数据源加载失败，请稍后重试。</p>:sources.length===0?<p className="muted mt-5">暂无数据源。采集与审核功能尚未启用。</p>:<ul>{sources.map(s=><li key={s.id} className="border-t py-4"><b>{s.name}</b><p className="muted break-all text-sm">{s.url} · {s.active?'启用':'停用'}</p></li>)}</ul>}</div>:<div className="card max-w-md"><h2 className="font-bold text-xl">管理员登录</h2>{!config()?<p className="muted">尚未配置 Supabase，管理功能不可用。</p>:<><p className="muted text-sm">需要已授权的管理员账号。</p>{params.error&&<p role="alert" className="text-red-700">登录失败，请检查账号信息或稍后重试。</p>}<form action={login} className="grid gap-4"><label>邮箱<input className="w-full mt-1" type="email" name="email" required autoComplete="username"/></label><label>密码<input className="w-full mt-1" type="password" name="password" required autoComplete="current-password"/></label><button className="action">登录</button></form><p className="muted text-sm mt-4">没有管理员权限的账号无法访问管理数据。</p></>}</div>}</main>
}
