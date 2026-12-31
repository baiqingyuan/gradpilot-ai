type ProgrammeRow={
 id:string;
 school:string;
 name:string;
 intake?:string|null;
 deadline_url?:string|null;
 cost_url?:string|null;
 verified_at?:string|null;
 is_demo?:boolean;
};

const generalTrack='nus-mcomp-general-aug2027';

/** Replace the earlier SQL seed for this exact intake, keeping client bookmarks resolvable. */
export function mergePublishedProgrammes<T extends ProgrammeRow>(published:T[],catalogue:ProgrammeRow[]){
 const replacement=catalogue.find(row=>row.id===generalTrack);
 const realPublished=published.filter(row=>row.is_demo!==true);
 if(!replacement)return {programs:[...realPublished,...catalogue],programAliases:{}};
 const programAliases:Record<string,string>={};
 const remaining=realPublished.filter(row=>{
  const older=Date.parse(row.verified_at||'')<Date.parse(replacement.verified_at||'');
  const legacy=older&&row.is_demo===false&&row.school===replacement.school
    &&row.name==='Master of Computing (General Track)'&&row.intake==='2027 年 8 月入学'
    &&row.deadline_url===replacement.deadline_url&&row.cost_url===replacement.cost_url;
  if(legacy)programAliases[row.id]=replacement.id;
  return !legacy;
 });
 return {programs:[...remaining,...catalogue],programAliases};
}

export function resolveProgramIds(ids:unknown,aliases:unknown):string[]{
 if(!Array.isArray(ids))return [];
 const replacements=aliases&&typeof aliases==='object'?aliases as Record<string,unknown>:{};
 return [...new Set(ids.filter((id):id is string=>typeof id==='string').map(id=>{
  const entry=Object.hasOwn(replacements,id)?replacements[id]:null;
  return typeof entry==='string'?entry:id;
 }))];
}
