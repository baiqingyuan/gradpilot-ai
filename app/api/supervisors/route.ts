import {NextResponse} from 'next/server';
import {config} from '@/lib/admin';
export const dynamic='force-dynamic';
export async function GET(){
 const c=config();if(!c)return NextResponse.json({status:'unconfigured',records:[]},{headers:{'Cache-Control':'no-store'}});
 try{
  const r=await fetch(`${c.url}/rest/v1/official_supervisor_snapshots?select=source_key,source_url,entries,retrieved_at&source_key=eq.pku-cs-supervisors&limit=1`,{headers:{apikey:c.key},next:{revalidate:3600},signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error();const snapshots=await r.json();if(!Array.isArray(snapshots))throw Error();
  const snapshot=snapshots[0];const records=snapshot&&Array.isArray(snapshot.entries)?snapshot.entries.map((x:{name:string;profile_url:string;direction:string;role:string})=>({name:x.name,school:'北京大学',department:'计算机学院',major:'计算机科学与技术',direction:x.direction,listed_role:x.role,profile_url:x.profile_url,source_url:snapshot.source_url,retrieved_at:snapshot.retrieved_at})):[];
  return NextResponse.json({status:'connected',records},{headers:{'Cache-Control':'public, max-age=300, s-maxage=3600'}});
 }catch{return NextResponse.json({status:'unavailable',records:[]},{status:503,headers:{'Cache-Control':'no-store'}})}
}
