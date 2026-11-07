import { NextResponse } from 'next/server';
import { config } from '@/lib/admin';
import njuCatalogue from '@/data/nju-masters-2027.json';
export const dynamic='force-dynamic';
const cataloguePrograms=njuCatalogue.entries.map(entry=>({
 id:entry.id,school:njuCatalogue.school,name:`${entry.department} · ${entry.name}（${entry.code}）`,
 region:'国内',direction:'',degree:'硕士',requirements:'招生方式、报考资格及材料要求请核对该年度招生章程与目录。',
 cost:'待核实',is_demo:false,deadline:null,deadline_url:njuCatalogue.source_url,cost_url:null,
 verified_at:njuCatalogue.retrieved_at,intake:'2027 年硕士招生目录',source_kind:'catalogue_snapshot',
}));
export async function GET(){
 const c=config();
 if(!c)return NextResponse.json({status:'partial',programs:cataloguePrograms},{headers:{'Cache-Control':'no-store'}});
 try{
  const result=await fetch(`${c.url}/rest/v1/programs?select=id,school,name,region,direction,degree,requirements,cost,is_demo,deadline,deadline_url,cost_url,verified_at,intake&published=eq.true&order=school`,{headers:{apikey:c.key},cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!result.ok)throw new Error('database request failed');
  const programs=await result.json();if(!Array.isArray(programs))throw new Error('invalid response');
  return NextResponse.json({status:'connected',programs:[...programs,...cataloguePrograms]},{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({status:'partial',programs:cataloguePrograms},{headers:{'Cache-Control':'no-store'}})}
}
