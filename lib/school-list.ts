import {compareInstitutions} from './institution-priority';
import type {InstitutionCoverage} from './institution-coverage';
import {schoolLightOf,type SchoolLight} from './school-browse';

export {schoolLightFilters,schoolLightOf,type SchoolLight} from './school-browse';

export const schoolLightLabels:Record<SchoolLight,string>={
 '全部':'全部',
 programmes:'有已收录项目',
 mentors:'有已收录导师',
};

export function schoolProgrammeCount(row:InstitutionCoverage|undefined){
 return row?.programmes.length??0;
}

export function schoolMentorCount(peopleCount:number|undefined,row:InstitutionCoverage|undefined,peopleReady:boolean){
 if(peopleReady)return peopleCount??0;
 return (row?.facultyRecords??0)+(row?.manualResearchers??0);
}

export function schoolHasProgrammes(row:InstitutionCoverage|undefined){
 return schoolProgrammeCount(row)>0;
}

export function schoolHasMentors(mentorCount:number){
 return mentorCount>0;
}

export function schoolHasSubstance(programmes:number,mentors:number){
 return programmes>0||mentors>0;
}

export function matchesSchoolLight(light:string,programmes:number,mentors:number){
 const current=schoolLightOf(light);
 if(current==='programmes')return programmes>0;
 if(current==='mentors')return mentors>0;
 return true;
}

export function schoolLightCounts(
 rows:{programmes:number;mentors:number}[],
){
 const counts:Record<SchoolLight,number>={'全部':rows.length,programmes:0,mentors:0};
 for(const row of rows){
  if(row.programmes>0)counts.programmes+=1;
  if(row.mentors>0)counts.mentors+=1;
 }
 return counts;
}

export function schoolListCountText(programmes:number,mentors:number,programmesReady:boolean,mentorsReady:boolean){
 const programmeText=programmesReady?`${programmes} 个项目`:'项目待确认';
 const mentorText=mentorsReady?`${mentors} 位导师`:'导师待确认';
 return `${programmeText} · ${mentorText}`;
}

type NamedSchool={name:string;country:string;tags:string[]};

/** Schools with collected programmes or mentors come first. Directory order stays secondary. */
export function compareSchoolsForList(a:NamedSchool,b:NamedSchool,aSubstance:boolean,bSubstance:boolean){
 return Number(bSubstance)-Number(aSubstance)||compareInstitutions(a,b);
}
