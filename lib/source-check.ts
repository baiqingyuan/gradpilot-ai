import {radarSources} from './radar';

export type SourceCheckStatus='reachable'|'blocked'|'error';
export type SourceCheckResult={
 ok:boolean;
 sourceId:string;
 status:SourceCheckStatus;
 httpStatus:number|null;
 checkedAt:string;
 pageTitle:string|null;
 note:string;
};

export const SOURCE_CHECK_TIMEOUT_MS=8000;
export const SOURCE_CHECK_UA='GradPilotMonitor/1.0 (+https://github.com/baiqingyuan/gradpilot-ai)';
const BLOCKED_HTTP=new Set([401,403,407,412,429]);
const TITLE_RE=/<title[^>]*>\s*([\s\S]*?)\s*<\/title>/i;

export function radarSourceById(sourceId:string){
 return radarSources.find(source=>source.id===sourceId)||null;
}

export function sourceCheckNote(status:SourceCheckStatus,httpStatus:number|null){
 if(status==='reachable')return '刚刚核验 · 官网可访问';
 if(status==='blocked'){
  if(httpStatus===403||httpStatus===412)return '官网限制自动访问（HTTP 403/412），请点访问官网人工查看';
  if(httpStatus)return `官网限制自动访问（HTTP ${httpStatus}），请点访问官网人工查看`;
  return '官网限制自动访问，请点访问官网人工查看';
 }
 if(httpStatus)return `这次没能完成自动核验（HTTP ${httpStatus}），请点访问官网人工查看`;
 return '这次没能完成自动核验，请稍后重试或点访问官网人工查看';
}

export function classifySourceCheck(httpStatus:number|null,timedOut=false):SourceCheckStatus{
 if(timedOut)return 'error';
 if(httpStatus&&BLOCKED_HTTP.has(httpStatus))return 'blocked';
 if(httpStatus&&httpStatus>=200&&httpStatus<400)return 'reachable';
 return 'error';
}

export function extractPageTitle(html:string){
 const match=html.match(TITLE_RE);
 if(!match)return null;
 const title=match[1].replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
 return title?title.slice(0,180):null;
}

type CheckCache={lastBySource:Map<string,number>;hits:number[]};
const memory:CheckCache={lastBySource:new Map(),hits:[]};

export function resetSourceCheckLimits(){
 memory.lastBySource.clear();
 memory.hits.length=0;
}

export function allowSourceCheck(sourceId:string,now=Date.now()){
 memory.hits=memory.hits.filter(at=>now-at<60_000);
 if(memory.hits.length>=30)return {ok:false as const,note:'核验请求过于频繁，请稍后再试。'};
 const previous=memory.lastBySource.get(sourceId);
 if(previous!==undefined&&now-previous<10_000)return {ok:false as const,note:'同一来源刚刚核验过，请稍后再试。'};
 memory.hits.push(now);
 memory.lastBySource.set(sourceId,now);
 return {ok:true as const,note:''};
}

export async function checkRadarSource(sourceId:string,fetcher:typeof fetch=fetch,now=()=>new Date()):Promise<SourceCheckResult>{
 const source=radarSourceById(sourceId);
 const checkedAt=now().toISOString();
 if(!source){
  return {ok:false,sourceId,status:'error',httpStatus:null,checkedAt,pageTitle:null,note:'未登记的来源，未发起请求。'};
 }
 try{
  const response=await fetcher(source.url,{
   method:'GET',
   redirect:'manual',
   cache:'no-store',
   headers:{'User-Agent':SOURCE_CHECK_UA,Accept:'text/html,application/pdf;q=0.9,*/*;q=0.8'},
   signal:AbortSignal.timeout(SOURCE_CHECK_TIMEOUT_MS),
  });
  const httpStatus=response.status;
  const status=classifySourceCheck(httpStatus);
  let pageTitle:string|null=null;
  if(status==='reachable'){
   const contentType=response.headers.get('content-type')||'';
   if(contentType.includes('html')||contentType.includes('text')||!contentType){
    const body=await response.text();
    pageTitle=extractPageTitle(body.slice(0,80_000));
   }
  }
  return {ok:status==='reachable',sourceId,status,httpStatus,checkedAt,pageTitle,note:sourceCheckNote(status,httpStatus)};
 }catch(error){
  const timedOut=error instanceof Error && (error.name==='TimeoutError'||error.name==='AbortError');
  const status=classifySourceCheck(null,true);
  return {ok:false,sourceId,status,httpStatus:null,checkedAt,pageTitle:null,note:timedOut?'这次核验超时，请稍后重试或点访问官网人工查看。':sourceCheckNote(status,null)};
 }
}
