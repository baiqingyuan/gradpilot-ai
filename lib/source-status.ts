import {formatDateTime} from './format-date';
export type SourceRow={source_key:string;last_checked:string|null;last_status:'baseline'|'unchanged'|'changed'|'blocked'|'error'|null;last_changed:string|null};
export type SourceStatusData={status:'loading'|'ready'|'unavailable';sources:SourceRow[]};
const bnuCodes='001 002 003 004 005 006 009 010 011 012 015 019 022 023 026 029 030 034 035 036 037 038 039 040 042 043 045 046 047 048 050 051 052'.split(' ');
const recommendKeys=['sdu-recommend-2027','ustb-recommend-2027','gzhu-recommend-2027','ncepu-recommend-2027','swu-recommend-2027'];
const sydneyDates='sydney-application-dates';
const sydneyFees='sydney-fee-guide';
const sydneyResearch=['sydney-rtp',sydneyFees];
const sydneyKeys:Record<string,string[]>={
 'sydney-mcs-overview':[sydneyDates,sydneyFees,'sydney-mcs-rules'],
 'sydney-mcs-advanced-2027':[sydneyDates,sydneyFees,'sydney-mcs-rules'],
 'sydney-cyber-2027':[sydneyDates,sydneyFees,'sydney-cyber-rules'],
 'sydney-mds-2027':[sydneyDates,sydneyFees,'sydney-mds-rules'],
 'sydney-digital-health-2027':[sydneyDates,'sydney-health-data-rules'],
 'sydney-mphil-eng-2027':sydneyResearch,
 'sydney-phd-eng-2027':sydneyResearch,
};
const keys=['bnu-2027-index',...bnuCodes.map(code=>'bnu-2027-dept-'+code),...recommendKeys,'nju-masters-catalog','nju-masters-2027-pdf','hit-masters-2027-page','hit-masters-2027-pdf','nus-mcomp-fees','nus-mcomp-application','cmu-mscs-admissions','stanford-cs-deadlines','sydney-mcs',...Object.values(sydneyKeys).flat()];
const validStatus=new Set(['baseline','unchanged','changed','blocked','error']);
const cleanDate=(x:unknown)=>typeof x==='string'&&Number.isFinite(Date.parse(x))?x:null;
export function sanitizeSourceRows(rows:unknown[]):SourceRow[]{
 const seen=new Set<string>();const result:SourceRow[]=[];
 for(const value of rows){
  if(!value||typeof value!=='object')continue;const row=value as Record<string,unknown>;
  if(typeof row.source_key!=='string'||!keys.includes(row.source_key)||seen.has(row.source_key))continue;
  seen.add(row.source_key);result.push({source_key:row.source_key,last_checked:cleanDate(row.last_checked),last_status:typeof row.last_status==='string'&&validStatus.has(row.last_status)?row.last_status as SourceRow['last_status']:null,last_changed:cleanDate(row.last_changed)});
 }
 return result;
}
export function monitoredKeys(id:string):string[]{
 const recommendation=id.match(/^(sdu|ustb|gzhu|ncepu|swu)-cs-recommend-2027-[0-9A-Za-z]+$/);
 if(recommendation)return [recommendation[1]+'-recommend-2027'];
 const bnu=id.match(/^bnu-masters-2027-(\d{3})-/);
 if(bnu&&bnuCodes.includes(bnu[1]))return ['bnu-2027-index','bnu-2027-dept-'+bnu[1]];
 if(id.startsWith('bnu-ai-masters-2027-'))return ['bnu-2027-index','bnu-2027-dept-040'];
 if(id.startsWith('nju-2027-'))return ['nju-masters-catalog','nju-masters-2027-pdf'];
 if(id.startsWith('hit-2027-exam-'))return ['hit-masters-2027-page','hit-masters-2027-pdf'];
 const map:Record<string,string[]>={'nus-mcomp-general-aug2027':['nus-mcomp-fees','nus-mcomp-application'],'cmu-mscs-fall2027':['cmu-mscs-admissions'],'stanford-mscs-autumn2027':['stanford-cs-deadlines'],...sydneyKeys};
 return map[id]||[];
}
export function describeSourceStatus(id:string,verifiedAt:string|undefined,data:SourceStatusData,now=Date.now()):string{
 const wanted=monitoredKeys(id);if(!wanted.length)return '此来源暂无可展示的自动检测状态，请查阅官网。';
 if(data.status==='loading')return '正在读取来源检测状态…';
 if(data.status!=='ready')return '来源检测状态暂不可用，请查阅官网。';
 const rows=wanted.map(key=>data.sources.find(r=>r.source_key===key));
 const available=rows.filter((r):r is SourceRow=>Boolean(r));
 const verified=verifiedAt?Date.parse(verifiedAt):NaN;
 const changedAfterVerification=(changed:string)=>{
  const at=Date.parse(changed);if(!Number.isFinite(at))return false;
  if(!Number.isFinite(verified))return true;
  // Date-only manual verification has no time; conservatively include its whole Beijing day.
  if(verifiedAt&&/^\d{4}-\d{2}-\d{2}$/.test(verifiedAt))return new Date(at+8*60*60*1000).toISOString().slice(0,10)>=verifiedAt;
  return at>=verified;
 };
 if(available.some(r=>r.last_changed&&changedAfterVerification(r.last_changed))){
  const incomplete=rows.some(r=>!r||!r.last_checked||!r.last_status||r.last_status==='error'||r.last_status==='blocked');
  return '官网页面在核验当天或之后检测到变化；具体内容请重新核对。'+(incomplete?'部分来源最近检测未成功。':'');
 }
 if(rows.some(r=>!r||!r.last_checked||!r.last_status))return '部分来源尚无检测记录，请查阅官网。';
 const checked=rows as SourceRow[];
 if(checked.some(r=>r.last_status==='error'||r.last_status==='blocked'))return '部分来源最近检测未成功，请查阅官网。';
 if(!Number.isFinite(verified))return '未记录资料核验时间，请查阅官网。';
 if(checked.some(r=>r.last_status==='baseline'))return '部分来源刚建立检测基线，之前的变化尚不可知。';
 const oldest=Math.min(...checked.map(r=>Date.parse(r.last_checked!)));
 const maxHours=(key:string)=>key.startsWith('bnu-2027-dept-')||recommendKeys.includes(key)?8*24:key.startsWith('sydney-')?5*24:48;
 if(checked.some(r=>now-Date.parse(r.last_checked!)>maxHours(r.source_key)*60*60*1000))return checked.some(r=>maxHours(r.source_key)!==48)?'部分来源超过计划检查周期，请查阅官网。':'部分来源超过 48 小时未检测，请查阅官网。';
 return `最近一次完整检测：${formatDateTime(new Date(oldest).toISOString())}；未发现新变化，仍请核对官网。`;
}
