import {NextResponse} from 'next/server';
import {allowSourceCheck,checkRadarSource,radarSourceById} from '@/lib/source-check';

export const dynamic='force-dynamic';

export async function POST(request:Request){
 let payload:unknown;
 try{payload=await request.json()}catch{return NextResponse.json({ok:false,error:'请求格式无效。'},{status:400,headers:{'Cache-Control':'no-store'}})}
 if(!payload||typeof payload!=='object'||Array.isArray(payload)){
  return NextResponse.json({ok:false,error:'只接受已登记的来源编号。'},{status:400,headers:{'Cache-Control':'no-store'}});
 }
 const body=payload as Record<string,unknown>;
 if('url' in body||'href' in body||'sourceUrl' in body){
  return NextResponse.json({ok:false,error:'不能提交外部地址。'},{status:400,headers:{'Cache-Control':'no-store'}});
 }
 const sourceId=typeof body.sourceId==='string'?body.sourceId.trim():'';
 if(!sourceId||sourceId.length>80||!radarSourceById(sourceId)){
  return NextResponse.json({ok:false,error:'未登记的来源编号。'},{status:400,headers:{'Cache-Control':'no-store'}});
 }
 const gate=allowSourceCheck(sourceId);
 if(!gate.ok)return NextResponse.json({ok:false,error:gate.note},{status:429,headers:{'Cache-Control':'no-store'}});
 const result=await checkRadarSource(sourceId);
 return NextResponse.json(result,{headers:{'Cache-Control':'no-store'}});
}
