export const actionTaskMaxItems=80;
export const actionTaskMaxLen=120;

export function programActionTask(school:string,name:string,maxLen=actionTaskMaxLen){
 const prefix='核对 ';
 const suffix=' 申请材料与截止时间';
 const mid=`${school.trim()} · ${name.trim()}`;
 const full=`${prefix}${mid}${suffix}`;
 if(full.length<=maxLen)return full;
 const room=Math.max(0,maxLen-prefix.length-suffix.length);
 return `${prefix}${mid.slice(0,room).trim()}${suffix}`;
}

export function addUniqueTask(tasks:string[],task:string,maxItems=actionTaskMaxItems,maxLen=actionTaskMaxLen){
 const text=task.trim();
 if(!text||text.length>maxLen)return {tasks,added:false,exists:false,full:false};
 if(tasks.includes(text))return {tasks,added:false,exists:true,full:false};
 if(tasks.length>=maxItems)return {tasks,added:false,exists:false,full:true};
 return {tasks:[...tasks,text],added:true,exists:false,full:false};
}

export function hasActionTask(tasks:string[],task:string){
 return tasks.includes(task.trim());
}
