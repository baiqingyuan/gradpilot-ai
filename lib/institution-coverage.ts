import {schoolNameKey,verificationMayBeStale,type Program} from './program';
import type {FacultyCoverage} from './faculty-coverage';

type Institution={id:string;name:string;aliases:string[]};
type ManualResearcher={school:string};
export type CoverageKind='both'|'programmes'|'researchers'|'sources'|'directory';
export type InstitutionCoverage={
  programmes:Program[];
  verifiedProgrammes:number;
  catalogueProgrammes:number;
  newestProgrammeCheck:string|null;
  olderProgrammes:number;
  faculty:FacultyCoverage[];
  facultyRecords:number;
  facultyWithDirections:number;
  newestFacultySnapshot:string|null;
  manualResearchers:number;
  hasOfficialLinks:boolean;
};

export const coverageLabels:Record<CoverageKind,string>={
  both:'有项目和师资',
  programmes:'已收录项目',
  researchers:'已收录师资',
  sources:'只有院系官网入口',
  directory:'仅院校目录',
};

const canonicalKey=(value:string)=>value.trim().toLowerCase().replace(/\s+/g,' ');

/** Canonical names take precedence. An alias shared by multiple institutions never assigns a record. */
export function institutionResolver(schools:Institution[]){
  const canonical=new Map<string,string|null>();
  const registered=new Map<string,string|null>();
  const aliases=new Map<string,string|null>();
  function register(index:Map<string,string|null>,key:string,id:string){
    if(key)index.set(key,!index.has(key)||index.get(key)===id?id:null);
  }
  for(const school of schools){
    register(canonical,canonicalKey(school.name),school.id);
    register(registered,schoolNameKey(school.name),school.id);
    for(const alias of school.aliases)register(aliases,schoolNameKey(alias),school.id);
  }
  return (name:string)=>{
    const key=canonicalKey(name);
    if(canonical.has(key))return canonical.get(key)||undefined;
    const registeredKey=schoolNameKey(name);
    return (registered.has(registeredKey)?registered.get(registeredKey):aliases.get(registeredKey))||undefined;
  };
}

function latestDate(previous:string|null, candidate:string|undefined,now:number){
  const at=candidate?Date.parse(candidate):NaN;
  if(!candidate||!Number.isFinite(at)||at>now+5*60*1000)return previous;
  return !previous||at>Date.parse(previous)?candidate:previous;
}

export function summarizeInstitutionCoverage(
  resolve:(name:string)=>string|undefined,
  programmes:Program[],
  faculty:FacultyCoverage[],
  manualResearchers:ManualResearcher[],
  officialSchools:string[],
  now=Date.now(),
){
  const byInstitution=new Map<string,InstitutionCoverage>();
  function row(name:string){
    const id=resolve(name);
    if(!id)return;
    let item=byInstitution.get(id);
    if(!item){
      item={programmes:[],verifiedProgrammes:0,catalogueProgrammes:0,newestProgrammeCheck:null,olderProgrammes:0,
        faculty:[],facultyRecords:0,facultyWithDirections:0,newestFacultySnapshot:null,manualResearchers:0,hasOfficialLinks:false};
      byInstitution.set(id,item);
    }
    return item;
  }
  const programIds=new Set<string>();
  for(const p of programmes){
    if(p.isDemo||programIds.has(p.id))continue;
    const item=row(p.school);if(!item)continue;
    programIds.add(p.id);
    item.programmes.push(p);
    const validCheck=latestDate(null,p.verifiedAt,now);
    if(p.sourceKind==='official_checked'&&validCheck)item.verifiedProgrammes++;
    if(p.sourceKind==='catalogue_snapshot')item.catalogueProgrammes++;
    if(validCheck)item.newestProgrammeCheck=latestDate(item.newestProgrammeCheck,validCheck,now);
    if(verificationMayBeStale(validCheck,now))item.olderProgrammes++;
  }
  for(const source of faculty){
    const item=row(source.school);if(!item)continue;
    item.faculty.push(source);
    item.facultyRecords+=source.entries;
    item.facultyWithDirections+=source.withDirections;
    item.newestFacultySnapshot=latestDate(item.newestFacultySnapshot,source.retrievedAt,now);
  }
  for(const researcher of manualResearchers){
    const item=row(researcher.school);
    if(item)item.manualResearchers++;
  }
  for(const school of officialSchools){
    const item=row(school);
    if(item)item.hasOfficialLinks=true;
  }
  return byInstitution;
}

export function coverageKind(row:InstitutionCoverage|undefined):CoverageKind{
  const programmes=Boolean(row?.programmes.length);
  const researchers=Boolean(row?.facultyRecords||row?.manualResearchers);
  if(programmes&&researchers)return 'both';
  if(programmes)return 'programmes';
  if(researchers)return 'researchers';
  return row?.hasOfficialLinks?'sources':'directory';
}

export function coverageMatches(row:InstitutionCoverage|undefined,filter:string){
  if(filter==='全部')return true;
  const kind=coverageKind(row);
  return kind===filter||(kind==='both'&&(filter==='programmes'||filter==='researchers'));
}
