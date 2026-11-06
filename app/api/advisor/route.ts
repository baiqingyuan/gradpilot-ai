import {NextResponse} from 'next/server';
import {authorized} from '@/lib/admin';
export const dynamic='force-dynamic';
export async function POST(request:Request){
 if(!await authorized()) return NextResponse.json({error:'请先以管理员身份登录。'},{status:401});
 const key=process.env.DEEPSEEK_API_KEY, model=process.env.DEEPSEEK_MODEL || 'deepseek-flash';
 if(!key)return NextResponse.json({error:'DeepSeek 服务尚未配置。'},{status:503});
 let question=''; try {const body=await request.json();question=typeof body.question==='string'?body.question.trim():''} catch {return NextResponse.json({error:'请求格式错误。'},{status:400})}
 if(!question||question.length>1200)return NextResponse.json({error:'请输入 1 至 1200 个字符。'},{status:400});
 try{
  const response=await fetch('https://api.deepseek.com/chat/completions',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({model,max_tokens:700,thinking:{type:'disabled'},messages:[{role:'system',content:'你是升学规划助理。仅提供一般规划思路，不声称掌握实时招生信息，不给出录取概率或编造数字、来源、截止日期、费用。建议用户核对官网。'},{role:'user',content:question}]}),signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw new Error('provider error');
  const result=await response.json(); const content=result.choices?.[0]?.message?.content; const text=typeof content==='string'?content.trim():'';
  if(/(?:\d+(?:\.\d+)?\s*[%％]|百分之[\d一二三四五六七八九十百]+)/.test(text)) return NextResponse.json({error:'回答含未经核实的数值，已阻止显示，请重新提问并查阅官网。'},{status:502});
  if(!text)return NextResponse.json({error:'AI 未返回可用内容，请重试。'},{status:502});
  return NextResponse.json({answer:text});
 }catch{return NextResponse.json({error:'AI 服务暂不可用，请稍后重试。'},{status:502})}
}
