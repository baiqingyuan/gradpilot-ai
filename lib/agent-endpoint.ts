import {lookup} from 'node:dns/promises';
import {chatCompletionsUrl,publicHttpsBaseUrl} from '@/lib/agent-api';

function privateIp(address:string){
 const ip=address.toLowerCase();
 if(ip==='::1'||ip==='0.0.0.0')return true;
 if(ip.startsWith('127.')||ip.startsWith('10.')||ip.startsWith('192.168.')||ip.startsWith('169.254.')||ip.startsWith('fc')||ip.startsWith('fd')||ip.startsWith('fe80'))return true;
 const mapped=ip.startsWith('::ffff:')?ip.slice(7):'';
 if(mapped)return privateIp(mapped);
 const parts=ip.split('.').map(Number);
 if(parts.length===4&&parts[0]===172&&parts[1]>=16&&parts[1]<=31)return true;
 return false;
}

export async function resolveChatEndpoint(baseUrl:string){
 const endpoint=chatCompletionsUrl(baseUrl);
 const root=publicHttpsBaseUrl(baseUrl);
 if(!endpoint||!root)return '';
 const host=new URL(root).hostname;
 try{
  const records=await lookup(host,{all:true});
  if(!records.length||records.some(row=>privateIp(row.address)))return '';
 }catch{
  return '';
 }
 return endpoint;
}
