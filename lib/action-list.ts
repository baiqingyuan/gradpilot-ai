export const actionTaskMaxItems=80;
export const actionTaskMaxLen=120;
export const actionFilters=['全部','待办','已完成'] as const;
export type ActionFilter=typeof actionFilters[number];
export type ActionTask={text:string;done:boolean};

export function programActionTask(school:string,name:string,maxLen=actionTaskMaxLen){
 const prefix='核对 ';
 const suffix=' 申请材料与截止时间';
 const mid=`${school.trim()} · ${name.trim()}`;
 const full=`${prefix}${mid}${suffix}`;
 if(full.length<=maxLen)return full;
 const room=Math.max(0,maxLen-prefix.length-suffix.length);
 return `${prefix}${mid.slice(0,room).trim()}${suffix}`;
}

export function mentorActionTask(name:string,school:string,maxLen=actionTaskMaxLen){
 const prefix='查看 ';
 const suffix=' 导师主页与套磁准备';
 const mid=`${name.trim()}（${school.trim()}）`;
 const full=`${prefix}${mid}${suffix}`;
 if(full.length<=maxLen)return full;
 const room=Math.max(0,maxLen-prefix.length-suffix.length);
 return `${prefix}${mid.slice(0,room).trim()}${suffix}`;
}

export function actionFilterOf(value:string|undefined):ActionFilter{
 return actionFilters.includes(value as ActionFilter)?value as ActionFilter:'全部';
}

export function readActionTasks(raw:string|null,maxItems=actionTaskMaxItems,maxLen=actionTaskMaxLen):ActionTask[]{
 if(!raw)return [];
 try{
  const value=JSON.parse(raw);
  if(!Array.isArray(value))return [];
  const out:ActionTask[]=[];
  const seen=new Set<string>();
  for(const item of value){
   const text=typeof item==='string'?item.trim():item&&typeof item==='object'&&typeof item.text==='string'?item.text.trim():'';
   if(!text||text.length>maxLen||seen.has(text))continue;
   seen.add(text);
   out.push({text,done:typeof item==='object'&&!!item&&item.done===true});
   if(out.length>=maxItems)break;
  }
  return out;
 }catch{
  return [];
 }
}

export function serializeActionTasks(tasks:ActionTask[]){
 return JSON.stringify(tasks.map(task=>({text:task.text,done:!!task.done})));
}

export function addUniqueTask(tasks:ActionTask[],task:string,maxItems=actionTaskMaxItems,maxLen=actionTaskMaxLen){
 const text=task.trim();
 if(!text||text.length>maxLen)return {tasks,added:false,exists:false,full:false};
 if(tasks.some(row=>row.text===text))return {tasks,added:false,exists:true,full:false};
 if(tasks.length>=maxItems)return {tasks,added:false,exists:false,full:true};
 return {tasks:[...tasks,{text,done:false}],added:true,exists:false,full:false};
}

export function hasActionTask(tasks:ActionTask[],task:string){
 return tasks.some(row=>row.text===task.trim());
}

export function toggleActionTask(tasks:ActionTask[],text:string){
 const target=text.trim();
 return tasks.map(row=>row.text===target?{...row,done:!row.done}:row);
}

export function removeActionTask(tasks:ActionTask[],text:string){
 const target=text.trim();
 return tasks.filter(row=>row.text!==target);
}

export function clearCompletedTasks(tasks:ActionTask[]){
 return tasks.filter(row=>!row.done);
}

export function filterActionTasks(tasks:ActionTask[],filter:string){
 const current=actionFilterOf(filter);
 if(current==='待办')return tasks.filter(row=>!row.done);
 if(current==='已完成')return tasks.filter(row=>row.done);
 return tasks;
}

export function completedActionCount(tasks:ActionTask[]){
 return tasks.filter(row=>row.done).length;
}
