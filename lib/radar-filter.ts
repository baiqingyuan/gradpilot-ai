import type {RadarSource} from './radar';
import {matchesRadarQuery} from './radar-school';

export const radarFilterLabels=['全部','推免','统考','海外'] as const;
export type RadarFilterLabel=typeof radarFilterLabels[number];

const legacyRadar:Record<string,string>={
 四川大学推免资格:'推免',
 国内院校接收:'国内院校接收',
 海外申请:'海外',
};

export function radarFilterOf(value:string|undefined){
 const raw=(value||'').trim();
 if(!raw||raw==='全部')return '全部';
 if((radarFilterLabels as readonly string[]).includes(raw))return raw;
 return legacyRadar[raw]||'全部';
}

function radarText(source:Pick<RadarSource,'title'|'description'|'institution'|'category'>){
 return `${source.category} ${source.institution} ${source.title} ${source.description}`;
}

export function matchesRadarFilter(source:Pick<RadarSource,'title'|'description'|'institution'|'category'>,filter:string){
 const current=radarFilterOf(filter);
 if(current==='全部'&&filter!=='国内院校接收')return true;
 if(filter==='国内院校接收')return source.category==='国内院校接收';
 if(current==='海外')return source.category==='海外申请';
 const text=radarText(source);
 if(current==='推免')return source.category==='四川大学推免资格'||/推免|推荐免试|免试攻读/.test(text);
 if(current==='统考')return /统考|考试招生|专业目录/.test(text)&&!/推免|推荐免试/.test(source.title);
 return source.category===filter;
}

export function radarFilterCounts(sources:Pick<RadarSource,'title'|'description'|'institution'|'category'|'kind'>[],query=''){
 const counts:Record<RadarFilterLabel,number>={'全部':0,'推免':0,'统考':0,'海外':0};
 for(const source of sources){
  if(!matchesRadarQuery(source,query))continue;
  counts['全部']+=1;
  if(matchesRadarFilter(source,'推免'))counts['推免']+=1;
  if(matchesRadarFilter(source,'统考'))counts['统考']+=1;
  if(matchesRadarFilter(source,'海外'))counts['海外']+=1;
 }
 return counts;
}
