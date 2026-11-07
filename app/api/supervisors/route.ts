import {NextResponse} from 'next/server';
import {config} from '@/lib/admin';
import scuSeed from '@/data/scu-ai-faculty.json';
export const dynamic='force-dynamic';
type Entry={name:string;profile_url:string;direction:string;role:string};
type Snapshot={source_key:string;source_url:string;entries:Entry[];retrieved_at:string};
const specs:Record<string,{school:string;department:string;major:string;kind:'supervisor'|'faculty'}>={
 'pku-cs-supervisors':{school:'北京大学',department:'计算机学院',major:'计算机科学与技术',kind:'supervisor'},
 'scu-ai-faculty':{school:'四川大学',department:'人工智能学院',major:'',kind:'faculty'},
};
function toRecords(snapshots:Snapshot[]){return snapshots.flatMap(snapshot=>{
 const spec=specs[snapshot.source_key];if(!spec||!Array.isArray(snapshot.entries))return [];
 return snapshot.entries.map(x=>({name:x.name,...spec,direction:x.direction,listed_role:x.role,profile_url:x.profile_url,source_url:snapshot.source_url,retrieved_at:snapshot.retrieved_at}));
})}
export async function GET(){
 const c=config();
 if(!c)return NextResponse.json({status:'partial',records:toRecords([scuSeed])},{headers:{'Cache-Control':'no-store'}});
 try{
  const r=await fetch(`${c.url}/rest/v1/official_supervisor_snapshots?select=source_key,source_url,entries,retrieved_at&source_key=in.(pku-cs-supervisors,scu-ai-faculty)&limit=2`,{headers:{apikey:c.key},next:{revalidate:3600},signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error();const snapshots=await r.json();if(!Array.isArray(snapshots))throw Error();
  const existing=snapshots.find((s:Snapshot)=>s.source_key==='scu-ai-faculty');
  if(!existing)snapshots.push(scuSeed);
  return NextResponse.json({status:'connected',records:toRecords(snapshots)},{headers:{'Cache-Control':'public, max-age=300, s-maxage=3600'}});
 }catch{return NextResponse.json({status:'partial',records:toRecords([scuSeed])},{headers:{'Cache-Control':'no-store'}})}
}
