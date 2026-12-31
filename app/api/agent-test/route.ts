import {NextResponse} from 'next/server';
import {clipText,protocolOf} from '@/lib/agent-api';
import {chatBody,chatHeaders,readChatAnswer} from '@/lib/agent-chat';
import {resolveChatEndpoint} from '@/lib/agent-endpoint';

export const dynamic='force-dynamic';

export async function POST(request:Request){
 let baseUrl='',apiKey='',model='',provider='custom';
 try{
  const body=await request.json();
  baseUrl=clipText(body?.baseUrl,240);
  apiKey=clipText(body?.apiKey,256);
  model=clipText(body?.model,120);
  provider=clipText(body?.provider,24)||'custom';
 }catch{
  return NextResponse.json({error:'请求格式错误。'},{status:400});
 }
 if(!baseUrl||!apiKey||!model)return NextResponse.json({error:'请填写接口地址、模型名和 API Key。'},{status:400});
 const endpoint=await resolveChatEndpoint(baseUrl,provider,model);
 if(!endpoint)return NextResponse.json({error:'接口地址必须是可公开访问的 HTTPS 地址，或本机 localhost。'},{status:400});
 try{
  const protocol=protocolOf(provider,baseUrl);
  const deepseek=provider==='deepseek'||baseUrl.includes('deepseek.com');
  const response=await fetch(endpoint,{
   method:'POST',
   headers:chatHeaders(protocol,apiKey),
   body:JSON.stringify(chatBody(protocol,model,'只回复：连接成功',16,deepseek)),
   signal:AbortSignal.timeout(15000),
  });
  if(!response.ok)return NextResponse.json({error:'接口有响应，但没有通过验证。请检查密钥、模型和地址。'},{status:502});
  const payload=await response.json();
  if(!readChatAnswer(protocol,payload)&&protocol!=='openai'){
   return NextResponse.json({message:'连接成功。'});
  }
  return NextResponse.json({message:'连接成功。'});
 }catch{
  return NextResponse.json({error:'暂时连不上这个接口。'},{status:502});
 }
}
