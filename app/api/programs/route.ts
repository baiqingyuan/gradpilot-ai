import { NextResponse } from 'next/server';
import { config } from '@/lib/admin';
export const dynamic='force-dynamic';
export async function GET(){
 const c=config();
 if(!c)return NextResponse.json({status:'unconfigured',programs:[]},{headers:{'Cache-Control':'no-store'}});
 try{
  const result=await fetch(`${c.url}/rest/v1/programs?select=id,school,name,region,direction,degree,requirements,cost,is_demo,deadline,deadline_url,cost_url,verified_at,intake&published=eq.true&order=school`,{headers:{apikey:c.key,Authorization:`Bearer ${c.key}`},cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!result.ok) throw new Error('database request failed');
  const programs=await result.json(); if(!Array.isArray(programs)) throw new Error('invalid response');
  return NextResponse.json({status:'connected',programs},{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({status:'error',programs:[]},{status:503,headers:{'Cache-Control':'no-store'}})}
}
