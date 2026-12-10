'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowUpRight, Building2} from 'lucide-react';
import {loadSupervisorCoverage,loadSupervisors,mergeSupervisors,type Person} from '@/lib/supervisor-data';
import {loadCatalog} from '@/lib/catalog-cache';
import FacultyCoveragePanel from '@/components/faculty-coverage-panel';
import type {FacultyCoverage} from '@/lib/faculty-coverage';
import {facultyFreshnessWarning} from '@/lib/faculty-freshness';
import ChoiceSelect from '@/components/choice-select';
import {schoolDisplayName,schoolChineseName,schoolSearchTerms,type Program} from '@/lib/program';
import {compareInstitutions} from '@/lib/institution-priority';
import {institutionSources,institutionSourceSchools} from '@/lib/institution-insights';
import {directoryStatusLabel,facultyDirectories,type FacultyDirectory} from '@/lib/faculty-directories';
import {coverageMatches,institutionResolver,summarizeInstitutionCoverage} from '@/lib/institution-coverage';
import {CoverageCardSummary,CoverageDetailSummary} from '@/components/institution-coverage-summary';
import {mentors} from '@/lib/people';
type School={id:string;name:string;country:string;subregion:string;city:string;aliases:string[];website:string;tags:string[];source:'moe-2026'|'moe-history'|'ror';ror?:string};
const norm=(s:string)=>s.trim().toLocaleLowerCase().replace(/\s+/g,' ');
const cnAlias=(s:School)=>schoolDisplayName(s.name)||(s.aliases.find(a=>/[\u4e00-\u9fff]/.test(a)&&a!==s.name)||schoolChineseName(s.name)).match(/[\u4e00-\u9fff·]+/)?.[0];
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

export default function SchoolExplorer({programs,programStatus,onRetryPrograms,onProgram}:{
 programs:Program[];
 programStatus:string;
 onRetryPrograms:()=>void;
 onProgram:(id:string)=>void;
}){
 const [q,Q]=useState(''),[country,Country]=useState('全部'),[province,Province]=useState('全部'),[tag,Tag]=useState('全部'),[page,Page]=useState(1),[selected,Select]=useState<School|null>(null),[data,Data]=useState<School[]>([]),[status,Status]=useState('loading'),[reload,Reload]=useState(0),[automatic,Automatic]=useState<Person[]>([]),[peopleStatus,PeopleStatus]=useState('idle'),[showAllPeople,ShowAllPeople]=useState(false),[warningSchools,WarningSchools]=useState<string[]>([]);
 const [facultyCoverage,SetFacultyCoverage]=useState<FacultyCoverage[]>([]);
 const [coverageStatus,SetCoverageStatus]=useState('loading');
 const [coverageFilter,SetCoverageFilter]=useState('全部');
 const [reloadCoverage,ReloadCoverage]=useState(0);
 const coverageRequest=useRef(0);
 const programsReady=programStatus==='connected'||programStatus==='partial';
 const facultyReady=coverageStatus==='connected'||coverageStatus==='partial';
 const coverageReady=programsReady&&facultyReady;
 useEffect(()=>{
  let active=true;
  const request=++coverageRequest.current;
  SetCoverageStatus('loading');
  loadSupervisorCoverage().then(result=>{
   if(active&&coverageRequest.current===request){SetFacultyCoverage(result.coverage);SetCoverageStatus(result.status)}
  }).catch(()=>{if(active&&coverageRequest.current===request)SetCoverageStatus('unavailable')});
  return()=>{active=false};
 },[reloadCoverage]);
 useEffect(()=>{let active=true;Status('loading');loadCatalog().then(v=>{if(active){Data(v as School[]);Status('ready')}}).catch(()=>{if(active)Status('error')});return ()=>{active=false}},[reload]);
 useEffect(()=>{if(!selected)return;let active=true;PeopleStatus('loading');ShowAllPeople(false);loadSupervisors().then(result=>{if(active){Automatic(result.people);PeopleStatus(result.status);WarningSchools(result.warningSchools);coverageRequest.current++;SetFacultyCoverage(result.coverage);SetCoverageStatus(result.status)}}).catch(()=>{if(active)PeopleStatus('unavailable')});return()=>{active=false}},[selected]);
 const countries=useMemo(()=>{const preferred=['中国内地','美国','英国','澳大利亚','中国香港','新加坡'];return Array.from(new Set(data.map(s=>s.country).filter(Boolean))).sort((a,b)=>{const ai=preferred.indexOf(a),bi=preferred.indexOf(b);return (ai<0?99:ai)-(bi<0?99:bi)||a.localeCompare(b,'zh-CN')})},[data]);
 const provinces=useMemo(()=>country==='全部'?[]:Array.from(new Set(data.filter(s=>s.country===country).map(s=>s.subregion).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'zh-CN')),[data,country]);
 const orderedData=useMemo(()=>[...data].sort(compareInstitutions),[data]);
 const resolve=useMemo(()=>institutionResolver(data),[data]);
 const coverage=useMemo(()=>summarizeInstitutionCoverage(resolve,programsReady?programs:[],facultyReady?facultyCoverage:[],mentors,officialSchools),
                        [resolve,programs,programsReady,facultyCoverage,facultyReady]);
 const matchingSchools=useMemo(()=>{
  const n=norm(q);
  return orderedData.filter(s=>(country==='全部'||s.country===country)&&(province==='全部'||s.subregion===province)
   &&(tag==='全部'||s.tags.some(t=>t.startsWith(tag)))&&(!n||[...schoolSearchTerms(s.name,s.aliases),s.city,s.subregion].some(x=>norm(x).includes(n))));
 },[orderedData,q,country,province,tag]);
 const schools=useMemo(()=>coverageReady?
  matchingSchools.filter(s=>coverageMatches(coverage.get(s.id),coverageFilter)):matchingSchools,
  [matchingSchools,coverageReady,coverage,coverageFilter]);
 const selectedCoverage=selected?coverage.get(selected.id):undefined;
 const entries=selectedCoverage?.programmes??[];
 const people=selected?mergeSupervisors(automatic).filter(person=>resolve(person.school)===selected.id):[];
 const official=selected?Array.from(new Map([
  ...institutionSourceSchools.filter(name=>resolve(name)===selected.id).flatMap(institutionSources),
  ...facultyDirectories.filter(directory=>resolve(directory.school)===selected.id),
 ].map(link=>[link.url,link])).values()):[];
 const researchDirections=Array.from(new Set(entries.flatMap(p=>[p.direction,...(p.directions||[]).map(d=>d.name)]).filter(Boolean)));
 if(selected)return <><button className="outline mb-5" onClick={()=>Select(null)}>← 返回院校列表</button><div className="detail-hero"><span className="micro-label">INSTITUTION / 院校目录</span><h1>{selected.name}</h1>{cnAlias(selected)&&<p className="mt-2">中文名：{cnAlias(selected)}</p>}<p>{selected.country} {selected.subregion?`· ${selected.subregion}`:''} {selected.city&&selected.city!==selected.subregion?`· ${selected.city}`:''}</p><div className="person-tags">{selected.tags.map(t=><span key={t}>{t}</span>)}</div></div><div className="detail-grid"><section className="card"><h2>院校概览</h2><dl className="fact-list"><div><dt>国家 / 地区</dt><dd>{selected.country}</dd></div><div><dt>省份 / 地区</dt><dd>{selected.subregion||'暂无'}</dd></div><div><dt>已收录项目</dt><dd>{programsReady?`${entries.length} 个`:'待确认'}</dd></div></dl><p className="muted text-sm">{selected.source==='moe-history'?'历史名单名称尚未与现行院校记录关联，请核对学校更名或校区。':selected.source==='ror'?'ROR 教育类机构记录可能包括院系或研究机构；并非招生资质证明。':'教育部公布的普通本科高校名单记录，不代表研究生招生项目或接收资格。'}</p>{selected.website&&/^https?:\/\//i.test(selected.website)&&<a className="text-link" href={selected.website} target="_blank" rel="noopener noreferrer">目录提供的网站 ↗</a>}</section><section className="card"><h2>官方信息入口</h2>{official.length?official.map(link=><div className="detail-row" key={link.url}><a className="text-link" href={link.url} target="_blank" rel="noopener noreferrer">{link.title} ↗</a><span>入口检查：{link.checked}；内容可能变化</span>{('listing' in link||'gap' in link)&&directoryStatusLabel(link as FacultyDirectory)&&<span className="pill">{directoryStatusLabel(link as FacultyDirectory)}</span>}{'scope' in link&&typeof link.scope==='string'&&<span>{link.scope}</span>}</div>):<p className="muted">尚未收录该校的招生和师资专门入口，请通过学校官网查找。</p>}</section><CoverageDetailSummary row={selectedCoverage} programmesReady={programsReady} facultyReady={facultyReady} facultyLoading={coverageStatus==='loading'}/><section className="card"><h2>申请与费用</h2>{entries.length?<><p className="muted">以下仅汇总已收录项目，申请条件和费用请以项目官网为准。</p>{entries.map(p=><div className="detail-row" key={p.id}><b>{p.name}</b><span>截止：{p.deadline||'待核实'}{p.deadlineNote&&`（${p.deadlineNote}）`}</span><span>费用：{p.cost||'待核实'}</span><button className="text-link" onClick={()=>onProgram(p.id)}>查看项目详情 →</button></div>)}</>:<p className="muted">{programStatus==='loading'?'正在读取项目资料…':programsReady?'尚无该校的项目资料。可从官网查看具体学院和项目。':'项目资料暂不可用，请查阅官网。'}</p>}</section><section className="card"><h2>研究方向</h2>{researchDirections.length?<><p className="muted text-sm">展示部分已收录目录方向，完整方向请进入项目详情并核对官网。</p><div className="person-tags">{researchDirections.slice(0,20).map(x=><span key={x}>{x}</span>)}</div></>:<p className="muted">尚未收录研究方向。</p>}</section><section className="card"><h2>相关研究者</h2>{warningSchools.some(school=>resolve(school)===selected.id)&&<p className="muted" role="status">部分较新资料未通过检查，正在展示其他可用资料，请核对官网。</p>}{peopleStatus==='loading'&&<p className="muted" role="status">正在读取研究者资料…</p>}{peopleStatus==='unavailable'&&<p className="muted">自动资料暂时无法读取，以下为可用的人工整理资料。</p>}{people.length?<><p className="muted text-sm">已收录 {people.length} 条资料，可能存在跨单位重复，覆盖不完整。</p>{people.slice(0,showAllPeople?people.length:6).map(p=><div className="detail-row" key={p.id}><b>{p.name} {/\(emeritus\)/i.test(p.name)&&'· 官网标注荣休'}</b><span>{p.kind==='faculty'?(p.automatic?'官网教师名录自动提取':'官网教师名录人工核验'):p.kind==='supervisor'?(p.automatic?'官网导师名单自动提取':'官网导师名单人工核验'):'人工整理'} · {p.fields.length?p.fields.join(' / '):'研究方向待核实'}</span>{!!p.sourceGroups?.length&&<span>官网名录分组：{p.sourceGroups.join('、')}</span>}{!!p.listedRoles?.length&&<span>官网所列职称／身份：{p.listedRoles.join('；')}（招生情况须另行核实）</span>}{p.listings.length>0&&<span>官网所列：{p.listings.map(x=>x.direction?`${x.direction}（${x.role}）`:x.role).join('；')}</span>}<span>{p.automatic?'抓取时间：'+(/^\d{4}-\d{2}-\d{2}$/.test(p.checked)?p.checked:new Date(p.checked).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})):'人工核验：'+p.checked}</span>{facultyFreshnessWarning(p.checked,p.automatic)&&<span role="status">{facultyFreshnessWarning(p.checked,p.automatic)}</span>}<div className="source-links">{p.source!==p.listUrl&&<a className="text-link" href={p.source} target="_blank" rel="noopener noreferrer">查看官方资料 ↗</a>}{p.source===p.listUrl&&<span>个人主页待核实</span>}{p.listUrl&&<a href={p.listUrl} target="_blank" rel="noopener noreferrer">官网名单 ↗</a>}</div></div>)}{people.length>6&&<button className="text-link" onClick={()=>ShowAllPeople(!showAllPeople)}>{showAllPeople?'收起':'查看全部 '+people.length+' 条'} →</button>}</>:peopleStatus!=='loading'&&<p className="muted">暂未收录相关研究者，请查阅院系官网。</p>}<p className="muted text-sm">自动提取信息可能过期或遗漏；导师招生状态与项目指导资格须单独核实。</p></section>{!!selectedCoverage?.faculty.length&&<div className="detail-wide"><FacultyCoveragePanel sources={selectedCoverage.faculty} school="全部" status={coverageStatus}/></div>}<section className="card detail-wide"><h2>资料来源与时效</h2><p className="muted">{sourceLabel(selected)}；{selected.source==='ror'?'数据快照 2026-10-20':'本科院校名单截至 2026-06-17，历史标签按对应年份'}。目录并非实时；官网地址、办学状态及招生资格均须重新核实。</p><div className="source-links"><a className="text-link" href={sourceLink(selected)} target="_blank" rel="noopener noreferrer">查看目录来源 ↗</a>{selected.tags.some(t=>t.startsWith('985'))&&<a className="text-link" href="https://www.moe.gov.cn/srcsite/A22/s7065/200612/t20061206_128833.html" target="_blank" rel="noopener noreferrer">985历史名单 ↗</a>}{selected.tags.some(t=>t.includes('2005名单'))&&<a className="text-link" href="https://www.moe.gov.cn/srcsite/A22/s7065/200512/t20051223_82762.html" target="_blank" rel="noopener noreferrer">211历史名单 ↗</a>}{selected.tags.some(t=>t.includes('政府参考'))&&<a className="text-link" href="https://www.jiashan.gov.cn/module/download/downfile.jsp?classid=0&amp;filename=c51e18acf97b451dbac12c7f1f00c4fc.pdf" target="_blank" rel="noopener noreferrer">211政府参考名单 ↗</a>}</div>{entries.map(p=><div className="detail-row" key={p.id}><b>{p.name} {p.isDemo?'· 演示':p.sourceKind==='catalogue_snapshot'?'· 官网目录提取':'· 官网资料'}</b>{p.isDemo?<span>虚构示例，无真实来源。</span>:<><span>{p.sourceKind==='catalogue_snapshot'?'官网目录提取':'人工核验'}：{p.verifiedAt?new Date(p.verifiedAt).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'}):'未知'}；资料并非实时。</span><div className="source-links">{p.deadlineUrl&&<a href={p.deadlineUrl} target="_blank" rel="noopener noreferrer">申请官网 ↗</a>}{p.costUrl&&<a href={p.costUrl} target="_blank" rel="noopener noreferrer">费用来源 ↗</a>}</div></>}</div>)}</section></div></>;
 const pageSize=24,total=Math.max(1,Math.ceil(schools.length/pageSize)),current=Math.min(page,total);
 return <><div className="page-intro"><p className="micro-label">INSTITUTIONS / DISCOVER</p><h1>院校搜索</h1><p className="muted">按名称、国家 / 地区及历史名单筛选目录；默认按清北、华五、C9、历史985和211的顺序展示，非学术排名。历史名单不完整，未标记不等于双非。</p></div><div className="radar-disclaimer">中国内地为教育部 2026 年普通本科高校名单；其他地区为 ROR 教育类机构快照，可能包含院系或其他教育机构，不能保证覆盖完整或当前具招生资格。985、211 来自历史名单与政府参考资料，不代表现行政策或招生资格。</div><div className="filter-bar"><input aria-label="搜索院校" placeholder="搜索院校名称、别名或城市" value={q} onChange={e=>{Q(e.target.value);Page(1)}}/><ChoiceSelect label="选择国家或地区" value={country} onChange={v=>{Country(v);Province('全部');Page(1)}} options={[{value:'全部',label:'全部国家 / 地区'},...countries.map(x=>({value:x,label:x}))]}/><ChoiceSelect label="选择省份或地区" disabled={country==='全部'} value={province} onChange={v=>{Province(v);Page(1)}} options={[{value:'全部',label:country==='全部'?'请先选择国家 / 地区':'全部省份 / 地区'},...provinces.map(x=>({value:x,label:x}))]}/><ChoiceSelect label="筛选资料覆盖" disabled={!coverageReady} value={coverageReady?coverageFilter:'全部'} onChange={v=>{SetCoverageFilter(v);Page(1)}} options={coverageOptions}/><ChoiceSelect label="选择高校历史标签" value={tag} onChange={v=>{Tag(v);Page(1)}} options={[{value:'全部',label:'全部历史标签'},{value:'985',label:'985（2006名单）'},{value:'211',label:'211（历史名单）'}]}/></div>
 {status==='ready'&&<div className="mb-4 text-sm muted">
  {coverageReady?
    <p role="status">当前筛选 {schools.length} 条院校记录。师资数量按已加载名录计，可能跨目录重复。</p>:
    <p role="status">{programStatus==='loading'||coverageStatus==='loading'?'正在核对项目与师资覆盖…':'部分覆盖状态暂不可用，仍可搜索院校及查阅官网。'}</p>}
  {(programStatus==='partial'||coverageStatus==='partial')&&<p>部分数据库资料暂不可用，覆盖范围按当前可加载的资料统计。</p>}
  {coverageStatus==='unavailable'&&<button className="text-link mr-4" onClick={()=>ReloadCoverage(n=>n+1)}>重试读取师资覆盖</button>}
  {programStatus==='error'&&<button className="text-link" onClick={onRetryPrograms}>重试读取项目资料</button>}
 </div>}
 {status==='loading'?<div className="card muted" role="status">正在加载院校目录…</div>:status==='error'?<div className="card"><p>院校目录加载失败，请检查网络或使用较新的浏览器。</p><button className="outline" onClick={()=>Reload(reload+1)}>重试</button></div>:schools.length===0?<div className="card muted">没有匹配的院校；请更换关键词或筛选条件。</div>:<><div className="radar-count">INSTITUTIONS <span>/ {schools.length} 条 · 第 {current} / {total} 页</span></div><div className="people-grid">{schools.slice((current-1)*pageSize,current*pageSize).map(s=><button className="card school-card" key={s.id} onClick={()=>Select(s)}><span className="person-icon"><Building2 size={20}/></span><span className="pill">{sourceLabel(s)}</span><h2>{s.name}</h2>{cnAlias(s)&&<p className="school-alias">{cnAlias(s)}</p>}<p>{s.country}{s.subregion?' · '+s.subregion:''}{s.city&&s.city!==s.subregion?' · '+s.city:''}</p><div className="school-tags">{s.tags.map(t=><span key={t}>{t}</span>)}</div><CoverageCardSummary row={coverage.get(s.id)} programmesReady={programsReady} facultyReady={facultyReady}/><span className="school-link">查看院校详情 <ArrowUpRight size={15}/></span></button>)}</div><div className="catalog-pagination"><button className="outline" disabled={current===1} onClick={()=>{Page(current-1);window.scrollTo({top:0,behavior:'smooth'})}}>上一页</button><span>{current} / {total}</span><button className="outline" disabled={current>=total} onClick={()=>{Page(current+1);window.scrollTo({top:0,behavior:'smooth'})}}>下一页</button></div></>}</>
}
