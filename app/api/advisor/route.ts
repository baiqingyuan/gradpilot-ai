import {NextResponse} from 'next/server';
import {authorized} from '@/lib/admin';
import {clipText,protocolOf} from '@/lib/agent-api';
import {answerHasUnverifiedRate,chatBody,chatHeaders,readChatAnswer} from '@/lib/agent-chat';
import {resolveChatEndpoint} from '@/lib/agent-endpoint';

export const dynamic='force-dynamic';

async function askModel(endpoint:string,apiKey:string,model:string,question:string,provider:string,baseUrl:string){
 const protocol=protocolOf(provider,baseUrl);
 const deepseek=provider==='deepseek'||baseUrl.includes('deepseek.com');
 const response=await fetch(endpoint,{
  method:'POST',
  headers:chatHeaders(protocol,apiKey),
  body:JSON.stringify(chatBody(protocol,model,question,700,deepseek)),
  signal:AbortSignal.timeout(30000),
 });
 if(!response.ok)throw new Error('provider error');
 const result=await response.json();
 const text=readChatAnswer(protocol,result);
 if(answerHasUnverifiedRate(text)){
  return NextResponse.json({error:'回答含未经核实的数值，已阻止显示，请重新提问并查阅官网。'},{status:502});
 }
 if(!text)return NextResponse.json({error:'没有得到可用回答，请重试。'},{status:502});
 return NextResponse.json({answer:text});
}

export async function POST(request:Request){
 let question='';
 let agentBase='',agentKey='',agentModel='',agentProvider='custom';
 try{
  const body=await request.json();
  question=typeof body.question==='string'?body.question.trim():'';
  agentBase=clipText(body?.agent?.baseUrl,240);
  agentKey=clipText(body?.agent?.apiKey,256);
  agentModel=clipText(body?.agent?.model,120);
  agentProvider=clipText(body?.agent?.provider,24)||'custom';
 }catch{
  return NextResponse.json({error:'请求格式错误。'},{status:400});
 }
 if(!question||question.length>1200)return NextResponse.json({error:'请输入 1 至 1200 个字符。'},{status:400});
 if(agentBase||agentKey||agentModel){
  if(!agentBase||!agentKey||!agentModel)return NextResponse.json({error:'当前接口配置不完整。请到设置里的 API 接入补全。'},{status:400});
  const endpoint=await resolveChatEndpoint(agentBase,agentProvider,agentModel);
  if(!endpoint)return NextResponse.json({error:'接口地址必须是可公开访问的 HTTPS 地址，或本机 localhost。'},{status:400});
  try{
   return await askModel(endpoint,agentKey,agentModel,question,agentProvider,agentBase);
  }catch{
   return NextResponse.json({error:'顾问暂时没有回应，请稍后重试。'},{status:502});
  }
 }
 if(!await authorized())return NextResponse.json({error:'请先在设置的 API 接入里配置智能体接口，或以管理员身份登录。'},{status:401});
 const key=process.env.DEEPSEEK_API_KEY,model=process.env.DEEPSEEK_MODEL||'deepseek-flash';
 if(!key)return NextResponse.json({error:'顾问服务尚未配置。请先在设置的 API 接入里填写接口。'},{status:503});
 try{
  return await askModel('https://api.deepseek.com/chat/completions',key,model,question,'deepseek','https://api.deepseek.com');
 }catch{
  return NextResponse.json({error:'顾问暂时没有回应，请稍后重试。'},{status:502});
 }
}
