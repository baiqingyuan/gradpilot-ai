import {NextResponse} from 'next/server';
import {config} from '@/lib/admin';
import {chooseNewestSnapshots,type SourceSnapshot} from '@/lib/snapshot-selection';
import shuSeed from '@/data/shu-cs-faculty.json';
import scuSeed from '@/data/scu-ai-faculty.json';
import ustcSeed from '@/data/ustc-cs-professors.json';
import ustcAssociateSeed from '@/data/ustc-cs-associate-professors.json';
import njuSeed from '@/data/nju-cs-professors.json';
import njuAssociateSeed from '@/data/nju-cs-associate-list.json';
import oxfordSeed from '@/data/oxford-cs-faculty.json';
import buaaSeed from '@/data/buaa-cs-faculty.json';
import cambridgeSeed from '@/data/cambridge-cs-faculty.json';
export const dynamic='force-dynamic';
type Snapshot=SourceSnapshot;
const specs:Record<string,{school:string;department:string;major:string;kind:'supervisor'|'faculty'}>={
 'pku-cs-supervisors':{school:'北京大学',department:'计算机学院',major:'计算机科学与技术',kind:'supervisor'},
 'shu-cs-faculty-v2':{school:'上海大学',department:'计算机工程与科学学院',major:'',kind:'faculty'},
 'scu-ai-faculty':{school:'四川大学',department:'人工智能学院',major:'',kind:'faculty'},
 'ustc-cs-professors':{school:'中国科学技术大学',department:'计算机科学与技术学院',major:'',kind:'faculty'},
 'ustc-cs-associate-professors':{school:'中国科学技术大学',department:'计算机科学与技术学院',major:'',kind:'faculty'},
 'nju-cs-professors':{school:'南京大学',department:'计算机学院',major:'',kind:'faculty'},
 'nju-cs-associate-list':{school:'南京大学',department:'计算机学院',major:'',kind:'faculty'},
 'oxford-cs-faculty':{school:'University of Oxford',department:'Department of Computer Science',major:'',kind:'faculty'},
 'buaa-cs-faculty-v2':{school:'北京航空航天大学',department:'计算机学院',major:'',kind:'faculty'},
 'cambridge-cs-faculty':{school:'University of Cambridge',department:'Department of Computer Science and Technology',major:'',kind:'faculty'},
};
const seeds=[shuSeed,scuSeed,ustcSeed,ustcAssociateSeed,njuSeed,njuAssociateSeed,oxfordSeed,buaaSeed,cambridgeSeed];
const expectedSources:Record<string,string>={...Object.fromEntries(seeds.map(s=>[s.source_key,s.source_url])),'pku-cs-supervisors':'https://cs.pku.edu.cn/zsxx/yjszs/dsxx.htm'};
function toRecords(snapshots:Snapshot[]){return snapshots.flatMap(snapshot=>{
 const spec=specs[snapshot.source_key];if(!spec||!Array.isArray(snapshot.entries))return [];
 return snapshot.entries.map(x=>({name:x.name,...spec,direction:x.direction,listed_role:x.role,profile_url:x.profile_url,source_url:snapshot.source_url,retrieved_at:snapshot.retrieved_at}));
})}
export async function GET(){
 const c=config();
 if(!c)return NextResponse.json({status:'partial',records:toRecords(seeds)},{headers:{'Cache-Control':'no-store'}});
 try{
  const r=await fetch(`${c.url}/rest/v1/official_supervisor_snapshots?select=source_key,source_url,entries,retrieved_at&source_key=in.(shu-cs-faculty-v2,pku-cs-supervisors,scu-ai-faculty,ustc-cs-professors,ustc-cs-associate-professors,nju-cs-professors,nju-cs-associate-list,oxford-cs-faculty,buaa-cs-faculty-v2,cambridge-cs-faculty)&limit=10`,{headers:{apikey:c.key},next:{revalidate:3600},signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error();const snapshots=await r.json();if(!Array.isArray(snapshots))throw Error();
  const selected=chooseNewestSnapshots(seeds,snapshots,expectedSources);
  return NextResponse.json({status:'connected',records:toRecords(selected)},{headers:{'Cache-Control':'public, max-age=300, s-maxage=3600'}});
 }catch{return NextResponse.json({status:'partial',records:toRecords(seeds)},{headers:{'Cache-Control':'no-store'}})}
}
