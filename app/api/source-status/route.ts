import {NextResponse} from 'next/server';
import {config} from '@/lib/admin';
import {sanitizeSourceRows} from '@/lib/source-status';
export const dynamic='force-dynamic';
export async function GET(){
 const c=config();
 if(!c)return NextResponse.json({status:'unavailable',sources:[]},{headers:{'Cache-Control':'no-store'}});
 try{
  const read=(name:string)=>fetch(`${c.url}/rest/v1/rpc/${name}`,{method:'POST',headers:{apikey:c.key,'Content-Type':'application/json'},body:'{}',cache:'no-store',signal:AbortSignal.timeout(8000)});
  let r=await read('public_source_status_v4');
  if(r.status===404)r=await read('public_source_status_v3');
  if(r.status===404)r=await read('public_source_status_v2');
  if(r.status===404)r=await read('public_source_status');
  if(!r.ok)throw Error();const data=await r.json();if(!Array.isArray(data))throw Error();
  return NextResponse.json({status:'ready',sources:sanitizeSourceRows(data)},{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({status:'unavailable',sources:[]},{headers:{'Cache-Control':'no-store'}})}
}
