import type {FacultyCoverage} from './faculty-coverage';
import {mentors} from './people';
export type RawSupervisor={name:string;school:string;department:string;major:string;direction:string;listed_role:string;source_group?:string;profile_url:string;source_url:string;retrieved_at:string;reviewed?:true;kind?:'supervisor'|'faculty'};
export type Person={id:string;name:string;school:string;department:string;major:string;fields:string[];sourceGroups?:string[];listedRoles?:string[];listings:{direction:string;role:string}[];source:string;listUrl?:string;checked:string;automatic:boolean;kind:'supervisor'|'faculty'|'manual'};
function isHttps(value:string){try{return new URL(value).protocol==='https:'}catch{return false}}
export function groupSupervisors(records:RawSupervisor[]):Person[]{
 const byUrl=new Map<string,Person>();
 for(const r of records){
  const hasDirectoryRole=r.kind==='supervisor'&&typeof r.source_group==='string'&&r.source_group.trim().length>0;
  if(!r.name||!r.school||(r.kind!=='faculty'&&(!r.listed_role||(!r.direction&&!hasDirectoryRole)))||!isHttps(r.profile_url)||!isHttps(r.source_url))continue;
  const key=r.school+'|'+r.department+'|'+r.name+'|'+r.profile_url;
  let p=byUrl.get(key);
  if(!p){p={id:key,name:r.name,school:r.school,department:r.department,major:r.major,fields:[],sourceGroups:[],listedRoles:[],listings:[],source:r.profile_url,listUrl:r.source_url,checked:r.retrieved_at,automatic:r.reviewed!==true,kind:r.kind==='faculty'?'faculty':'supervisor'};byUrl.set(key,p)}
  if(typeof r.source_group==='string'&&r.source_group.trim()&&r.source_group.length<=50&&!p.sourceGroups?.includes(r.source_group))p.sourceGroups?.push(r.source_group);
  if(r.kind==='faculty'&&typeof r.listed_role==='string'&&r.listed_role.trim()&&r.listed_role.length<=300&&!p.listedRoles?.includes(r.listed_role))p.listedRoles?.push(r.listed_role);
  if(r.direction&&!p.fields.includes(r.direction))p.fields.push(r.direction);
  if(r.kind!=='faculty'&&!p.listings.some(l=>l.direction===r.direction&&l.role===r.listed_role))p.listings.push({direction:r.direction,role:r.listed_role});
 }
 return [...byUrl.values()];
}
export function mergeSupervisors(automatic:Person[]):Person[]{
 const added=new Set(automatic.map(m=>m.school+'|'+m.name));
 return [...automatic,...mentors.filter(m=>!added.has(m.school+'|'+m.name)).map(m=>({...m,major:'',listings:[],listedRoles:m.role?[m.role]:[],automatic:false,kind:'manual' as const}))];
}
// Shares one request between the school detail and mentor page within a browser session.
type SupervisorLoad={status:string;database:string;people:Person[];warningSchools:string[];coverage:FacultyCoverage[]};
let pending:Promise<SupervisorLoad>|null=null;
let cached:SupervisorLoad|null=null;
let expiresAt=0;
const databaseOf=(value:unknown)=>value==='connected'||value==='unconfigured'||value==='unreachable'?value:'';
export function loadSupervisors():Promise<SupervisorLoad>{
 if(cached&&Date.now()<expiresAt)return Promise.resolve(cached);
 if(!pending)pending=fetch('/api/supervisors').then(async r=>{if(!r.ok)throw Error();const data=await r.json();if(!Array.isArray(data.records))throw Error();const warningSchools=Array.isArray(data.warningSchools)?data.warningSchools.filter((x:unknown):x is string=>typeof x==='string'&&x.length<=100).slice(0,30):[];const result={status:data.status,database:databaseOf(data.database),people:groupSupervisors(data.records),warningSchools,coverage:Array.isArray(data.coverage)?data.coverage as FacultyCoverage[]:[]};cached=result;expiresAt=Date.now()+300000;return result}).finally(()=>{pending=null});
 return pending;
}

type CoverageResult={status:'connected'|'partial';database:string;coverage:FacultyCoverage[]};
let pendingCoverage:Promise<CoverageResult>|null=null;

/** The institution list loads directory totals without downloading individual records. */
export function loadSupervisorCoverage():Promise<CoverageResult>{
 if(cached&&Date.now()<expiresAt&&(cached.status==='connected'||cached.status==='partial')){
  return Promise.resolve({status:cached.status as 'connected'|'partial',database:cached.database,coverage:cached.coverage});
 }
 if(!pendingCoverage){
  pendingCoverage=fetch('/api/supervisors?view=coverage').then(async response=>{
   if(!response.ok)throw Error('could not read faculty directory coverage');
   const data=await response.json();
   const status=data.status;
   if((status!=='connected'&&status!=='partial')||!Array.isArray(data.coverage)){
    throw Error('invalid faculty directory coverage');
   }
   return {status,database:databaseOf(data.database),coverage:data.coverage};
  }).finally(()=>{pendingCoverage=null});
 }
 return pendingCoverage;
}
