/** Choose the freshest valid snapshot for each explicitly configured official source. */
export type SnapshotEntry={name:string;profile_url:string;direction:string;role:string;source_group?:string};
export type SourceSnapshot={source_key:string;source_url:string;entries:SnapshotEntry[];retrieved_at:string};
function validSnapshot(value:unknown,expected:Record<string,string>,now:number):value is SourceSnapshot{
 if(!value||typeof value!=='object')return false;
 const s=value as Record<string,unknown>;
 if(typeof s.source_key!=='string'||typeof s.source_url!=='string'||expected[s.source_key]!==s.source_url||typeof s.retrieved_at!=='string'||!Array.isArray(s.entries)||!s.entries.length||s.entries.length>5000)return false;
 const timestamp=Date.parse(s.retrieved_at);
 if(!Number.isFinite(timestamp)||timestamp>now+5*60*1000)return false;
 return s.entries.every((entry:unknown)=>{
  if(!entry||typeof entry!=='object')return false;
  const e=entry as Record<string,unknown>;
  if(typeof e.name!=='string'||!e.name.trim()||typeof e.profile_url!=='string'||typeof e.direction!=='string'||typeof e.role!=='string')return false;
  if(e.source_group!==undefined&&(typeof e.source_group!=='string'||e.source_group.length>50))return false;
  if(typeof s.source_key==='string'&&s.source_key.startsWith('hit-')&&s.source_key.endsWith('-faculty')&&s.source_key!=='hit-editor-faculty'&&(typeof e.source_group!=='string'||!e.source_group.trim()))return false;
  try{const u=new URL(e.profile_url);return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}
 });
}
export function inspectSnapshotSelection(seed:SourceSnapshot[],incoming:unknown[],expected:Record<string,string>,now=Date.now()):{snapshots:SourceSnapshot[];rejectedKeys:string[]}{
 const chosen=new Map<string,SourceSnapshot>();
 const baseline=new Map(seed.filter(item=>validSnapshot(item,expected,now)).map(item=>[item.source_key,item.entries.length]));
 const eligible=(item:SourceSnapshot)=>{
  const size=baseline.get(item.source_key);
  return size===undefined||(item.entries.length>=Math.ceil(size/2)&&item.entries.length<=Math.max(size*2,size+10));
 };
 for(const item of [...seed,...incoming]){
  if(!validSnapshot(item,expected,now)||!eligible(item))continue;
  const old=chosen.get(item.source_key);
  if(!old||Date.parse(item.retrieved_at)>Date.parse(old.retrieved_at))chosen.set(item.source_key,item);
 }
 const rejected=new Set<string>();
 for(const value of incoming){
  if(!value||typeof value!=='object')continue;
  const candidate=value as Record<string,unknown>, key=candidate.source_key;
  if(typeof key!=='string'||!Object.prototype.hasOwnProperty.call(expected,key))continue;
  if(validSnapshot(value,expected,now)&&eligible(value))continue;
  const selected=chosen.get(key), at=typeof candidate.retrieved_at==='string'?Date.parse(candidate.retrieved_at):NaN;
  // An older rejected record cannot supersede the selected version; unknown or future dates need review.
  if(!selected||!Number.isFinite(at)||at>Date.parse(selected.retrieved_at))rejected.add(key);
 }
 return {snapshots:[...chosen.values()],rejectedKeys:[...rejected]};
}
export function chooseNewestSnapshots(seed:SourceSnapshot[],incoming:unknown[],expected:Record<string,string>,now=Date.now()):SourceSnapshot[]{
 return inspectSnapshotSelection(seed,incoming,expected,now).snapshots;
}
