import {NextResponse} from 'next/server';
import {clipText} from '@/lib/agent-api';
import {resolveChatEndpoint} from '@/lib/agent-endpoint';

export const dynamic='force-dynamic';

export async function POST(request:Request){
 let baseUrl='',apiKey='',model='';
 try{
  const body=await request.json();
  baseUrl=clipText(body?.baseUrl,200);
  apiKey=clipText(body?.apiKey,200);
  model=clipText(body?.model,80);
 }catch{
  return NextResponse.json({error:'请求格式错误。'},{status:400});
 }
 if(!baseUrl||!apiKey||!model)return NextResponse.json({error:'请填写接口地址、模型名和 API Key。'},{status:400});
 const endpoint=await resolveChatEndpoint(baseUrl);
 if(!endpoint)return NextResponse.json({error:'接口地址必须是可公开访问的 HTTPS 地址。'},{status:400});
 try{
  const response=await fetch(endpoint,{
   method:'POST',
   headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json'},
   body:JSON.stringify({model,max_tokens:16,messages:[{role:'user',content:'只回复：连接成功'}]}),
   signal:AbortSignal.timeout(15000),
  });
  if(!response.ok)return NextResponse.json({error:'接口有响应，但没有通过验证。请检查密钥、模型和地址。'},{status:502});
  return NextResponse.json({message:'连接成功。'});
 }catch{
  return NextResponse.json({error:'暂时连不上这个接口。'},{status:502});
 }
}
