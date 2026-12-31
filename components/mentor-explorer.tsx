'use client';
import {facultyFreshnessWarning} from '@/lib/faculty-freshness';
import FacultyCoveragePanel from '@/components/faculty-coverage-panel';
import PersonSummary from '@/components/person-summary';
import type {FacultyCoverage} from '@/lib/faculty-coverage';
import ChoiceSelect from '@/components/choice-select';
import {useEffect,useMemo,useRef,useState} from 'react';
import {loadSupervisors,mergeSupervisors,type Person} from '@/lib/supervisor-data';
import {relevance,textRelated} from '@/lib/relevance';
import {directoryStatusLabel,facultyDirectories} from '@/lib/faculty-directories';
import {schoolDisplayName,schoolRegion,schoolSearchTerms} from '@/lib/program';
import {presentSchoolName} from '@/lib/role-label';
import {facultyStatusNote} from '@/lib/data-status';
import type {MentorSearchState} from '@/lib/search-state';
import type {Profile} from '@/lib/profile';
import {clampPage,pageSlice} from '@/lib/page-window';
import {Collapse,StaggerItem} from '@/components/motion-ui';
import {scrollPageTop} from '@/lib/motion';
import SearchField from '@/components/search-field';

function sharedWarning(people:Person[]){
 const warnings=people.map(person=>facultyFreshnessWarning(person.checked,person.automatic));
 const unique=Array.from(new Set(warnings.filter((warning):warning is string=>!!warning)));
 return unique.length===1&&warnings.every(warning=>warning===unique[0])?unique[0]:null;
}

export default function MentorExplorer({
 profile,
 browse,
 onBrowse,
 onOpenSchool,
 onAddTask,
 taskAdded,
}:{
 profile:Profile;
 browse:MentorSearchState;
 onBrowse:(next:MentorSearchState)=>void;
 onOpenSchool?:(school:string)=>void;
 onAddTask?:(person:Person)=>void;
 taskAdded?:(person:Person)=>boolean;
}){
 const [coverage,Coverage]=useState<FacultyCoverage[]>([]);
 const [automatic,Automatic]=useState<Person[]>([]),[status,Status]=useState('loading'),[database,Database]=useState(''),[warningSchools,WarningSchools]=useState<string[]>([]);
 const region=browse.region||'全部',direction=browse.direction||'全部';
 const [filtersOpen,SetFiltersOpen]=useState(browse.school!=='全部'||browse.related||region!=='全部'||direction!=='全部');
 useEffect(()=>{let active=true;loadSupervisors().then(data=>{if(!active)return;Automatic(data.people);Coverage(data.coverage);Status(data.status);Database(data.database);WarningSchools(data.warningSchools)}).catch(()=>{if(active)Status('unavailable')});return()=>{active=false}},[]);
 const majorSeen=useRef(profile.major);
 useEffect(()=>{
  if(majorSeen.current===profile.major)return;
  const previous=majorSeen.current;
  majorSeen.current=profile.major;
  if(!previous||!browse.related)return;
  onBrowse({...browse,related:false});
 },[profile.major,browse,onBrowse]);
 const all=useMemo(()=>mergeSupervisors(automatic),[automatic]);
 const regions=useMemo(()=>Array.from(new Set(all.map(person=>schoolRegion(person.school)).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'zh-CN')),[all]);
 const directions=useMemo(()=>Array.from(new Set(all.flatMap(person=>person.fields))).sort((a,b)=>a.localeCompare(b,'zh-CN')),[all]);
 const rows=useMemo(()=>all.filter(m=>(browse.school==='全部'||m.school===browse.school)&&(region==='全部'||schoolRegion(m.school)===region)&&(direction==='全部'||m.fields.includes(direction))&&(!browse.related||textRelated(profile.major,m.major+' '+m.fields.join(' ')))&&[m.name,...schoolSearchTerms(m.school),m.department,m.major,...(m.sourceGroups||[]),...m.fields].join(' ').toLocaleLowerCase().includes(browse.q.toLocaleLowerCase().trim())).sort((a,b)=>relevance(profile,{school:b.school,text:b.major+' '+b.fields.join(' ')}).score-relevance(profile,{school:a.school,text:a.major+' '+a.fields.join(' ')}).score),[all,browse,profile,region,direction]);
 const pageSize=30,current=clampPage(browse.page||1,rows.length,pageSize);
 const visibleRows=pageSlice(rows,current,pageSize);
 useEffect(()=>{if(rows.length&&current!==(browse.page||1))onBrowse({...browse,page:current})},[rows.length,current,browse,onBrowse]);
 const groups=useMemo(()=>{
  const order:string[]=[];const map=new Map<string,Person[]>();
  for(const person of visibleRows){
   if(!map.has(person.school)){map.set(person.school,[]);order.push(person.school)}
   map.get(person.school)?.push(person);
  }
  return order.map(school=>({school,people:map.get(school)||[]}));
 },[visibleRows]);
 const directories=facultyDirectories.filter(d=>(browse.school==='全部'||d.school===browse.school)&&(!browse.q.trim()||[...schoolSearchTerms(d.school),d.title].join(' ').toLocaleLowerCase().includes(browse.q.trim().toLocaleLowerCase())));
 const filterBits=[browse.school!=='全部'?(schoolDisplayName(browse.school)||browse.school):'',region!=='全部'?region:'',direction!=='全部'?direction:'',browse.related?'只看专业相关':''].filter(Boolean);
 const facultyNote=facultyStatusNote(status,database,all.length);
 return <><header className="page-intro"><h1>导师</h1><p className="page-lead">已打开的师资名录，按学校分组。</p></header>
<div className="filter-toolbar">
<div className="filter-bar"><SearchField label="搜索导师" value={browse.q} onChange={q=>{onBrowse({...browse,q,page:1});if(q.trim())SetFiltersOpen(true)}} placeholder="姓名、学校、简称或研究方向"/></div>
<div className="fold filters"><button type="button" className="fold-summary" aria-expanded={filtersOpen} aria-controls="mentor-filters" onClick={()=>SetFiltersOpen(!filtersOpen)}>筛选条件{filterBits.length?` · ${filterBits.join(' · ')}`:''}</button><Collapse open={filtersOpen} id="mentor-filters"><div className="filter-bar"><ChoiceSelect label="导师所在学校" value={browse.school} onChange={school=>{onBrowse({...browse,school,page:1});SetFiltersOpen(true)}} options={[{value:'全部',label:'全部院校'},...Array.from(new Set([...all.map(m=>m.school),...facultyDirectories.map(d=>d.school)])).sort().map(x=>({value:x,label:schoolDisplayName(x)||x}))]}/>
<ChoiceSelect label="地区" value={region} onChange={next=>{onBrowse({...browse,region:next,page:1});SetFiltersOpen(true)}} options={[{value:'全部',label:'全部地区'},...regions.map(x=>({value:x,label:x}))]}/>
<ChoiceSelect label="研究方向" value={direction} onChange={next=>{onBrowse({...browse,direction:next,page:1});SetFiltersOpen(true)}} options={[{value:'全部',label:'全部方向'},...directions.map(x=>({value:x,label:x}))]}/>
{profile.major&&<button className="pill-btn" aria-pressed={browse.related} onClick={()=>{onBrowse({...browse,related:!browse.related,page:1});SetFiltersOpen(true)}}>{browse.related?'查看全部':'只看专业相关'}</button>}</div></Collapse></div>
</div>
{facultyNote&&status!=='connected'&&<p className="status-line" role="status">{facultyNote}</p>}
{rows.length>0&&<p className="result-count" role="status">当前 {rows.length} 条{rows.length>pageSize?`，第 ${current} / ${Math.ceil(rows.length/pageSize)} 页`:''}</p>}{warningSchools.length>0&&<p className="note" role="status">{warningSchools.join('、')}的部分较新资料未通过完整性或格式检查，正在展示其他可用资料。</p>}<FacultyCoveragePanel sources={coverage} school={browse.school} status={status}/><section className="fold"><details><summary>各校官方师资目录</summary><p className="muted">下面是目录入口。教师名录不等于当前招生名单。标成「只有目录入口 / 待核实」的条目没有自动名单。</p>{directories.map(d=><div className="detail-row" key={d.url}><b>{schoolDisplayName(d.school)||d.school} · {d.title}</b>{directoryStatusLabel(d)&&<span>{directoryStatusLabel(d)}</span>}<span>{d.scope} · 入口检查：<span className="num">{d.checked}</span></span><a className="text-link" href={d.url} target="_blank" rel="noopener noreferrer">查看学校官网</a></div>)}{!directories.length&&<p className="muted">没有匹配的已收录目录。</p>}</details></section>{rows.length===0?<p className="empty" role="status">没有匹配的研究者。当前覆盖有限，可以清空条件，或查阅院系官网。{browse.related&&<button className="text-link" onClick={()=>onBrowse({...browse,related:false,page:1})}>查看全部</button>}</p>:<><div className="group-stack">{groups.map(group=>{const shown=presentSchoolName(group.school,schoolDisplayName(group.school));const groupWarning=sharedWarning(group.people);return <section key={group.school}><h2>{onOpenSchool?<button type="button" className="text-link school-heading" onClick={()=>onOpenSchool(group.school)}>{shown.primary}</button>:shown.primary}</h2>{shown.note&&<p className="name-note">{shown.note}</p>}{groupWarning&&<p className="status-line" role="status">{groupWarning}</p>}<ul className="entry-list mentor-grid">{group.people.map((person,index)=>{const reasons=relevance(profile,{school:person.school,text:person.major+' '+person.fields.join(' ')}).reasons;return <StaggerItem key={person.id} index={index} className="mentor-card"><PersonSummary person={person} showSchool showWarning={!groupWarning} sortNote={reasons.length?reasons.join(' · '):undefined} onOpenSchool={onOpenSchool} onAddTask={onAddTask} taskAdded={taskAdded?.(person)}/></StaggerItem>})}</ul></section>})}</div>{rows.length>pageSize&&<div className="pager"><button className="pill-btn" disabled={current===1} onClick={()=>{onBrowse({...browse,page:current-1});scrollPageTop()}}>上一页</button><span>第 {current} 页，共 {Math.ceil(rows.length/pageSize)} 页</span><button className="pill-btn" disabled={current>=Math.ceil(rows.length/pageSize)} onClick={()=>{onBrowse({...browse,page:current+1});scrollPageTop()}}>下一页</button></div>}</>}</>;
}
