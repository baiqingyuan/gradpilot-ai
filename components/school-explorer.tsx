'use client';
import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {loadSupervisorCoverage,loadSupervisors,mergeSupervisors,type Person} from '@/lib/supervisor-data';
import {loadCatalog} from '@/lib/catalog-cache';
import FacultyCoveragePanel from '@/components/faculty-coverage-panel';
import type {FacultyCoverage} from '@/lib/faculty-coverage';
import {facultyFreshnessWarning} from '@/lib/faculty-freshness';
import {formatDate} from '@/lib/format-date';
import PersonSummary from '@/components/person-summary';
import ChoiceSelect from '@/components/choice-select';
import {deadlineMayHavePassed,deadlineNoteBeside,schoolDisplayName,schoolSearchTerms,type Program} from '@/lib/program';
import {clampPage} from '@/lib/page-window';
import {FactText,Parenthetical,TitleName} from '@/components/reading-marks';
import {compareInstitutions} from '@/lib/institution-priority';
import {institutionSources,institutionSourceSchools} from '@/lib/institution-insights';
import {directoryStatusLabel,facultyDirectories,type FacultyDirectory} from '@/lib/faculty-directories';
import {coverageKind,coverageMatches,institutionResolver,summarizeInstitutionCoverage} from '@/lib/institution-coverage';
import {coverageBrief,CoverageDetailSummary} from '@/components/institution-coverage-summary';
import {catalogIsFocused,catalogSchoolHeading,focusedCatalogIncludes,type SchoolBrowse} from '@/lib/school-browse';
import {mentors} from '@/lib/people';
import {Collapse,StaggerItem,ViewPane} from '@/components/motion-ui';
import {scrollPageTop} from '@/lib/motion';
import SearchField from '@/components/search-field';
import ScopeNote from '@/components/scope-note';

type School={id:string;name:string;country:string;subregion:string;city:string;aliases:string[];website:string;tags:string[];source:'moe-2026'|'moe-history'|'ror';ror?:string};
const norm=(s:string)=>s.trim().toLocaleLowerCase().replace(/\s+/g,' ');
const cnAlias=(s:School)=>catalogSchoolHeading(s.name,schoolDisplayName(s.name),s.aliases);
const sourceLink=(s:School)=>s.source==='ror'?s.ror||'https://ror.org/':s.source==='moe-history'?(s.tags.some(x=>x.startsWith('985'))?'https://www.moe.gov.cn/srcsite/A22/s7065/200612/t20061206_128833.html':'https://www.moe.gov.cn/srcsite/A22/s7065/200512/t20051223_82762.html'):'https://www.moe.gov.cn/jyb_xxgk/s5743/s5744/202606/t20260618_1441074.html';
const sourceLabel=(s:School)=>s.source==='ror'?'ROR 教育类机构记录':s.source==='moe-history'?'历史名单待关联':'教育部 2026 普通高校名单';
const officialSchools=[...institutionSourceSchools,...facultyDirectories.map(directory=>directory.school)];
const coverageOptions=[
 {value:'全部',label:'全部覆盖状态'},
 {value:'both',label:'有项目和师资'},
 {value:'programmes',label:'有项目'},
 {value:'researchers',label:'有师资'},
 {value:'sources',label:'只有院系官网入口'},
 {value:'directory',label:'仅院校目录'},
];
function placeOf(s:School){return [s.country,s.subregion,s.city&&s.city!==s.subregion?s.city:''].filter(Boolean).join(' · ')}

export default function SchoolExplorer({programs,programStatus,onRetryPrograms,onProgram,onSchoolPrograms,onSchoolMentors,browse,onBrowse}:{
 programs:Program[];
 programStatus:string;
 onRetryPrograms:()=>void;
 onProgram:(id:string)=>void;
 onSchoolPrograms?:(school:string)=>void;
 onSchoolMentors?:(school:string)=>void;
 browse:SchoolBrowse;
 onBrowse:(next:SchoolBrowse)=>void;
}){
 const [data,Data]=useState<School[]>([]),[status,Status]=useState('loading'),[reload,Reload]=useState(0),[automatic,Automatic]=useState<Person[]>([]),[peopleStatus,PeopleStatus]=useState('idle'),[showAllPeople,ShowAllPeople]=useState(false),[warningSchools,WarningSchools]=useState<string[]>([]);
 const [facultyCoverage,SetFacultyCoverage]=useState<FacultyCoverage[]>([]);
 const [coverageStatus,SetCoverageStatus]=useState('loading');
 const [facultyDatabase,SetFacultyDatabase]=useState('');
 const [jump,Jump]=useState('');
 const [reloadCoverage,ReloadCoverage]=useState(0);
 const [missingId,SetMissingId]=useState(false);
 const [filtersOpen,SetFiltersOpen]=useState(false);
 const coverageRequest=useRef(0);
 useEffect(()=>{
  if(browse.q.trim()||browse.country!=='全部'||browse.province!=='全部'||browse.tag!=='全部'||browse.coverage!=='全部')SetFiltersOpen(true);
 },[browse.q,browse.country,browse.province,browse.tag,browse.coverage]);
 const programsReady=programStatus==='connected'||programStatus==='partial'||programStatus==='snapshot';
 const facultyReady=coverageStatus==='connected'||coverageStatus==='partial';
 const coverageReady=programsReady&&facultyReady;
 useEffect(()=>{
  let active=true;
  const request=++coverageRequest.current;
  SetCoverageStatus('loading');
  loadSupervisorCoverage().then(result=>{
   if(active&&coverageRequest.current===request){SetFacultyCoverage(result.coverage);SetCoverageStatus(result.status);SetFacultyDatabase(result.database)}
  }).catch(()=>{if(active&&coverageRequest.current===request)SetCoverageStatus('unavailable')});
  return()=>{active=false};
 },[reloadCoverage]);
 useEffect(()=>{let active=true;Status('loading');loadCatalog().then(v=>{if(active){Data(v as School[]);Status('ready')}}).catch(()=>{if(active)Status('error')});return ()=>{active=false}},[reload]);
 const selected=browse.id?data.find(school=>school.id===browse.id)||null:null;
 useEffect(()=>{if(!selected)return;let active=true;PeopleStatus('loading');ShowAllPeople(false);loadSupervisors().then(result=>{if(active){Automatic(result.people);PeopleStatus(result.status);WarningSchools(result.warningSchools);coverageRequest.current++;SetFacultyCoverage(result.coverage);SetCoverageStatus(result.status);SetFacultyDatabase(result.database)}}).catch(()=>{if(active)PeopleStatus('unavailable')});return()=>{active=false}},[selected]);
 const countries=useMemo(()=>{const preferred=['中国内地','美国','英国','澳大利亚','中国香港','新加坡'];return Array.from(new Set(data.map(s=>s.country).filter(Boolean))).sort((a,b)=>{const ai=preferred.indexOf(a),bi=preferred.indexOf(b);return (ai<0?99:ai)-(bi<0?99:bi)||a.localeCompare(b,'zh-CN')})},[data]);
 const provinces=useMemo(()=>browse.country==='全部'?[]:Array.from(new Set(data.filter(s=>s.country===browse.country).map(s=>s.subregion).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'zh-CN')),[data,browse.country]);
 const orderedData=useMemo(()=>[...data].sort(compareInstitutions),[data]);
 const resolve=useMemo(()=>institutionResolver(data),[data]);
 const coverage=useMemo(()=>summarizeInstitutionCoverage(resolve,programsReady?programs:[],facultyReady?facultyCoverage:[],mentors,officialSchools),[resolve,programs,programsReady,facultyCoverage,facultyReady]);
 const matchingSchools=useMemo(()=>{
  const n=norm(browse.q);
  return orderedData.filter(s=>(browse.country==='全部'||s.country===browse.country)&&(browse.province==='全部'||s.subregion===browse.province)
   &&(browse.tag==='全部'||s.tags.some(t=>t.startsWith(browse.tag)))&&(!n||[...schoolSearchTerms(s.name,s.aliases),s.city,s.subregion].some(x=>norm(x).includes(n))));
 },[orderedData,browse.q,browse.country,browse.province,browse.tag]);
 const focused=catalogIsFocused(browse);
 const schools=useMemo(()=>{
  const matched=coverageReady?matchingSchools.filter(s=>coverageMatches(coverage.get(s.id),browse.coverage)):matchingSchools;
  if(!focused)return matched;
  if(!coverageReady)return [];
  return matched.filter(s=>focusedCatalogIncludes(coverageKind(coverage.get(s.id))));
 },[matchingSchools,coverageReady,coverage,browse.coverage,focused]);
 const selectedCoverage=selected?coverage.get(selected.id):undefined;
 const entries=selectedCoverage?.programmes??[];
 const people=selected?mergeSupervisors(automatic).filter(person=>resolve(person.school)===selected.id):[];
 const official=selected?Array.from(new Map([
  ...institutionSourceSchools.filter(name=>resolve(name)===selected.id).flatMap(institutionSources),
  ...facultyDirectories.filter(directory=>resolve(directory.school)===selected.id),
 ].map(link=>[link.url,link])).values()):[];
 const researchDirections=Array.from(new Set(entries.flatMap(p=>[p.direction,...(p.directions||[]).map(d=>d.name)]).filter(Boolean)));
 const pageSize=40,total=Math.max(1,Math.ceil(schools.length/pageSize)),current=clampPage(browse.page,schools.length,pageSize);
 function openSchool(school:School){onBrowse({...browse,id:school.id});scrollPageTop()}
 useEffect(()=>{
  if(status!=='ready')return;
  if(focused&&!coverageReady)return;
  if(browse.id&&data.length&&!data.some(school=>school.id===browse.id)){SetMissingId(true);onBrowse({...browse,id:''});return}
  if(schools.length&&current!==browse.page)onBrowse({...browse,page:current});
 },[status,focused,coverageReady,browse,data,schools.length,current,onBrowse]);
 let pane:ReactNode=null;
 if(selected){
  const zh=cnAlias(selected);
  const heading=zh||selected.name;
  const visiblePeople=people.slice(0,showAllPeople?people.length:6);
  const peopleWarnings=visiblePeople.map(person=>facultyFreshnessWarning(person.checked,person.automatic));
  const peopleWarning=Array.from(new Set(peopleWarnings.filter((warning):warning is string=>!!warning)));
  const sharedPeopleWarning=peopleWarning.length===1&&peopleWarnings.every(warning=>warning===peopleWarning[0])?peopleWarning[0]:null;
  const peopleBody=people.length?<>
   <p className="muted">已收录 {people.length} 条资料，可能跨单位重复，覆盖不完整。职称能确定时显示中文，原文在「更多官网标注」里。</p>
   {sharedPeopleWarning&&<p className="status-line" role="status">{sharedPeopleWarning}</p>}
   <ul className="entry-list">{visiblePeople.map((person,index)=><StaggerItem key={person.id} index={index}><PersonSummary person={person} showWarning={!sharedPeopleWarning}/></StaggerItem>)}</ul>
   {people.length>6&&<button className="text-link" onClick={()=>ShowAllPeople(!showAllPeople)}>{showAllPeople?'收起':`查看全部 ${people.length} 条`}</button>}
  </>:peopleStatus!=='loading'?<p className="muted">还没有收录相关研究者，请查阅院系官网。</p>:null;
  pane=<div>
   <button className="text-link back-link" onClick={()=>{onBrowse({...browse,id:''});scrollPageTop()}}>返回院校列表</button>
   <header className="detail-hero">
    <h1>{heading}</h1>
    {heading!==selected.name&&<p className="name-note">校名原文：{selected.name}</p>}
    {!zh&&!/[\u4e00-\u9fff]/.test(selected.name)&&<p className="name-note">尚无已核对的中文校名，保留原文。</p>}
    <p>{placeOf(selected)}</p>
    {!!selected.tags.length&&<p className="index-meta">{selected.tags.join(' · ')}</p>}
   </header>
   <div className="detail-stack">
    <section>
     <h2>院校概览</h2>
     <dl className="fact-list">
      <div><dt>国家或地区</dt><dd>{selected.country}</dd></div>
      <div><dt>省份或地区</dt><dd>{selected.subregion||'暂无'}</dd></div>
      <div><dt>已收录项目</dt><dd>{programsReady?`${entries.length} 个`:'待确认'}</dd></div>
     </dl>
     <p className="muted">{selected.source==='moe-history'?'历史名单名称尚未与现行院校记录关联，请核对学校更名或校区。':selected.source==='ror'?'ROR 教育类机构记录可能包括院系或研究机构；并非招生资质证明。':'教育部公布的普通本科高校名单记录，不代表研究生招生项目或接收资格。'}</p>
     {selected.website&&/^https?:\/\//i.test(selected.website)&&<a className="text-link" href={selected.website} target="_blank" rel="noopener noreferrer">目录提供的网站</a>}
     <p className="entry-actions">{onSchoolPrograms&&<button className="text-link" onClick={()=>onSchoolPrograms(selected.name)}>在项目列表中查找该校</button>}{onSchoolMentors&&<button className="text-link" onClick={()=>onSchoolMentors(selected.name)}>查看该校已收录名录</button>}</p>
    </section>
    <section>
     <h2>官方信息入口</h2>
     {official.length?<ul className="entry-list">{official.map(link=><li key={link.url}>
      <a className="text-link" href={link.url} target="_blank" rel="noopener noreferrer">{link.title}</a>
      <span className="index-meta">入口检查：{link.checked}。内容可能变化。</span>
      {('listing' in link||'gap' in link)&&directoryStatusLabel(link as FacultyDirectory)&&<span>{directoryStatusLabel(link as FacultyDirectory)}</span>}
      {'scope' in link&&typeof link.scope==='string'&&<span>{link.scope}</span>}
     </li>)}</ul>:<p className="muted">尚未收录该校的招生和师资专门入口，请通过学校官网查找。</p>}
    </section>
    <CoverageDetailSummary row={selectedCoverage} programmesReady={programsReady} facultyReady={facultyReady} facultyLoading={coverageStatus==='loading'}/>
    <section>
     <h2>申请与费用</h2>
     {entries.length?<>
      <p className="muted">以下仅汇总已收录项目，申请条件和费用请以项目官网为准。</p>
      <ul className="entry-list">{entries.map((p,index)=><StaggerItem key={p.id} index={index}>
       <b><TitleName name={p.name}/></b>
       <span>截止：{p.deadline||'待核实'}<Parenthetical text={deadlineNoteBeside(p.intake,p.deadlineNote)}/></span>
       {deadlineMayHavePassed(p.deadline)&&<span className="status-line is-alert">申请截止 {p.deadline} 可能已过，请对照官网是否有新一轮申请。</span>}
       <span>费用：<FactText text={p.cost||'待核实'}/></span>
       <button className="text-link" onClick={()=>onProgram(p.id)}>查看项目详情</button>
      </StaggerItem>)}</ul>
     </>:<p className="muted">{programStatus==='loading'?'正在读取项目资料…':programsReady?'尚无该校的项目资料。可从官网查看具体学院和项目。':'项目资料暂不可用，请查阅官网。'}</p>}
    </section>
    <section>
     <h2>研究方向</h2>
     {researchDirections.length?<>
      <p className="muted">展示部分已收录目录方向，完整方向请进入项目详情并核对官网。</p>
      <p>{researchDirections.slice(0,20).join('、')}</p>
     </>:<p className="muted">尚未收录研究方向。</p>}
    </section>
    <section>
     <h2>相关研究者</h2>
     {warningSchools.some(school=>resolve(school)===selected.id)&&<p role="status">部分较新资料未通过检查，正在展示其他可用资料，请核对官网。</p>}
     {peopleStatus==='loading'&&<p role="status">正在读取研究者资料…</p>}
     {peopleStatus==='unavailable'&&<p>自动资料暂时无法读取，以下为可用的人工整理资料。</p>}
     {peopleBody}
     <p className="muted">自动提取信息可能过期或遗漏；导师招生状态与项目指导资格须单独核实。</p>
    </section>
    {!!selectedCoverage?.faculty.length&&<FacultyCoveragePanel sources={selectedCoverage.faculty} school="全部" status={coverageStatus}/>}
    <section>
     <h2>资料来源与时效</h2>
     <p className="muted">{sourceLabel(selected)}。{selected.source==='ror'?'数据快照 2026-10-20':'本科院校名单截至 2026-06-17，历史标签按对应年份'}。目录并非实时；官网地址、办学状态及招生资格均须重新核实。</p>
     <p className="entry-actions">
      <a className="text-link" href={sourceLink(selected)} target="_blank" rel="noopener noreferrer">查看目录来源</a>
      {selected.tags.some(t=>t.startsWith('985'))&&<a className="text-link" href="https://www.moe.gov.cn/srcsite/A22/s7065/200612/t20061206_128833.html" target="_blank" rel="noopener noreferrer">985 历史名单</a>}
      {selected.tags.some(t=>t.includes('2005名单'))&&<a className="text-link" href="https://www.moe.gov.cn/srcsite/A22/s7065/200512/t20051223_82762.html" target="_blank" rel="noopener noreferrer">211 历史名单</a>}
      {selected.tags.some(t=>t.includes('政府参考'))&&<a className="text-link" href="https://www.jiashan.gov.cn/module/download/downfile.jsp?classid=0&filename=c51e18acf97b451dbac12c7f1f00c4fc.pdf" target="_blank" rel="noopener noreferrer">211 政府参考名单</a>}
     </p>
     <ul className="entry-list">{entries.map((p,index)=><StaggerItem key={p.id} index={index}>
      <b>{p.name}{p.isDemo?' · 演示':p.sourceKind==='catalogue_snapshot'?' · 官网目录提取':' · 官网资料'}</b>
      {p.isDemo?<span>虚构示例，无真实来源。</span>:<>
       <span>{p.sourceKind==='catalogue_snapshot'?'官网目录提取':'人工核验'}：{p.verifiedAt?formatDate(p.verifiedAt):'日期待核实'}。资料并非实时。</span>
       <span className="entry-actions">{p.deadlineUrl&&<a href={p.deadlineUrl} target="_blank" rel="noopener noreferrer">申请官网</a>}{p.costUrl&&<a href={p.costUrl} target="_blank" rel="noopener noreferrer">费用来源</a>}</span>
      </>}
     </StaggerItem>)}</ul>
    </section>
   </div>
  </div>;
 } else {
 const visible=schools.slice((current-1)*pageSize,current*pageSize);
 const listBody=schools.length>0?<div>
  <p className="result-count">第 {current} / {total} 页</p>
  <ul className="index-list">{visible.map((s,index)=>{
   const zh=cnAlias(s);const heading=zh||s.name;
   return <StaggerItem key={s.id} index={index}><button className="index-row" onClick={()=>openSchool(s)}>
    <span><span className="index-title">{heading}</span>{heading!==s.name&&<span className="name-note">校名原文：{s.name}</span>}{!zh&&!/[\u4e00-\u9fff]/.test(s.name)&&<span className="name-note">尚无已核对的中文校名，保留原文。</span>}</span>
    <span className="index-meta">{placeOf(s)}{s.tags.length?` · ${s.tags.join(' · ')}`:''} · {sourceLabel(s)}</span>
    <span className="index-aside">{coverageBrief(coverage.get(s.id),programsReady,facultyReady)}</span>
   </button></StaggerItem>;
  })}</ul>
  <div className="pager">
   <button className="line-btn" disabled={current===1} onClick={()=>{onBrowse({...browse,page:current-1});scrollPageTop()}}>上一页</button>
   <span>第 {current} 页，共 {total} 页</span>
   <button className="line-btn" disabled={current>=total} onClick={()=>{onBrowse({...browse,page:current+1});scrollPageTop()}}>下一页</button>
   {total>3&&<form onSubmit={e=>{e.preventDefault();const n=Number(jump);if(Number.isInteger(n)&&n>=1&&n<=total){onBrowse({...browse,page:n});scrollPageTop()}}}><label>转到第 <input aria-label="页码" inputMode="numeric" value={jump} onChange={e=>Jump(e.target.value)} /> 页</label><button className="text-link">前往</button></form>}
  </div>
 </div>:null;
 pane=<div>
  <div className="page-intro"><h1>院校搜索</h1><p className="page-lead">先看已有资料的学校。输入名称后会到完整目录里查找。</p></div>
  <ScopeNote>
   <p>默认只列出已经有项目、师资或院系入口的学校。排序按清北、华五、C9、历史 985 和 211，不是学术排名。历史名单不完整，未标记不等于双非。</p>
   <p>中国内地为教育部 2026 年普通本科高校名单。其他地区为 ROR 教育类机构快照，可能包含院系或其他教育机构，不能保证覆盖完整或当前具招生资格。985、211 来自历史名单与政府参考资料，不代表现行政策或招生资格。</p>
  </ScopeNote>
  <div className="filter-bar">
   <SearchField label="搜索院校" placeholder="搜索院校名称、别名或城市" value={browse.q} onChange={q=>{onBrowse({...browse,q,page:1,id:''});if(q.trim())SetFiltersOpen(true)}}/>
  </div>
  <div className="fold filters"><button type="button" className="fold-summary" aria-expanded={filtersOpen} aria-controls="school-filters" onClick={()=>SetFiltersOpen(!filtersOpen)}>筛选条件</button><Collapse open={filtersOpen} id="school-filters"><div className="filter-bar">
   <ChoiceSelect label="选择国家或地区" value={browse.country} onChange={v=>{onBrowse({...browse,country:v,province:'全部',page:1,id:''});SetFiltersOpen(true)}} options={[{value:'全部',label:'全部国家或地区'},...countries.map(x=>({value:x,label:x}))]}/>
   <ChoiceSelect label="选择省份或地区" disabled={browse.country==='全部'} value={browse.province} onChange={v=>{onBrowse({...browse,province:v,page:1,id:''});SetFiltersOpen(true)}} options={[{value:'全部',label:browse.country==='全部'?'请先选择国家或地区':'全部省份或地区'},...provinces.map(x=>({value:x,label:x}))]}/>
   <ChoiceSelect label="筛选资料覆盖" disabled={!coverageReady} value={coverageReady?browse.coverage:'全部'} onChange={v=>{onBrowse({...browse,coverage:v,page:1,id:''});SetFiltersOpen(true)}} options={coverageOptions}/>
   <ChoiceSelect label="选择高校历史标签" value={browse.tag} onChange={v=>{onBrowse({...browse,tag:v,page:1,id:''});SetFiltersOpen(true)}} options={[{value:'全部',label:'全部历史标签'},{value:'985',label:'985（2006 名单）'},{value:'211',label:'211（历史名单）'}]}/>
  </div></Collapse></div>
  {missingId&&<p role="status">这条链接里的学校不在当前目录，已回到列表。</p>}
  {status==='ready'&&<div className="result-count" role="status">
   {focused&&!coverageReady&&<p>{programStatus==='loading'||coverageStatus==='loading'?'正在整理已有资料的学校…':'覆盖状态暂时不可用。可以搜索学校名称，或查看完整目录。'}</p>}
   {focused&&coverageReady&&<p>已有资料的学校 {schools.length} 所。完整目录 {data.length} 所，默认不逐页展开。</p>}
   {!focused&&<p>当前 {schools.length} 所{browse.q.trim()?'，在完整目录中查找':''}。完整目录共 {data.length} 所。</p>}
   {programStatus==='partial'&&<p>数据库暂时连不上，项目数量按随网站发布的快照计算。</p>}
   {facultyDatabase==='unreachable'&&<p>数据库暂时连不上，师资数量按随网站发布的快照计算。</p>}
   {coverageStatus==='unavailable'&&<button className="text-link" onClick={()=>ReloadCoverage(n=>n+1)}>重试读取师资覆盖</button>}
   {programStatus==='error'&&<button className="text-link" onClick={onRetryPrograms}>重试读取项目资料</button>}
  </div>}
  <p className="entry-actions">{focused?<button className="text-link" onClick={()=>onBrowse({...browse,catalog:'all',page:1,id:''})}>查看完整目录</button>:browse.catalog==='all'?<button className="text-link" onClick={()=>onBrowse({...browse,catalog:'focused',page:1,id:''})}>只看已有资料的学校</button>:null}</p>
  {status==='loading'&&<p role="status">正在加载院校目录…</p>}
  {status==='error'&&<p role="alert">院校目录加载失败，请检查网络或使用较新的浏览器。 <button className="text-link" onClick={()=>Reload(reload+1)}>重试</button></p>}
  {status==='ready'&&schools.length===0&&!(focused&&!coverageReady)&&<p className="empty" role="status">没有匹配的院校。可以更换关键词，或查看完整目录。</p>}
  {listBody}
 </div>;
 }
 return <ViewPane id={selected?`school-${selected.id}`:'school-list'}>{pane}</ViewPane>;
}
