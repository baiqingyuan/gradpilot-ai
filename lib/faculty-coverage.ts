import type {SourceSnapshot} from './snapshot-selection';
export type FacultyCoverage={key:string;school:string;department:string;groups:string[];url:string;retrievedAt:string;entries:number;withDirections:number;origin:'reviewed'|'bundled'|'database';rejectedUpdate:boolean};
/** Selection preserves snapshot references, so provenance follows the actual selected object. */
export function facultyCoverage(selected:SourceSnapshot[],seeds:SourceSnapshot[],specs:Record<string,{school:string;department:string;reviewed?:true}>,rejected:string[]=[]):FacultyCoverage[]{
 const bundled=new Set(seeds);
 return selected.flatMap(s=>{
  const spec=specs[s.source_key];if(!spec)return [];
  return [{key:s.source_key,school:spec.school,department:spec.department,groups:[...new Set(s.entries.map(e=>e.source_group||'').filter(Boolean))],url:s.source_url,retrievedAt:s.retrieved_at,entries:s.entries.length,withDirections:s.entries.filter(e=>e.direction.trim()).length,origin:spec.reviewed?'reviewed' as const:bundled.has(s)?'bundled' as const:'database' as const,rejectedUpdate:rejected.includes(s.source_key)}];
 });
}
