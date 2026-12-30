import {deadlineDaysRemaining,deadlineMayHavePassed,type Program} from './program';

export const programLayouts=['list','timeline'] as const;
export type ProgramLayout=typeof programLayouts[number];

export function programLayoutOf(value:string|undefined):ProgramLayout{
 return value==='timeline'?'timeline':'list';
}

export function isExplicitDeadline(deadline:string|null|undefined):deadline is string{
 if(!deadline||!/^\d{4}-\d{2}-\d{2}$/.test(deadline))return false;
 const at=Date.parse(`${deadline}T00:00:00Z`);
 return Number.isFinite(at)&&new Date(at).toISOString().slice(0,10)===deadline;
}

export function deadlineMonthKey(deadline:string){
 return deadline.slice(0,7);
}

export function deadlineMonthLabel(monthKey:string){
 const match=/^(\d{4})-(\d{2})$/.exec(monthKey);
 if(!match)return monthKey;
 return `${match[1]} 年 ${Number(match[2])} 月`;
}

export function deadlineDaysLabel(deadline:string|null|undefined,now=Date.now()){
 const days=deadlineDaysRemaining(deadline,now);
 if(days===null)return '';
 if(days>0)return `距截止 ${days} 天`;
 if(days===0)return '今天截止';
 return `已过 ${Math.abs(days)} 天`;
}

export type TimelineProgram=Pick<Program,'id'|'school'|'name'|'deadline'|'isDemo'>;

export type TimelineMonthGroup<T extends TimelineProgram>={
 key:string;
 label:string;
 passed:boolean;
 programs:T[];
};

function monthPassed(monthKey:string,now=Date.now()){
 const last=`${monthKey}-28`;
 const probe=['31','30','29','28'].map(day=>`${monthKey}-${day}`).find(isExplicitDeadline)||last;
 return deadlineMayHavePassed(probe,now);
}

/** Group only programs that already have an explicit YYYY-MM-DD deadline. Current and future months come first. */
export function groupProgramsByDeadlineMonth<T extends TimelineProgram>(programs:T[],now=Date.now()):{upcoming:TimelineMonthGroup<T>[];passed:TimelineMonthGroup<T>[]}{
 const dated=programs.filter(program=>!program.isDemo&&isExplicitDeadline(program.deadline));
 const buckets=new Map<string,T[]>();
 for(const program of dated){
  const key=deadlineMonthKey(program.deadline!);
  const rows=buckets.get(key)||[];
  rows.push(program);
  buckets.set(key,rows);
 }
 const groups=[...buckets.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([key,rows])=>({
  key,
  label:deadlineMonthLabel(key),
  passed:monthPassed(key,now),
  programs:[...rows].sort((a,b)=>(a.deadline||'').localeCompare(b.deadline||'')||a.school.localeCompare(b.school,'zh-CN')||a.name.localeCompare(b.name,'zh-CN')),
 }));
 return {
  upcoming:groups.filter(group=>!group.passed),
  passed:groups.filter(group=>group.passed),
 };
}

export function passedTimelineCount<T extends TimelineProgram>(groups:TimelineMonthGroup<T>[]){
 return groups.reduce((sum,group)=>sum+group.programs.length,0);
}
