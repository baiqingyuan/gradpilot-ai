'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { config } from '@/lib/admin';
export async function login(form: FormData) {
  const c=config(); const email=String(form.get('email')||'').trim(); const password=String(form.get('password')||'');
  if(!c || !email || !password) redirect('/admin?error=1');
  let token=''; let expires=0;
  try { const r=await fetch(`${c.url}/auth/v1/token?grant_type=password`,{method:'POST',headers:{apikey:c.key,'Content-Type':'application/json'},body:JSON.stringify({email,password}),cache:'no-store'}); if(r.ok){const data=await r.json();token=data.access_token;expires=Number(data.expires_in)||3600;} } catch {}
  if(!token) redirect('/admin?error=1');
  (await cookies()).set('gp_admin_session',token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:Math.min(expires,3600)});
  redirect('/admin');
}
export async function logout() { (await cookies()).delete('gp_admin_session'); redirect('/admin'); }
