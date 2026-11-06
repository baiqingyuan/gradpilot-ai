import type {Profile} from './profile';
const clean=(s:string)=>s.toLocaleLowerCase().replace(/\s+/g,'');
const families=[
 ['计算机','软件','computer','computing','software','人工智能','机器学习','数据科学','数据工程','machinelearning','datascience'],
 ['电子','通信','electronic','telecommunication'],
 ['数学','mathematics','统计','statistics'],
 ['生物','biology','biomedical'],
 ['化学','chemistry','chemical'],
];
export function textRelated(major:string,text:string):boolean {
 const a=clean(major),b=clean(text);if(!a||!b)return false;
 if(a.length>=2&&b.includes(a))return true;
 return families.some(group=>group.some(word=>a.includes(word))&&group.some(word=>b.includes(word)));
}
export function relevance(profile:Profile,record:{school:string;text:string;region?:string}):{score:number;reasons:string[]} {
 const reasons:string[]=[];let score=0;
 if(profile.school&&clean(profile.school)===clean(record.school)){score+=4;reasons.push('与你填写的学校相同')}
 if(textRelated(profile.major,record.text)){score+=2;reasons.push('与所学专业关键词相关')}
 if((profile.goal==='国内推免'&&record.region==='国内')||(profile.goal==='海外申请'&&record.region==='海外')){score++;reasons.push('符合所选路径')}
 return {score,reasons};
}
