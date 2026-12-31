import {anthropicMessagesUrl,chatCompletionsUrl,clipText,geminiGenerateUrl,protocolOf,type AgentProtocol} from './agent-api';

export const advisorSystemPrompt='你是升学规划助理。仅提供一般规划思路，不声称掌握实时招生信息，不给出录取概率或编造数字、来源、截止日期、费用。建议用户核对官网。';

export function chatEndpoint(baseUrl:string,provider:string,model:string){
 const protocol=protocolOf(provider,baseUrl);
 if(protocol==='anthropic')return anthropicMessagesUrl(baseUrl);
 if(protocol==='gemini')return geminiGenerateUrl(baseUrl,model);
 return chatCompletionsUrl(baseUrl);
}

export function chatHeaders(protocol:AgentProtocol,apiKey:string):Record<string,string>{
 if(protocol==='anthropic')return {'x-api-key':apiKey,'anthropic-version':'2023-06-01','Content-Type':'application/json'};
 if(protocol==='gemini')return {'x-goog-api-key':apiKey,'Content-Type':'application/json'};
 return {Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json'};
}

export function chatBody(protocol:AgentProtocol,model:string,question:string,maxTokens:number,deepseek=false){
 if(protocol==='anthropic'){
  return {model,max_tokens:maxTokens,system:advisorSystemPrompt,messages:[{role:'user',content:question}]};
 }
 if(protocol==='gemini'){
  return {systemInstruction:{parts:[{text:advisorSystemPrompt}]},contents:[{role:'user',parts:[{text:question}]}],generationConfig:{maxOutputTokens:maxTokens}};
 }
 return {
  model,
  max_tokens:maxTokens,
  ...(deepseek?{thinking:{type:'disabled'}}:{}),
  messages:[{role:'system',content:advisorSystemPrompt},{role:'user',content:question}],
 };
}

export function readChatAnswer(protocol:AgentProtocol,payload:unknown){
 if(!payload||typeof payload!=='object')return '';
 const row=payload as Record<string,unknown>;
 if(protocol==='anthropic'){
  const content=Array.isArray(row.content)?row.content:[];
  const text=content.map(item=>item&&typeof item==='object'&&typeof (item as {text?:unknown}).text==='string'?(item as {text:string}).text:'').join('').trim();
  return text;
 }
 if(protocol==='gemini'){
  const candidates=Array.isArray(row.candidates)?row.candidates:[];
  const first=candidates[0]&&typeof candidates[0]==='object'?candidates[0] as {content?:{parts?:{text?:unknown}[]}}:null;
  const parts=first?.content?.parts||[];
  return parts.map(part=>typeof part?.text==='string'?part.text:'').join('').trim();
 }
 const choices=Array.isArray(row.choices)?row.choices:[];
 const message=choices[0]&&typeof choices[0]==='object'?(choices[0] as {message?:{content?:unknown}}).message:null;
 return typeof message?.content==='string'?message.content.trim():'';
}

export function answerHasUnverifiedRate(text:string){
 return /(?:\d+(?:\.\d+)?\s*[%％]|百分之[\d一二三四五六七八九十百]+)/.test(text);
}

export function clipAgentField(value:unknown,max:number){
 return clipText(value,max);
}
