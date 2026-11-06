'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { authorized, config } from '@/lib/admin';
import { revalidatePath } from 'next/cache';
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

export async function reviewCandidate(form: FormData) {
  const auth=await authorized();
  const id=String(form.get('id')||'');
  const status=String(form.get('status')||'');
  if(!auth || !/^[1-9][0-9]{0,15}$/.test(id) || !['reviewed','dismissed','pending'].includes(status)) redirect('/admin?review_error=1');
  let ok=false;
  try {
    const response=await fetch(`${auth.url}/rest/v1/source_candidates?id=eq.${id}`,{method:'PATCH',headers:{...auth.headers,'Content-Type':'application/json','Prefer':'return=representation'},body:JSON.stringify({status}),cache:'no-store'});
    if(response.ok){const rows=await response.json();ok=Array.isArray(rows)&&rows.length===1}
  } catch {}
  if(!ok) redirect('/admin?review_error=1');
  revalidatePath('/admin');
}
