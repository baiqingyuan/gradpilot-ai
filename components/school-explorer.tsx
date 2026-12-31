'use client';
import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {loadSupervisorCoverage,loadSupervisors,mergeSupervisors,type Person} from '@/lib/supervisor-data';
import {loadCatalog} from '@/lib/catalog-cache';
import FacultyCoveragePanel from '@/components/faculty-coverage-panel';
import type {FacultyCoverage} from '@/lib/faculty-coverage';
import {facultyFreshnessWarning} from '@/lib/faculty-freshness';
import PersonSummary from '@/components/person-summary';
import ChoiceSelect from '@/components/choice-select';
import {deadlineMayHavePassed,deadlineNoteBeside,schoolDisplayName,schoolSearchTerms,type Program} from '@/lib/program';
import {clampPage} from '@/lib/page-window';
import {FactText,Parenthetical,TitleName} from '@/components/reading-marks';
import {institutionSources,institutionSourceSchools} from '@/lib/institution-insights';
import {radarSources} from '@/lib/radar';
import {radarSourcesForSchool} from '@/lib/radar-school';
import {directoryStatusLabel,facultyDirectories,type FacultyDirectory} from '@/lib/faculty-directories';
import {coverageKind,coverageMatches,institutionResolver,summarizeInstitutionCoverage} from '@/lib/institution-coverage';
import {CoverageDetailSummary} from '@/components/institution-coverage-summary';
import {catalogIsFocused,catalogSchoolHeading,focusedCatalogIncludes,schoolLightFilters,type SchoolBrowse} from '@/lib/school-browse';
import {compareSchoolsForList,matchesSchoolLight,schoolHasSubstance,schoolLightCounts,schoolLightLabels,schoolListPlaceText,schoolMentorCount,schoolProgrammeCount} from '@/lib/school-list';
import {mentors} from '@/lib/people';
import {defaultSchoolSection,schoolDetailStats,schoolSectionLabels,schoolSections,schoolTagBadges,type SchoolSection} from '@/lib/school-sections';
import {ChoiceInk,Collapse,StaggerItem,ViewPane} from '@/components/motion-ui';
import {scrollPageTop} from '@/lib/motion';
import SearchField from '@/components/search-field';
import FoldList from '@/components/fold-list';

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
 const [data,Data]=useState<School[]>([]),[status,Status]=useState('loading'),[reload,Reload]=useState(0),[automatic,Automatic]=useState<Person[]>([]),[peopleStatus,PeopleStatus]=useState('idle'),[warningSchools,WarningSchools]=useState<string[]>([]);
 const [facultyCoverage,SetFacultyCoverage]=useState<FacultyCoverage[]>([]);
 const [coverageStatus,SetCoverageStatus]=useState('loading');
 const [facultyDatabase,SetFacultyDatabase]=useState('');
 const [jump,Jump]=useState('');
 const [reloadCoverage,ReloadCoverage]=useState(0);
 const [missingId,SetMissingId]=useState(false);
 const [filtersOpen,SetFiltersOpen]=useState(false);
 const [section,SetSection]=useState<SchoolSection>('programmes');
 const coverageRequest=useRef(0);
 useEffect(()=>{
  if(browse.q.trim()||browse.country!=='全部'||browse.province!=='全部'||browse.tag!=='全部'||browse.coverage!=='全部')SetFiltersOpen(true);
 },[browse.q,browse.country,browse.province,browse.tag,browse.coverage]);
 const programsReady=programStatus==='connected'||programStatus==='partial'||programStatus==='snapshot';
 const facultyReady=coverageStatus==='connected'||coverageStatus==='partial';
 const peopleReady=peopleStatus==='connected'||peopleStatus==='partial';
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
 useEffect(()=>{
  let active=true;
  PeopleStatus('loading');
  loadSupervisors().then(result=>{
   if(!active)return;
   Automatic(result.people);PeopleStatus(result.status);WarningSchools(result.warningSchools);
   coverageRequest.current++;
   SetFacultyCoverage(result.coverage);SetCoverageStatus(result.status);SetFacultyDatabase(result.database);
  }).catch(()=>{if(active)PeopleStatus('unavailable')});
  return()=>{active=false};
 },[reloadCoverage]);
 useEffect(()=>{let active=true;Status('loading');loadCatalog().then(v=>{if(active){Data(v as School[]);Status('ready')}}).catch(()=>{if(active)Status('error')});return ()=>{active=false}},[reload]);
 const selected=browse.id?data.find(school=>school.id===browse.id)||null:null;
 const countries=useMemo(()=>{const preferred=['中国内地','美国','英国','澳大利亚','中国香港','新加坡'];return Array.from(new Set(data.map(s=>s.country).filter(Boolean))).sort((a,b)=>{const ai=preferred.indexOf(a),bi=preferred.indexOf(b);return (ai<0?99:ai)-(bi<0?99:bi)||a.localeCompare(b,'zh-CN')})},[data]);
 const provinces=useMemo(()=>browse.country==='全部'?[]:Array.from(new Set(data.filter(s=>s.country===browse.country).map(s=>s.subregion).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'zh-CN')),[data,browse.country]);
 const resolve=useMemo(()=>institutionResolver(data),[data]);
 const coverage=useMemo(()=>summarizeInstitutionCoverage(resolve,programsReady?programs:[],facultyReady?facultyCoverage:[],mentors,officialSchools),[resolve,programs,programsReady,facultyCoverage,facultyReady]);
 const mergedPeople=useMemo(()=>mergeSupervisors(automatic),[automatic]);
 const mentorCounts=useMemo(()=>{
  const counts=new Map<string,number>();
  if(!peopleReady)return counts;
  for(const person of mergedPeople){
   const id=resolve(person.school);
   if(!id)continue;
   counts.set(id,(counts.get(id)||0)+1);
  }
  return counts;
 },[mergedPeople,peopleReady,resolve]);
 const matchingSchools=useMemo(()=>{
  const n=norm(browse.q);
  return data.filter(s=>(browse.country==='全部'||s.country===browse.country)&&(browse.province==='全部'||s.subregion===browse.province)
   &&(browse.tag==='全部'||s.tags.some(t=>t.startsWith(browse.tag)))&&(!n||[...schoolSearchTerms(s.name,s.aliases),s.city,s.subregion].some(x=>norm(x).includes(n))));
 },[data,browse.q,browse.country,browse.province,browse.tag]);
 const focused=catalogIsFocused(browse);
 const countedSchools=useMemo(()=>matchingSchools.map(school=>{
  const row=coverage.get(school.id);
  const programmes=schoolProgrammeCount(row);
  const mentors=schoolMentorCount(mentorCounts.get(school.id),row,peopleReady);
  return {school,programmes,mentors,substance:schoolHasSubstance(programmes,mentors)};
 }),[matchingSchools,coverage,mentorCounts,peopleReady]);
 const lightBase=useMemo(()=>{
  const matched=coverageReady?countedSchools.filter(item=>coverageMatches(coverage.get(item.school.id),browse.coverage)):countedSchools;
  if(!focused)return matched;
  if(!coverageReady)return [];
  return matched.filter(item=>focusedCatalogIncludes(coverageKind(coverage.get(item.school.id))));
 },[countedSchools,coverageReady,coverage,browse.coverage,focused]);
 const lightCounts=useMemo(()=>schoolLightCounts(lightBase),[lightBase]);
 const schools=useMemo(()=>{
  const filtered=coverageReady||browse.light==='全部'?lightBase.filter(item=>matchesSchoolLight(browse.light,item.programmes,item.mentors)):lightBase;
  return [...filtered].sort((a,b)=>compareSchoolsForList(a.school,b.school,a.substance,b.substance)).map(item=>item.school);
 },[lightBase,coverageReady,browse.light]);
 const selectedCoverage=selected?coverage.get(selected.id):undefined;
 const entries=selectedCoverage?.programmes??[];
 const people=selected?mergedPeople.filter(person=>resolve(person.school)===selected.id):[];
 const official=selected?Array.from(new Map([
  ...institutionSourceSchools.filter(name=>resolve(name)===selected.id).flatMap(institutionSources),
  ...facultyDirectories.filter(directory=>resolve(directory.school)===selected.id),
 ].map(link=>[link.url,link])).values()):[];
 const radarRows=selected?radarSourcesForSchool(radarSources,selected.name,resolve):[];
 const researchDirections=Array.from(new Set(entries.flatMap(p=>[p.direction,...(p.directions||[]).map(d=>d.name)]).filter(Boolean)));
 const officialCount=official.length+(selected?.website&&/^https?:\/\//i.test(selected.website)?1:0);
 const mentorCount=selected?(peopleReady?people.length:schoolMentorCount(mentorCounts.get(selected.id),selectedCoverage,peopleReady)):0;
 const pageSize=40,total=Math.max(1,Math.ceil(schools.length/pageSize)),current=clampPage(browse.page,schools.length,pageSize);
 function openSchool(school:School){onBrowse({...browse,id:school.id});scrollPageTop()}
 useEffect(()=>{
  if(status!=='ready')return;
  if(focused&&!coverageReady)return;
  if(browse.id&&data.length&&!data.some(school=>school.id===browse.id)){SetMissingId(true);onBrowse({...browse,id:''});return}
  if(schools.length&&current!==browse.page)onBrowse({...browse,page:current});
 },[status,focused,coverageReady,browse,data,schools.length,current,onBrowse]);
 const sectionReady=programsReady&&peopleReady&&coverageReady;
 useEffect(()=>{
  if(!selected||!sectionReady)return;
  SetSection(defaultSchoolSection({programmes:entries.length,mentors:mentorCount,official:officialCount,radar:radarRows.length}));
 },[selected?.id,sectionReady]);
 let pane:ReactNode=null;
 if(selected){
  const zh=cnAlias(selected);
  const heading=zh||selected.name;
  const peopleWarnings=people.map(person=>facultyFreshnessWarning(person.checked,person.automatic));
  const peopleWarning=Array.from(new Set(peopleWarnings.filter((warning):warning is string=>!!warning)));
  const sharedPeopleWarning=peopleWarning.length===1&&peopleWarnings.every(warning=>warning===peopleWarning[0])?peopleWarning[0]:null;
  const peopleBody=people.length?<>
   {sharedPeopleWarning&&<p className="status-line" role="status">{sharedPeopleWarning}</p>}
   <FoldList key={`people-${selected.id}`} className="mentor-grid" items={people} renderItem={(person,index)=><StaggerItem key={person.id} index={index} className="mentor-card"><PersonSummary person={person} showWarning={!sharedPeopleWarning}/></StaggerItem>}/>
  </>:peopleStatus!=='loading'?<p className="muted">尚未收录该校导师。</p>:null;
  const badges=schoolTagBadges(selected.tags);
  const sectionCounts:Record<SchoolSection,number>={programmes:entries.length,mentors:mentorCount,official:officialCount,radar:radarRows.length,overview:researchDirections.length};
  pane=<div>
   <button className="text-link back-link" onClick={()=>{onBrowse({...browse,id:''});scrollPageTop()}}>返回院校列表</button>
   <header className="detail-hero school-hero">
    <h1>{heading}</h1>
    {heading!==selected.name&&<p className="name-note">{selected.name}</p>}
    {!zh&&!/[\u4e00-\u9fff]/.test(selected.name)&&<p className="name-note">尚无已核对的中文校名，保留原文。</p>}
    <p className="index-meta">{placeOf(selected)}</p>
    {!!badges.length&&<p className="school-badges">{badges.map(badge=><span className="school-badge pill" key={badge}>{badge}</span>)}</p>}
    <p className="school-stats">{schoolDetailStats(entries.length,mentorCount,officialCount)}</p>
   </header>
   <div className="choice-row school-tabs" role="tablist" aria-label="院校资料板块">
    {schoolSections.map(id=><button key={id} type="button" role="tab" aria-selected={section===id} className={section===id?'selected':''} onClick={()=>SetSection(id)}>{schoolSectionLabels[id]}<span className="choice-count">{sectionCounts[id]}</span>{section===id&&<ChoiceInk id="school-section-ink"/>}</button>)}
   </div>
   <div className="detail-stack">
    {section==='programmes'&&<section>
     {entries.length?<FoldList key={`programmes-${selected.id}`} className="program-grid" items={entries} renderItem={(p,index)=><StaggerItem key={p.id} index={index} className="program-card">
       <h2 className="entry-title"><TitleName name={p.name}/></h2>
       <p className="card-deadline">截止 <span className="num date-keep">{p.deadline||'待核实'}</span><Parenthetical text={deadlineNoteBeside(p.intake,p.deadlineNote)}/></p>
       {deadlineMayHavePassed(p.deadline)&&<p className="status-line is-alert">申请截止 {p.deadline} 可能已过，请对照官网是否有新一轮申请。</p>}
       <p className="fact-line">费用：<FactText text={p.cost||'待核实'}/></p>
       <p className="entry-actions card-actions"><button className="pill-btn" onClick={()=>onProgram(p.id)}>查看详情</button></p>
      </StaggerItem>}/>:<p className="muted">{programStatus==='loading'?'正在读取项目资料…':programsReady?'尚未收录该校项目。':'项目资料暂不可用。'}</p>}
     {onSchoolPrograms&&<p className="entry-actions"><button className="pill-btn" onClick={()=>onSchoolPrograms(selected.name)}>在项目列表中查找该校</button></p>}
    </section>}
    {section==='mentors'&&<section>
     {warningSchools.some(school=>resolve(school)===selected.id)&&<p role="status">部分较新资料未通过检查，正在展示其他可用资料。</p>}
     {peopleStatus==='loading'&&<p role="status">正在读取研究者资料…</p>}
     {peopleStatus==='unavailable'&&<p>自动资料暂时无法读取，以下为可用的人工整理资料。</p>}
     {peopleBody}
     {onSchoolMentors&&<p className="entry-actions"><button className="pill-btn" onClick={()=>onSchoolMentors(selected.name)}>查看该校已收录名录</button></p>}
    </section>}
    {section==='official'&&<section>
     {selected.website&&/^https?:\/\//i.test(selected.website)&&<p className="entry-actions"><a className="pill-btn" href={selected.website} target="_blank" rel="noopener noreferrer">学校网站</a></p>}
     {official.length?<FoldList key={`official-${selected.id}`} className="official-grid" items={official} renderItem={link=><li key={link.url} className="official-card">
      <h3>{link.title}</h3>
      <p className="index-meta">检查于 {link.checked}</p>
      {('listing' in link||'gap' in link)&&directoryStatusLabel(link as FacultyDirectory)&&<p className="card-pills"><span className="pill">{directoryStatusLabel(link as FacultyDirectory)}</span></p>}
      <p className="entry-actions card-actions"><a className="pill-btn" href={link.url} target="_blank" rel="noopener noreferrer">访问官网</a></p>
     </li>}/>:<p className="muted">尚未收录该校专门入口。</p>}
    </section>}
    {section==='radar'&&<section>
     {radarRows.length?<FoldList key={`radar-${selected.id}`} className="radar-grid" items={radarRows} renderItem={source=><li key={source.id} className="radar-card">
      <h3>{source.title}</h3>
      <p className="card-pills"><span className="pill">{source.kind}</span><span className="pill">核验于 {source.verified}</span></p>
      <p className="entry-actions card-actions"><a className="pill-btn" href={source.url} target="_blank" rel="noopener noreferrer">访问官网</a></p>
     </li>}/>:<p className="muted">尚未收录该校雷达来源。</p>}
    </section>}
    {section==='overview'&&<section>
     {researchDirections.length>0?<><h2>研究方向</h2><p className="card-pills field-pills">{researchDirections.slice(0,20).map(direction=><span className="pill" key={direction}>{direction}</span>)}</p></>:<p className="muted">还没有从已收录项目里整理出方向。</p>}
     <details className="more">
      <summary>资料覆盖与时效</summary>
      <CoverageDetailSummary row={selectedCoverage} programmesReady={programsReady} facultyReady={facultyReady} facultyLoading={coverageStatus==='loading'}/>
      {!!selectedCoverage?.faculty.length&&<FacultyCoveragePanel sources={selectedCoverage.faculty} school="全部" status={coverageStatus}/>}
     </details>
     <details className="more">
      <summary>目录来源</summary>
      <p className="muted">{sourceLabel(selected)}。{selected.source==='ror'?'快照 2026-10-20':'名单截至 2026-06-17'}。目录记录不代表研究生招生资格。</p>
      <p className="entry-actions card-actions">
       <a className="pill-btn" href={sourceLink(selected)} target="_blank" rel="noopener noreferrer">查看目录来源</a>
       {selected.tags.some(t=>t.startsWith('985'))&&<a className="pill-btn" href="https://www.moe.gov.cn/srcsite/A22/s7065/200612/t20061206_128833.html" target="_blank" rel="noopener noreferrer">985 历史名单</a>}
       {selected.tags.some(t=>t.includes('2005名单'))&&<a className="pill-btn" href="https://www.moe.gov.cn/srcsite/A22/s7065/200512/t20051223_82762.html" target="_blank" rel="noopener noreferrer">211 历史名单</a>}
      </p>
     </details>
    </section>}
   </div>
  </div>;
 } else {
 const visible=schools.slice((current-1)*pageSize,current*pageSize);
 const listBody=schools.length>0?<div>
  <p className="result-count">第 {current} / {total} 页</p>
  <ul className="index-list school-grid">{visible.map((s,index)=>{
   const zh=cnAlias(s);const heading=zh||s.name;
   const row=coverage.get(s.id);
   const programmes=schoolProgrammeCount(row);
   const mentorCount=schoolMentorCount(mentorCounts.get(s.id),row,peopleReady);
   const badges=schoolTagBadges(s.tags);
   return <StaggerItem key={s.id} index={index} className="school-card"><button className="index-row school-card-btn" onClick={()=>openSchool(s)}>
    <span className="index-title">{heading}</span>
    {heading!==s.name&&<span className="name-note">校名原文：{s.name}</span>}
    {!zh&&!/[\u4e00-\u9fff]/.test(s.name)&&<span className="name-note">尚无已核对的中文校名，保留原文。</span>}
    <span className="index-meta">{schoolListPlaceText(s.country,s.subregion,s.city)}</span>
    <span className="card-pills">
     {badges.map(badge=><span className="pill" key={badge}>{badge}</span>)}
     {!programsReady?<span className="pill">项目待确认</span>:programmes>0?<span className="pill">{programmes} 个项目</span>:null}
     {!peopleReady?<span className="pill">导师待确认</span>:mentorCount>0?<span className="pill">{mentorCount} 位导师</span>:null}
    </span>
   </button></StaggerItem>;
  })}</ul>
  <div className="pager">
   <button className="pill-btn" disabled={current===1} onClick={()=>{onBrowse({...browse,page:current-1});scrollPageTop()}}>上一页</button>
   <span>第 {current} 页，共 {total} 页</span>
   <button className="pill-btn" disabled={current>=total} onClick={()=>{onBrowse({...browse,page:current+1});scrollPageTop()}}>下一页</button>
   {total>3&&<form onSubmit={e=>{e.preventDefault();const n=Number(jump);if(Number.isInteger(n)&&n>=1&&n<=total){onBrowse({...browse,page:n});scrollPageTop()}}}><label>转到第 <input aria-label="页码" inputMode="numeric" value={jump} onChange={e=>Jump(e.target.value)} /> 页</label><button className="text-link">前往</button></form>}
  </div>
 </div>:null;
 pane=<div>
  <div className="page-intro"><h1>院校搜索</h1><p className="page-lead">按名称查找学校，并查看已收录的项目和师资。</p></div>
  <div className="filter-toolbar">
  <div className="filter-bar">
   <SearchField label="搜索院校" placeholder="搜索院校名称、别名或城市" value={browse.q} onChange={q=>{onBrowse({...browse,q,page:1,id:''});if(q.trim())SetFiltersOpen(true)}}/>
  </div>
  <div className="choice-row school-light-filters" role="group" aria-label="轻筛选院校">{schoolLightFilters.map(filter=><button key={filter} type="button" aria-pressed={browse.light===filter} className={browse.light===filter?'selected':''} disabled={!coverageReady&&filter!=='全部'} onClick={()=>onBrowse({...browse,light:filter,page:1,id:''})}>{schoolLightLabels[filter]}<span className="choice-count">{coverageReady?lightCounts[filter]:'—'}</span>{browse.light===filter&&<ChoiceInk id="school-light-ink"/>}</button>)}</div>
  <div className="fold filters"><button type="button" className="fold-summary" aria-expanded={filtersOpen} aria-controls="school-filters" onClick={()=>SetFiltersOpen(!filtersOpen)}>筛选条件</button><Collapse open={filtersOpen} id="school-filters"><div className="filter-bar">
   <ChoiceSelect label="选择国家或地区" value={browse.country} onChange={v=>{onBrowse({...browse,country:v,province:'全部',page:1,id:''});SetFiltersOpen(true)}} options={[{value:'全部',label:'全部国家或地区'},...countries.map(x=>({value:x,label:x}))]}/>
   <ChoiceSelect label="选择省份或地区" disabled={browse.country==='全部'} value={browse.province} onChange={v=>{onBrowse({...browse,province:v,page:1,id:''});SetFiltersOpen(true)}} options={[{value:'全部',label:browse.country==='全部'?'请先选择国家或地区':'全部省份或地区'},...provinces.map(x=>({value:x,label:x}))]}/>
   <ChoiceSelect label="筛选资料覆盖" disabled={!coverageReady} value={coverageReady?browse.coverage:'全部'} onChange={v=>{onBrowse({...browse,coverage:v,page:1,id:''});SetFiltersOpen(true)}} options={coverageOptions}/>
   <ChoiceSelect label="选择高校历史标签" value={browse.tag} onChange={v=>{onBrowse({...browse,tag:v,page:1,id:''});SetFiltersOpen(true)}} options={[{value:'全部',label:'全部历史标签'},{value:'985',label:'985（2006 名单）'},{value:'211',label:'211（历史名单）'}]}/>
  </div></Collapse></div>
  </div>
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
  <p className="entry-actions">{focused?<button className="pill-btn" onClick={()=>onBrowse({...browse,catalog:'all',page:1,id:''})}>查看完整目录</button>:browse.catalog==='all'?<button className="pill-btn" onClick={()=>onBrowse({...browse,catalog:'focused',page:1,id:''})}>只看已有资料的学校</button>:null}</p>
  {status==='loading'&&<p role="status">正在加载院校目录…</p>}
  {status==='error'&&<p role="alert">院校目录加载失败，请检查网络或使用较新的浏览器。 <button className="text-link" onClick={()=>Reload(reload+1)}>重试</button></p>}
  {status==='ready'&&schools.length===0&&!(focused&&!coverageReady)&&<p className="empty" role="status">没有匹配的院校。可以更换关键词，或查看完整目录。</p>}
  {listBody}
 </div>;
 }
 return <ViewPane id={selected?`school-${selected.id}`:'school-list'}>{pane}</ViewPane>;
}
