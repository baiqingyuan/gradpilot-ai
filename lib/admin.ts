import 'server-only';
import { cookies } from 'next/headers';

export function config() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  try { const parsed = new URL(url); if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && ['localhost','127.0.0.1'].includes(parsed.hostname))) return null; return {url: parsed.origin, key}; } catch { return null; }
}
export async function authorized() {
  const c = config(); const token = (await cookies()).get('gp_admin_session')?.value;
  if (!c || !token) return null;
  const headers = {apikey:c.key, Authorization:`Bearer ${token}`};
  try {
    const user = await fetch(`${c.url}/auth/v1/user`,{headers,cache:'no-store'});
    if (!user.ok) return null;
    const role = await fetch(`${c.url}/rest/v1/rpc/is_admin`,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:'{}',cache:'no-store'});
    if (!role.ok || await role.json() !== true) return null;
    return { ...c, headers };
  } catch { return null; }
}
