import {knownSchoolFromText,schoolChineseName,schoolDisplayName,schoolSearchTerms} from './program';
import type {RadarSource} from './radar';

export type RadarSchool={
 school:string;
 label:string;
};

/** Map a radar institution label to a vetted school when the prefix is unambiguous. */
export function radarSchoolOf(institution:string):RadarSchool{
 const school=knownSchoolFromText(institution);
 if(!school)return {school:'',label:institution.trim()};
 return {school,label:schoolDisplayName(school)||school};
}

export function radarSearchText(source:Pick<RadarSource,'title'|'description'|'institution'|'category'|'kind'>){
 const mapped=radarSchoolOf(source.institution);
 return [
  source.category,
  source.kind,
  source.institution,
  source.title,
  source.description,
  mapped.label,
  mapped.school,
  mapped.school?schoolChineseName(mapped.school):'',
  mapped.school?schoolSearchTerms(mapped.school).join(' '):'',
 ].join(' ');
}

export function matchesRadarQuery(source:Pick<RadarSource,'title'|'description'|'institution'|'category'|'kind'>,query:string){
 const q=query.trim().toLocaleLowerCase().replace(/\s+/g,'');
 if(!q)return true;
 return radarSearchText(source).toLocaleLowerCase().replace(/\s+/g,'').includes(q);
}

export function radarSourcesForSchool<T extends Pick<RadarSource,'institution'>>(sources:T[],school:string,resolve:(name:string)=>string|undefined|null){
 const id=resolve(school);
 if(!id)return [];
 return sources.filter(source=>{
  const mapped=radarSchoolOf(source.institution);
  return !!(mapped.school&&(resolve(mapped.school)===id||resolve(mapped.label)===id));
 });
}
