type Institution={name:string;country:string;tags:string[]};
const top=new Set(['北京大学','清华大学']);
const eastFive=new Set(['复旦大学','上海交通大学','浙江大学','南京大学','中国科学技术大学']);
const remainingC9=new Set(['哈尔滨工业大学','西安交通大学']);
/** User-selected directory ordering, not an academic or admissions ranking. */
export function institutionPriority(s:Institution):number{
 if(s.country!=='中国内地')return 4;
 if(top.has(s.name))return 0;
 if(eastFive.has(s.name))return 1;
 if(remainingC9.has(s.name))return 2;
 if(s.tags.some(t=>t.startsWith('985')))return 3;
 if(s.tags.some(t=>t.startsWith('211')))return 4;
 return 5;
}
export function compareInstitutions(a:Institution,b:Institution):number{return institutionPriority(a)-institutionPriority(b)||a.name.localeCompare(b.name,'zh-CN')}
