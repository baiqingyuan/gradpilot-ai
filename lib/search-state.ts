import {emptySchoolBrowse,schoolLightOf,type SchoolBrowse} from './school-browse';
import {deadlineFilterOf,programSortOf} from './program';
import {programLayoutOf} from './program-timeline';
import {radarFilterOf} from './radar-filter';

export const viewItems=[
 {id:'overview',label:'总览'},
 {id:'schools',label:'院校搜索'},
 {id:'programs',label:'项目探索'},
 {id:'mentors',label:'导师搜索'},
 {id:'compare',label:'项目比较'},
 {id:'radar',label:'信息雷达'},
 {id:'tasks',label:'行动清单'},
 {id:'advisor',label:'升学顾问'},
 {id:'api',label:'API 接入'},
 {id:'about',label:'关于数据'},
 {id:'admin',label:'管理后台'},
] as const;

export const viewGroups=[
 {id:'browse',label:'核心浏览',items:['总览','院校搜索','项目探索','导师搜索','项目比较']},
 {id:'plan',label:'资讯与规划',items:['信息雷达','行动清单','升学顾问']},
] as const;

export const settingsViews=['API 接入','关于数据','管理后台'] as const;

const regions=new Set(['国内','港澳台','海外']);
const modes=new Set(['全日制','非全日制','未标注']);
const covers=new Set(['both','programmes','researchers','sources','directory']);
const radarCategories=new Set(['四川大学推免资格','国内院校接收','海外申请','推免','统考','海外']);

export function viewFromParam(value:string|undefined){
 return viewItems.find(item=>item.id===value)?.label||'总览';
}
export function viewId(label:string){
 return viewItems.find(item=>item.label===label)?.id||'overview';
}
function clip(value:string|undefined,max:number){return (value||'').trim().slice(0,max)}
function pageNum(value:string|undefined){
 const n=Number(value);
 return Number.isInteger(n)&&n>=1&&n<=5000?n:1;
}

export type ProgramSearchState={query:string;region:string;place:string;direction:string;mode:string;degree:string;onlyFav:boolean;detail:string|null;lookup:string;due:string;sort:string;page:number;layout:string};
export function programStateFromSearch(search:Record<string,string>):ProgramSearchState{
 const active=search.v==='programs';
 return {
  query:active?clip(search.q,80):'',
  region:active&&regions.has(search.region||'')?search.region:'全部',
  place:active?clip(search.place,40)||'全部':'全部',
  direction:active?clip(search.direction,80)||'全部':'全部',
  mode:active&&modes.has(search.mode||'')?search.mode:'全部',
  degree:active?clip(search.degree,40)||'全部':'全部',
  onlyFav:active&&search.fav==='1',
  detail:active?clip(search.pid,120)||null:null,
  lookup:active?clip(search.lookup,80):'',
  due:active?deadlineFilterOf(search.due):'全部',
  sort:active?programSortOf(search.sort):'相关',
  page:active?pageNum(search.page):1,
  layout:active?programLayoutOf(search.layout):'list',
 };
}

export function schoolBrowseFromSearch(search:Record<string,string>):SchoolBrowse{
 if(search.v!=='schools')return emptySchoolBrowse;
 const tag=search.tag==='985'||search.tag==='211'?search.tag:'全部';
 return {
  q:clip(search.q,80),
  country:clip(search.country,40)||'全部',
  province:clip(search.province,40)||'全部',
  tag,
  coverage:covers.has(search.cover||'')?search.cover:'全部',
  light:schoolLightOf(search.light),
  catalog:search.catalog==='all'?'all':'focused',
  page:pageNum(search.page),
  id:clip(search.id,80),
 };
}

export type MentorSearchState={q:string;school:string;related:boolean;page:number;region?:string;direction?:string};
export function mentorStateFromSearch(search:Record<string,string>):MentorSearchState{
 if(search.v!=='mentors')return {q:'',school:'全部',related:false,page:1,region:'全部',direction:'全部'};
 return {q:clip(search.q,80),school:clip(search.school,120)||'全部',related:search.related==='1',page:pageNum(search.page),region:clip(search.region,40)||'全部',direction:clip(search.direction,80)||'全部'};
}
export function radarFromSearch(search:Record<string,string>){
 if(search.v!=='radar'||!radarCategories.has(search.cat||''))return '全部';
 return radarFilterOf(search.cat);
}
export function radarQueryFromSearch(search:Record<string,string>){
 if(search.v!=='radar')return '';
 return clip(search.q,80);
}
export function compareFromSearch(search:Record<string,string>){
 return (search.cmp||'').split(',').map(item=>item.trim()).filter(item=>item.length>0&&item.length<=80).slice(0,4);
}

export function searchRecord(input:{
 page:string;
 query:string;region:string;place:string;direction:string;mode:string;degree:string;onlyFav:boolean;detail:string|null;lookup:string;
 due?:string;sort?:string;programPage?:number;layout?:string;
 school:SchoolBrowse;
 mentor:MentorSearchState;
 radar:string;
 radarQuery?:string;
 compare:string[];
}){
 const out:Record<string,string>={};
 const id=viewId(input.page);
 if(id!=='overview')out.v=id;
 if(input.page==='项目探索'){
  if(input.query)out.q=input.query;
  if(input.region!=='全部')out.region=input.region;
  if(input.place!=='全部')out.place=input.place;
  if(input.direction!=='全部')out.direction=input.direction;
  if(input.mode!=='全部')out.mode=input.mode;
  if(input.degree!=='全部')out.degree=input.degree;
  if(input.onlyFav)out.fav='1';
  if(input.detail)out.pid=input.detail;
  if(input.lookup)out.lookup=input.lookup;
  if(input.due&&input.due!=='全部')out.due=deadlineFilterOf(input.due);
  if(input.sort&&input.sort!=='相关')out.sort=programSortOf(input.sort);
  if((input.programPage||1)>1)out.page=String(input.programPage);
  if(input.layout==='timeline')out.layout='timeline';
 }
 if(input.page==='院校搜索'){
  if(input.school.q)out.q=input.school.q;
  if(input.school.country!=='全部')out.country=input.school.country;
  if(input.school.province!=='全部')out.province=input.school.province;
  if(input.school.tag!=='全部')out.tag=input.school.tag;
  if(input.school.coverage!=='全部')out.cover=input.school.coverage;
  if(input.school.light&&input.school.light!=='全部')out.light=input.school.light;
  if(input.school.catalog==='all')out.catalog='all';
  if(input.school.page>1)out.page=String(input.school.page);
  if(input.school.id)out.id=input.school.id;
 }
 if(input.page==='导师搜索'){
  if(input.mentor.q)out.q=input.mentor.q;
  if(input.mentor.school!=='全部')out.school=input.mentor.school;
  if(input.mentor.related)out.related='1';
  if(input.mentor.region&&input.mentor.region!=='全部')out.region=input.mentor.region;
  if(input.mentor.direction&&input.mentor.direction!=='全部')out.direction=input.mentor.direction;
  if((input.mentor.page||1)>1)out.page=String(input.mentor.page);
 }
 if(input.page==='信息雷达'){
  if(input.radar!=='全部')out.cat=radarFilterOf(input.radar);
  if(input.radarQuery)out.q=clip(input.radarQuery,80);
 }
 if(input.compare.length)out.cmp=input.compare.join(',');
 return out;
}

export function pageTitle(search:Record<string,string>){
 const label=viewFromParam(search.v);
 const q=clip(search.q,40);
 if(!search.v||search.v==='overview')return 'GradPilot · 计算机方向研究生资料';
 if(search.v==='programs'&&search.pid)return q?`GradPilot · 项目详情：${q}`:'GradPilot · 项目详情';
 if(search.v==='schools'&&search.id)return q?`GradPilot · 院校详情：${q}`:'GradPilot · 院校详情';
 if(q&&(search.v==='schools'||search.v==='programs'||search.v==='mentors'||search.v==='radar'))return `GradPilot · ${label}：${q}`;
 return `GradPilot · ${label}`;
}
const boundary='不估计录取概率，也不是学校或教育主管部门的官方发布。';
export function pageDescription(search:Record<string,string>={}){
 const lead:Record<string,string>={
  overview:'整理计算机、人工智能、网络安全和大模型方向的院校目录、研究生项目、师资名录，以及已经打开核对过的官网入口。',
  schools:'按名称查找院校目录，并查看已经收录的项目和师资入口。',
  programs:search.pid?'查看一条已收录项目的截止日期、费用、方向和来源。':'筛选已收录的研究生项目，并可查找已经打开核对过的官网入口。',
  mentors:'查看已打开的师资名录。名录不是当年招生名单。',
  compare:'并排查看最多 4 个已收录项目的截止日期、费用和要求。',
  radar:'查看人工整理的官网通知和申请入口，每条有核验日期。',
  advisor:'整理升学思路。可接入自己的智能体接口。招生事实以官网为准。',
  api:'在设置里配置各智能体的接口地址、模型和密钥。密钥只保存在这台浏览器。',
  tasks:'把准备步骤记在这台浏览器里。',
  admin:'查看监测记录和数据源。没有配置数据库时不能登录。',
  about:'说明院校目录、项目、师资快照和官网入口从哪里来，以及怎样更新。',
 };
 return `${lead[search.v||'overview']||lead.overview}${boundary}`;
}
