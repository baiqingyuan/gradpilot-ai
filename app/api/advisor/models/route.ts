import {NextResponse} from 'next/server';
import {allowedAgentBaseUrl,clipText} from '@/lib/agent-api';
import {resolveModelsEndpoint} from '@/lib/agent-endpoint';
import {fetchProviderModels,presetModels} from '@/lib/agent-models';

export const dynamic='force-dynamic';

export async function POST(request:Request){
 let provider='',baseUrl='',apiKey='';
 try{
  const body=await request.json();
  provider=clipText(body?.provider,24);
  baseUrl=clipText(body?.baseUrl,240);
  apiKey=clipText(body?.apiKey,256);
 }catch{
  return NextResponse.json({error:'请求格式错误。'},{status:400});
 }
 const fallback=presetModels(provider||'custom');
 if(!allowedAgentBaseUrl(baseUrl)){
  return NextResponse.json({error:'接口地址必须是 HTTPS，或本机 http://localhost / http://127.0.0.1。',models:fallback},{status:400});
 }
 const resolved=await resolveModelsEndpoint(baseUrl);
 if(!resolved){
  return NextResponse.json({error:'接口地址必须是可公开访问的 HTTPS 地址，或本机 localhost。',models:fallback},{status:400});
 }
 const result=await fetchProviderModels({provider,baseUrl:resolved,apiKey});
 if(!result.ok){
  return NextResponse.json({error:result.error,models:result.models,count:result.models.length},{status:result.status});
 }
 return NextResponse.json({models:result.models,count:result.count});
}
