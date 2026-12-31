import { NextResponse } from 'next/server';
import { config } from '@/lib/admin';
import {focusProgram} from '@/lib/focus';
import {mergePublishedProgrammes} from '@/lib/program-merge';
import bnuCatalogue from '@/data/bnu-masters-2027.json';
import njuCatalogue from '@/data/nju-masters-2027.json';
import hitCatalogue from '@/data/hit-masters-2027-exam.json';
import sjtuCatalogue from '@/data/sjtu-masters-2027-recommend.json';
import verifiedPrograms from '@/data/verified-programs.json';
export const dynamic='force-dynamic';
const cataloguePrograms=[
 ...verifiedPrograms,
 ...bnuCatalogue.entries.map(entry=>({
  id:entry.id,school:bnuCatalogue.school,name:`${entry.department} · ${entry.name}（${entry.code}）`,
  region:'国内',direction:'',directions:entry.directions,degree:'硕士',
  requirements:['2027年硕士目录；推免、统考及专项适用范围请核对官网。',entry.department_note?`院系备注：${entry.department_note}`:'',entry.note?`专业备注：${entry.note}`:''].filter(Boolean).join(' '),
  cost:'待核实',is_demo:false,deadline:null,deadline_url:entry.source_url,cost_url:null,
  verified_at:bnuCatalogue.retrieved_at,intake:'2027 年硕士招生目录',source_kind:'catalogue_snapshot',
 })),
 ...njuCatalogue.entries.map(entry=>({
  id:entry.id,school:njuCatalogue.school,name:`${entry.department} · ${entry.name}（${entry.code}）`,
  region:'国内',direction:'',degree:'硕士',requirements:'招生方式、报考资格及材料要求请核对该年度招生章程与目录。',
  cost:'待核实',is_demo:false,deadline:null,deadline_url:njuCatalogue.source_url,cost_url:null,
  verified_at:njuCatalogue.retrieved_at,intake:'2027 年硕士招生目录',source_kind:'catalogue_snapshot',
 })),
 ...sjtuCatalogue.entries.map(entry=>({
  id:entry.id,school:sjtuCatalogue.school,name:`${entry.department} · ${entry.name}（${entry.code}，推免）`,
  region:'国内',direction:'',directions:entry.directions,degree:'硕士',requirements:'该条目来自校本部推免专业目录；接收条件、招生计划和具体要求请核对官网。',
  cost:'待核实',is_demo:false,deadline:null,deadline_url:sjtuCatalogue.source_url,cost_url:null,
  verified_at:sjtuCatalogue.retrieved_at,intake:'2027 年校本部硕士推免目录',source_kind:'catalogue_snapshot',
 })),
 ...hitCatalogue.entries.map(entry=>({
  id:entry.id,school:hitCatalogue.school,name:`${entry.department} · ${entry.name}（${entry.code}，统考）`,
  region:'国内',direction:'',directions:entry.directions,degree:'硕士',requirements:'该条目来自统考招生目录；推免接收资格及具体要求请另查当年官网。',
  cost:'待核实',is_demo:false,deadline:null,deadline_url:hitCatalogue.source_url,cost_url:null,
  verified_at:hitCatalogue.retrieved_at,intake:'2027 年统考硕士招生目录',source_kind:'catalogue_snapshot',
 })),
];
const focusedCatalogue=cataloguePrograms.map(p=>focusProgram(p)).filter(p=>p!==null);
export async function GET(){
 const c=config();
 if(!c)return NextResponse.json({status:'snapshot',database:'unconfigured',programs:focusedCatalogue},{headers:{'Cache-Control':'no-store'}});
 try{
  const result=await fetch(`${c.url}/rest/v1/programs?select=id,school,name,region,direction,degree,requirements,cost,is_demo,deadline,deadline_url,cost_url,verified_at,intake&published=eq.true&is_demo=eq.false&order=school`,{headers:{apikey:c.key},cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!result.ok)throw new Error('database request failed');
  const programs=await result.json();if(!Array.isArray(programs))throw new Error('invalid response');
  const merged=mergePublishedProgrammes(programs.filter(p=>p&&p.is_demo!==true).map(p=>focusProgram(p)).filter(p=>p!==null),focusedCatalogue);
  return NextResponse.json({status:'connected',database:'connected',...merged},{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({status:'partial',database:'unreachable',programs:focusedCatalogue},{headers:{'Cache-Control':'no-store'}})}
}
