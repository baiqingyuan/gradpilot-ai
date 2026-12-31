import {lookup} from 'node:dns/promises';
import {allowedAgentBaseUrl,isLocalAgentHost} from '@/lib/agent-api';
import {chatEndpoint} from '@/lib/agent-chat';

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

export async function resolveAgentBase(baseUrl:string){
 const root=allowedAgentBaseUrl(baseUrl);
 if(!root)return '';
 const host=new URL(root).hostname.toLowerCase();
 if(isLocalAgentHost(host))return root;
 try{
  const records=await lookup(host,{all:true});
  if(!records.length||records.some(row=>privateIp(row.address)))return '';
 }catch{
  return '';
 }
 return root;
}

export async function resolveChatEndpoint(baseUrl:string,provider='custom',model=''){
 const root=await resolveAgentBase(baseUrl);
 if(!root)return '';
 return chatEndpoint(root,provider,model);
}

export async function resolveModelsEndpoint(baseUrl:string){
 return resolveAgentBase(baseUrl);
}
