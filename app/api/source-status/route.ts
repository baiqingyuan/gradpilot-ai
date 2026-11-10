import {NextResponse} from 'next/server';
import {config} from '@/lib/admin';
import {sanitizeSourceRows} from '@/lib/source-status';
export const dynamic='force-dynamic';
export async function GET(){
 const c=config();
 if(!c)return NextResponse.json({status:'unavailable',sources:[]},{headers:{'Cache-Control':'no-store'}});
 try{
  const r=await fetch(`${c.url}/rest/v1/rpc/public_source_status`,{method:'POST',headers:{apikey:c.key,'Content-Type':'application/json'},body:'{}',cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error();const data=await r.json();if(!Array.isArray(data))throw Error();
  return NextResponse.json({status:'ready',sources:sanitizeSourceRows(data)},{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({status:'unavailable',sources:[]},{headers:{'Cache-Control':'no-store'}})}
}
