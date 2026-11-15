import {sameSchoolName} from './program';
import type {Profile} from './profile';
const clean=(s:string)=>s.toLocaleLowerCase().replace(/\s+/g,'');
// Directional rules: a broad computer-science background can include AI, but
// selecting AI should not match every record merely labelled computer science.
const families:{major:string[];related:string[]}[]=[
 {major:['网络安全','网络空间安全','信息安全','网络与信息安全','cybersecurity','informationsecurity'],related:['网络安全','网络空间安全','网络与信息安全','信息安全','密码学','密码技术','系统安全','cybersecurity','informationsecurity','cryptography']},
 {major:['大模型','语言模型','自然语言处理','largelanguagemodel','languagemodel','naturallanguageprocessing'],related:['大模型','语言模型','自然语言处理','生成式人工智能','languagemodel','naturallanguageprocessing','generativeai']},
 {major:['人工智能','机器学习','artificialintelligence','machinelearning'],related:['人工智能','机器学习','深度学习','机器智能','计算智能','大语言模型','自然语言处理','artificialintelligence','machinelearning','deeplearning']},
 {major:['软件工程','softwareengineering'],related:['软件工程','系统软件','软件开发','程序设计','programming','softwareengineering','softwaresystems']},
 {major:['数据科学','数据工程','datascience'],related:['数据科学','数据工程','大数据','数据挖掘','知识发现','机器学习','datascience','dataengineering']},
 {major:['计算机','computerscience','computing'],related:['计算机','软件','computer','computing','software','人工智能','机器学习','机器智能','计算智能','数据科学','数据工程','machinelearning','datascience']},
 {major:['电子','通信','electronic','telecommunication'],related:['电子','通信','electronic','telecommunication']},
 {major:['数学','mathematics','统计','statistics'],related:['数学','mathematics','统计','statistics']},
 {major:['生物','biology','biomedical'],related:['生物','biology','biomedical']},
 {major:['化学','chemistry','chemical'],related:['化学','chemistry','chemical']},
];
export function textRelated(major:string,text:string):boolean {
 const a=clean(major),b=clean(text);if(!a||!b)return false;
 if(a.length>=2&&b.includes(a))return true;
 const group=families.find(g=>g.major.some(word=>a.includes(word)));
 return !!group&&group.related.some(word=>b.includes(word));
}
export function relevance(profile:Profile,record:{school:string;text:string;region?:string}):{score:number;reasons:string[]} {
 const reasons:string[]=[];let score=0;
 if(profile.school&&sameSchoolName(profile.school,record.school)){score+=4;reasons.push('与你填写的学校相同')}
 if(textRelated(profile.major,record.text)){score+=2;reasons.push('与所学专业关键词相关')}
 if((profile.goal==='国内推免'&&record.region==='国内')||(profile.goal==='海外申请'&&record.region==='海外')){score++;reasons.push('符合所选路径')}
 return {score,reasons};
}
