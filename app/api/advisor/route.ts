import {NextResponse} from 'next/server';
import {authorized} from '@/lib/admin';
import {clipText} from '@/lib/agent-api';
import {resolveChatEndpoint} from '@/lib/agent-endpoint';

export const dynamic='force-dynamic';

const systemPrompt='你是升学规划助理。仅提供一般规划思路，不声称掌握实时招生信息，不给出录取概率或编造数字、来源、截止日期、费用。建议用户核对官网。';

async function askModel(endpoint:string,apiKey:string,model:string,question:string,deepseek=false){
 const response=await fetch(endpoint,{
  method:'POST',
  headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json'},
  body:JSON.stringify({
   model,
   max_tokens:700,
   ...(deepseek?{thinking:{type:'disabled'}}:{}),
   messages:[{role:'system',content:systemPrompt},{role:'user',content:question}],
  }),
  signal:AbortSignal.timeout(30000),
 });
 if(!response.ok)throw new Error('provider error');
 const result=await response.json();
 const content=result.choices?.[0]?.message?.content;
 const text=typeof content==='string'?content.trim():'';
 if(/(?:\d+(?:\.\d+)?\s*[%％]|百分之[\d一二三四五六七八九十百]+)/.test(text)){
  return NextResponse.json({error:'回答含未经核实的数值，已阻止显示，请重新提问并查阅官网。'},{status:502});
 }
 if(!text)return NextResponse.json({error:'没有得到可用回答，请重试。'},{status:502});
 return NextResponse.json({answer:text});
}

export async function POST(request:Request){
 let question='';
 let agentBase='',agentKey='',agentModel='';
 try{
  const body=await request.json();
  question=typeof body.question==='string'?body.question.trim():'';
  agentBase=clipText(body?.agent?.baseUrl,200);
  agentKey=clipText(body?.agent?.apiKey,200);
  agentModel=clipText(body?.agent?.model,80);
 }catch{
  return NextResponse.json({error:'请求格式错误。'},{status:400});
 }
 if(!question||question.length>1200)return NextResponse.json({error:'请输入 1 至 1200 个字符。'},{status:400});
 if(agentBase||agentKey||agentModel){
  if(!agentBase||!agentKey||!agentModel)return NextResponse.json({error:'当前接口配置不完整。请到 API 接入页补全。'},{status:400});
  const endpoint=await resolveChatEndpoint(agentBase);
  if(!endpoint)return NextResponse.json({error:'接口地址必须是可公开访问的 HTTPS 地址。'},{status:400});
  try{
   return await askModel(endpoint,agentKey,agentModel,question,agentBase.includes('deepseek.com'));
  }catch{
   return NextResponse.json({error:'顾问暂时没有回应，请稍后重试。'},{status:502});
  }
 }
 if(!await authorized())return NextResponse.json({error:'请先在 API 接入里配置智能体接口，或以管理员身份登录。'},{status:401});
 const key=process.env.DEEPSEEK_API_KEY,model=process.env.DEEPSEEK_MODEL||'deepseek-flash';
 if(!key)return NextResponse.json({error:'顾问服务尚未配置。请先在 API 接入里填写接口。'},{status:503});
 try{
  return await askModel('https://api.deepseek.com/chat/completions',key,model,question,true);
 }catch{
  return NextResponse.json({error:'顾问暂时没有回应，请稍后重试。'},{status:502});
 }
}
