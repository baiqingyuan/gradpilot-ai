import {programSearchText,schoolDisplayName,schoolSearchTerms,type Program} from './program';
import {viewItems} from './search-state';

export type CommandKind='view'|'school'|'program'|'mentor';
export type CommandHit={
 id:string;
 kind:CommandKind;
 title:string;
 subtitle:string;
 view?:string;
 schoolId?:string;
 schoolName?:string;
 programId?:string;
 mentorQuery?:string;
 mentorSchool?:string;
};
export type CommandSchool={id:string;name:string;aliases?:string[];city?:string;country?:string;subregion?:string};
export type CommandMentor={id:string;name:string;school:string;department?:string;fields?:string[]};

const viewHints:Record<string,string>={
 总览:'首页 快捷查找',
 院校搜索:'院校 学校 目录',
 项目探索:'项目 收藏 截止',
 导师搜索:'导师 师资 名录',
 项目比较:'比较 对照',
 信息雷达:'雷达 通知 入口',
 行动清单:'清单 待办 任务',
 升学顾问:'顾问 问答',
 关于数据:'数据 来源 更新',
 管理后台:'后台 登录',
};

export function commandNorm(value:string){
 return value.trim().toLocaleLowerCase().replace(/\s+/g,' ');
}

export function commandMatches(haystack:string,query:string){
 const q=commandNorm(query);
 if(!q)return true;
 return commandNorm(haystack).includes(q);
}

function rankHit(haystack:string,query:string){
 const q=commandNorm(query);
 const hay=commandNorm(haystack);
 if(!q)return 2;
 if(hay===q)return 0;
 if(hay.startsWith(q)||hay.split(' ').some(part=>part.startsWith(q)))return 1;
 return hay.includes(q)?2:9;
}

export function commandViewHits(query:string):CommandHit[]{
 const q=query.trim();
 return viewItems
  .map(item=>({item,score:rankHit(`${item.label} ${item.id} ${viewHints[item.label]||''}`,q)}))
  .filter(row=>!q||row.score<9)
  .sort((a,b)=>a.score-b.score||a.item.label.localeCompare(b.item.label,'zh-CN'))
  .map(({item})=>({id:`view:${item.id}`,kind:'view' as const,title:item.label,subtitle:'栏目直达',view:item.label}));
}

export function commandSchoolHits(schools:CommandSchool[],query:string,limit=6):CommandHit[]{
 const q=query.trim();
 if(!q)return [];
 return schools
  .map(school=>{
   const heading=schoolDisplayName(school.name)||school.name;
   const hay=[heading,school.name,...schoolSearchTerms(school.name,school.aliases||[]),school.city||'',school.subregion||'',school.country||''].join(' ');
   return {school,heading,score:rankHit(hay,q),hay};
  })
  .filter(row=>row.score<9)
  .sort((a,b)=>a.score-b.score||a.heading.localeCompare(b.heading,'zh-CN'))
  .slice(0,limit)
  .map(({school,heading})=>({
   id:`school:${school.id}`,
   kind:'school' as const,
   title:heading,
   subtitle:heading!==school.name?school.name:[school.country,school.subregion,school.city].filter(Boolean).join(' · ')||'院校目录',
   schoolId:school.id,
   schoolName:school.name,
  }));
}

export function commandProgramHits(programs:Program[],query:string,limit=6):CommandHit[]{
 const q=query.trim();
 if(!q)return [];
 return programs
  .map(program=>{
   const school=schoolDisplayName(program.school)||program.school;
   const hay=`${programSearchText(program)} ${school}`;
   return {program,school,score:rankHit(hay,q)};
  })
  .filter(row=>row.score<9)
  .sort((a,b)=>a.score-b.score||a.school.localeCompare(b.school,'zh-CN')||a.program.name.localeCompare(b.program.name,'zh-CN'))
  .slice(0,limit)
  .map(({program,school})=>({
   id:`program:${program.id}`,
   kind:'program' as const,
   title:program.name,
   subtitle:`${school} · ${program.degree||'学位待核实'}`,
   programId:program.id,
  }));
}

export function commandMentorHits(mentors:CommandMentor[],query:string,limit=6):CommandHit[]{
 const q=query.trim();
 if(!q)return [];
 return mentors
  .map(person=>{
   const school=schoolDisplayName(person.school)||person.school;
   const hay=[person.name,person.school,school,...schoolSearchTerms(person.school),person.department||'',...(person.fields||[])].join(' ');
   return {person,school,score:rankHit(hay,q)};
  })
  .filter(row=>row.score<9)
  .sort((a,b)=>a.score-b.score||a.person.name.localeCompare(b.person.name,'zh-CN'))
  .slice(0,limit)
  .map(({person,school})=>({
   id:`mentor:${person.id}`,
   kind:'mentor' as const,
   title:person.name,
   subtitle:[school,person.department].filter(Boolean).join(' · '),
   mentorQuery:person.name,
   mentorSchool:person.school,
  }));
}

export function commandSearchGroups(input:{
 query:string;
 schools:CommandSchool[];
 programs:Program[];
 mentors:CommandMentor[];
}){
 const views=commandViewHits(input.query);
 const schools=commandSchoolHits(input.schools,input.query);
 const programs=commandProgramHits(input.programs,input.query);
 const mentors=commandMentorHits(input.mentors,input.query);
 return [
  {id:'view',label:'栏目直达',hits:views},
  {id:'school',label:'院校',hits:schools},
  {id:'program',label:'已收录项目',hits:programs},
  {id:'mentor',label:'已收录导师',hits:mentors},
 ].filter(group=>group.hits.length>0);
}

export function flattenCommandHits(groups:{hits:CommandHit[]}[]){
 return groups.flatMap(group=>group.hits);
}

export function moveCommandIndex(current:number,delta:number,total:number){
 if(total<=0)return 0;
 return (current+delta+total*8)%total;
}
