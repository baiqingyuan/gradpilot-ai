'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {radarSources} from '@/lib/radar';
import {deadlineMayHavePassed,deadlineNoteBeside,deadlineSoonLabel,programKeyDates,programCountry,programDirections,matchesProgramFilters,matchesDeadlineFilter,compareProgramsByDeadline,compareProgramsBySchool,compareProgramsByVerified,earlierRoundMayHavePassed,programSearchText,programText,programSortLabels,schoolDisplayName,upcomingDeadlinePrograms,verificationMayBeStale,type Program} from '@/lib/program';
import {formatDate} from '@/lib/format-date';
import {blankProfile,profileTips,type Profile} from '@/lib/profile';
import {resolveProgramIds} from '@/lib/program-merge';
import {ProfileButton,ProfileEditor} from '@/components/profile-bar';
import SettingsPanel from '@/components/settings-panel';
import {AGENT_STORE_KEY,activeAgent,agentHintLabel,readAgentStore,type AgentConnection} from '@/lib/agent-api';
import {SETTINGS_OPEN_EVENT,openSettings,settingsTabOf,type SettingsTab} from '@/lib/settings-open';
import SiteTools from '@/components/site-tools';
import AdvisorPrompts from '@/components/advisor-prompts';
import BackToTop from '@/components/back-to-top';
import OfficialLookup from '@/components/official-lookup';
import ProgramKeyDates from '@/components/program-key-dates';
import SourceCoverage from '@/components/source-coverage';
import SourceReviewHistory from '@/components/source-review-history';
import ChoiceSelect from '@/components/choice-select';
import {relevance} from '@/lib/relevance';
import {describeSourceStatus,sanitizeSourceRows,type SourceStatusData} from '@/lib/source-status';
import {programStatusNote} from '@/lib/data-status';
import {presentSchoolName} from '@/lib/role-label';
import {emptySchoolBrowse,type SchoolBrowse} from '@/lib/school-browse';
import {loadCatalog} from '@/lib/catalog-cache';
import {institutionResolver} from '@/lib/institution-coverage';
import {compareFromSearch,mentorStateFromSearch,pageTitle,programStateFromSearch,radarFromSearch,radarQueryFromSearch,schoolBrowseFromSearch,searchRecord,viewFromParam,viewItems,type MentorSearchState} from '@/lib/search-state';
import {favoriteExportText,keepKnownIds,readStoredStringList} from '@/lib/local-store';
import {actionFilters,addUniqueTask,clearCompletedTasks,completedActionCount,filterActionTasks,hasActionTask,mentorActionTask,programActionTask,readActionTasks,removeActionTask,serializeActionTasks,toggleActionTask,type ActionTask} from '@/lib/action-list';
import type {Person} from '@/lib/supervisor-data';
import {compareAddHint,compareLimit,compareSummaryText,favoriteToggleLabel,filterCompareRows,programOfficialUrl} from '@/lib/compare';
import {programLayoutOf} from '@/lib/program-timeline';
import ProgramTimeline from '@/components/program-timeline';
import ProgramCard from '@/components/program-card';
import {matchesRadarFilter,radarFilterCounts,radarFilterLabels} from '@/lib/radar-filter';
import {matchesRadarQuery,radarSchoolOf} from '@/lib/radar-school';
import {officialLookupSchoolName,type CommandHit,type CommandMentor,type CommandSchool} from '@/lib/command-search';
import officialLookup from '@/data/official-lookup.json';
import {loadSupervisors,mergeSupervisors} from '@/lib/supervisor-data';
import {clampPage,pageSlice} from '@/lib/page-window';
import {FactText,Parenthetical,TitleName} from '@/components/reading-marks';
import {ChoiceInk,Collapse,CompareTray,FadeNote,FilterChips,MotionRoot,StaggerItem,ViewPane,type FilterChip} from '@/components/motion-ui';
import {AnimatePresence,motion,useReducedMotion} from 'motion/react';
import {scrollIntoViewSmooth,scrollPageTop} from '@/lib/motion';
import SearchField from '@/components/search-field';
import SiteNav from '@/components/site-nav';
import CommandPalette from '@/components/command-palette';
import {THEME_KEY,applyTheme,readStoredTheme} from '@/lib/theme';

const SchoolExplorer=dynamic(()=>import('@/components/school-explorer'),{loading:()=><p role="status">正在读取院校目录…</p>});
const MentorExplorer=dynamic(()=>import('@/components/mentor-explorer'),{loading:()=><p role="status">正在读取师资…</p>});
const demos=[{id:'a',school:'示例大学 A',name:'计算机科学 · 推免项目',region:'国内',direction:'人工智能',degree:'硕士',cost:'待核实',requirement:'以官方公布为准'},{id:'b',school:'示例大学 B',name:'Computer Science MSc',region:'海外',direction:'计算机系统',degree:'硕士',cost:'待核实',requirement:'以官方公布为准'},{id:'c',school:'示例大学 C',name:'数据科学 · 研究型硕士',region:'海外',direction:'数据科学',degree:'硕士',cost:'待核实',requirement:'以官方公布为准'},{id:'d',school:'示例大学 D',name:'软件工程 · 推免项目',region:'国内',direction:'软件工程',degree:'硕士',cost:'待核实',requirement:'以官方公布为准'}];
function verifiedText(p:Program){
 if(p.isDemo)return '演示数据，不是真实招生信息';
 return `${p.sourceKind==='catalogue_snapshot'?'官网目录提取':'人工核验'} ${p.verifiedAt?formatDate(p.verifiedAt):'日期待核实'}`;
}
function toQuery(search:Record<string,string>){
 const params=new URLSearchParams();
 for(const [key,value] of Object.entries(search))if(value)params.set(key,value);
 const qs=params.toString();
 return qs?`/?${qs}`:'/';
}
function passedNote(deadline?:string){
 if(!deadlineMayHavePassed(deadline))return null;
 return <p className="status-line is-alert" role="status">申请截止 {deadline} 可能已过，请对照官网是否有新一轮申请。</p>;
}
function soonNote(deadline?:string){
 const label=deadlineSoonLabel(deadline);
 if(!label)return null;
 return <span className="deadline-soon">{label}</span>;
}
const officialSchoolNames=Array.from(new Set(officialLookup.map(row=>officialLookupSchoolName(row.school)).filter(Boolean)));
function earlierRoundNote(program:Program){
 const earlier=earlierRoundMayHavePassed(program.keyDates,program.deadline);
 if(!earlier)return null;
 return <p className="status-line is-alert" role="status">{earlier.label} {earlier.date} 可能已过，请对照官网是否还有后续轮次。</p>;
}
const programPageSize=20;

export default function HomeApp({initialSearch}:{initialSearch:Record<string,string>}){
 const initialProgram=programStateFromSearch(initialSearch);
 const [profile,SetProfile]=useState<Profile|null>(null),[editingProfile,SetEditing]=useState(false);
 const [programs,SetPrograms]=useState<Program[]>(demos.map(p=>({...p,isDemo:true}))),[dataStatus,SetStatus]=useState('loading'),[refresh,Refresh]=useState(0);
 const [page,S]=useState(viewFromParam(initialSearch.v)),[query,Q]=useState(initialProgram.query),[region,R]=useState(initialProgram.region),[programLocation,ProgramLocation]=useState(initialProgram.place),[direction,Direction]=useState(initialProgram.direction),[studyMode,StudyMode]=useState(initialProgram.mode),[degree,Degree]=useState(initialProgram.degree),[onlyFav,OnlyFav]=useState(initialProgram.onlyFav),[due,Due]=useState(initialProgram.due),[sort,Sort]=useState(initialProgram.sort),[programPage,ProgramPage]=useState(initialProgram.page),[programLayout,ProgramLayout]=useState(programLayoutOf(initialProgram.layout)),[fav,F]=useState<string[]>([]),[compare,C]=useState<string[]>(compareFromSearch(initialSearch)),[detail,D]=useState<string|null>(initialProgram.detail),[ready,Ready]=useState(false),[tasks,T]=useState<ActionTask[]>([]),[task,Task]=useState(''),[question,Question]=useState(''),[answer,Answer]=useState(''),[asking,Asking]=useState(false),[radarFilter,RadarFilter]=useState(radarFromSearch(initialSearch)),[radarQuery,RadarQuery]=useState(radarQueryFromSearch(initialSearch));
 const [missingDetail,SetMissingDetail]=useState(false),[confirmClearFav,SetConfirmClearFav]=useState(false),[confirmClearDone,SetConfirmClearDone]=useState(false),[exported,SetExported]=useState(false);
 const [taskFilter,SetTaskFilter]=useState<(typeof actionFilters)[number]>('全部');
 const [catalogSchools,SetCatalogSchools]=useState<{id:string;name:string;aliases:string[]}[]>([]);
 const reduceMotion=useReducedMotion();
 const [lookupQuery,SetLookup]=useState(initialProgram.lookup);
 const [lookupOpen,SetLookupOpen]=useState(initialProgram.lookup.trim().length>=2);
 const [filtersOpen,SetFiltersOpen]=useState(false);
 const [jumpQuery,SetJumpQuery]=useState('');
 const [flash,SetFlash]=useState('');
 const [schoolBrowse,SetSchoolBrowse]=useState<SchoolBrowse>(schoolBrowseFromSearch(initialSearch));
 const [mentorBrowse,SetMentorBrowse]=useState<MentorSearchState>(mentorStateFromSearch(initialSearch));
 const [copied,SetCopied]=useState(false);
 const [copiedCompare,SetCopiedCompare]=useState(false);
 const [onlyDiff,SetOnlyDiff]=useState(false);
 const [paletteOpen,SetPaletteOpen]=useState(false);
 const [settingsOpen,SetSettingsOpen]=useState(false);
 const [settingsTab,SetSettingsTab]=useState<SettingsTab>('theme');
 const [agentHint,SetAgentHint]=useState('API 接入设置');
 const [paletteSchools,SetPaletteSchools]=useState<CommandSchool[]>([]);
 const [paletteMentors,SetPaletteMentors]=useState<CommandMentor[]>([]);
 const [paletteLoading,SetPaletteLoading]=useState(false);
 const [sourceStatus,SetSourceStatus]=useState<SourceStatusData>({status:'loading',sources:[]});
 const applied=useRef('');
 const scrolled=useRef(false);
 const profileButton=useRef<HTMLButtonElement>(null);
 const questionBox=useRef<HTMLTextAreaElement>(null);
 useEffect(()=>{if(page!=='项目探索')return;let active=true;SetSourceStatus({status:'loading',sources:[]});fetch('/api/source-status',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{if(active)SetSourceStatus(data.status==='ready'&&Array.isArray(data.sources)?{status:'ready',sources:sanitizeSourceRows(data.sources)}:{status:'unavailable',sources:[]})}).catch(()=>{if(active)SetSourceStatus({status:'unavailable',sources:[]})});return()=>{active=false}},[page]);
 useEffect(()=>{let active=true; SetStatus('loading'); fetch('/api/programs',{cache:'no-store'}).then(async r=>{if(!r.ok) throw new Error();return r.json()}).then(data=>{if(!active)return;if(data.status==='unconfigured'){SetPrograms(demos.map(p=>({...p,isDemo:true})));SetStatus('demo');return;} if(data.programAliases&&Object.keys(data.programAliases).length){
   try{
    const saved=resolveProgramIds(readStoredStringList(localStorage.getItem('gp-fav')),data.programAliases);
    F(saved);localStorage.setItem('gp-fav',JSON.stringify(saved));
   }catch{}
   C(ids=>resolveProgramIds(ids,data.programAliases));
   D(id=>id?resolveProgramIds([id],data.programAliases)[0]:null);
  }
  const next=data.programs.map((p:any)=>({id:p.id,school:p.school,name:p.name,region:p.region||'',direction:p.direction||'',directions:Array.isArray(p.directions)?p.directions:[],studyModes:Array.isArray(p.study_modes)?p.study_modes:[],degree:p.degree||'',cost:p.cost||'待核实',requirement:p.requirements||'待核实',requirementUrl:p.requirements_url,keyDates:programKeyDates(p.key_dates),scopeFiltered:p.scope_filtered===true,isDemo:p.is_demo,sourceKind:p.source_kind,deadline:p.deadline,deadlineNote:p.deadline_note,deadlineUrl:p.deadline_url,costUrl:p.cost_url,verifiedAt:p.verified_at,intake:p.intake}));
  SetPrograms(next);
  const known=next.map((p:Program)=>p.id);
  F(ids=>{const kept=keepKnownIds(ids,known);try{localStorage.setItem('gp-fav',JSON.stringify(kept))}catch{}return kept});
  C(ids=>keepKnownIds(ids,known));
  SetStatus(data.status==='snapshot'?'snapshot':data.status==='partial'?'partial':'connected')}).catch(()=>{if(active){SetPrograms([]);SetStatus('error')}}); return ()=>{active=false}},[refresh]);
 useEffect(()=>{try{applyTheme(readStoredTheme(localStorage.getItem(THEME_KEY)));F(readStoredStringList(localStorage.getItem('gp-fav')));T(readActionTasks(localStorage.getItem('gp-tasks')));const raw=localStorage.getItem('gp-profile');if(raw){const saved=JSON.parse(raw);if(saved&&typeof saved.school==='string'&&typeof saved.major==='string')SetProfile({school:saved.school,major:saved.major,year:typeof saved.year==='string'?saved.year:'未选择',goal:typeof saved.goal==='string'?saved.goal:'探索中'})}SetAgentHint(agentHintLabel(activeAgent(readAgentStore(localStorage.getItem(AGENT_STORE_KEY)))))}catch{} Ready(true)},[]);
 useEffect(()=>{
  function onOpenSettings(event:Event){
   const tab=settingsTabOf((event as CustomEvent<{tab?:unknown}>).detail?.tab);
   SetSettingsTab(tab);
   SetSettingsOpen(true);
  }
  window.addEventListener(SETTINGS_OPEN_EVENT,onOpenSettings);
  return()=>window.removeEventListener(SETTINGS_OPEN_EVENT,onOpenSettings);
 },[]);
 useEffect(()=>{
  if(!settingsOpen){
   try{SetAgentHint(agentHintLabel(activeAgent(readAgentStore(localStorage.getItem(AGENT_STORE_KEY)))))}catch{}
  }
 },[settingsOpen]);
 useEffect(()=>{
  if(page!=='API 接入')return;
  S('升学顾问');
  openSettings('api');
 },[page]);
 useEffect(()=>{
  function onStore(event:StorageEvent){
   if(event.key==='gp-fav')F(readStoredStringList(event.newValue));
   if(event.key==='gp-tasks')T(readActionTasks(event.newValue));
  }
  window.addEventListener('storage',onStore);
  return()=>window.removeEventListener('storage',onStore);
 },[]);
 useEffect(()=>{
  function onPop(){
   const flat=Object.fromEntries(new URLSearchParams(window.location.search).entries());
   applied.current=window.location.pathname+window.location.search;
   const view=viewFromParam(flat.v);
   S(view);
   if(view==='项目探索'){const program=programStateFromSearch({...flat,v:'programs'});Q(program.query);R(program.region);ProgramLocation(program.place);Direction(program.direction);StudyMode(program.mode);Degree(program.degree);OnlyFav(program.onlyFav);Due(program.due);Sort(program.sort);ProgramPage(program.page);ProgramLayout(programLayoutOf(program.layout));D(program.detail);SetLookup(program.lookup);if(program.lookup.trim().length>=2)SetLookupOpen(true)}
   if(view==='院校搜索')SetSchoolBrowse(schoolBrowseFromSearch({...flat,v:'schools'}));
   if(view==='导师搜索')SetMentorBrowse(mentorStateFromSearch({...flat,v:'mentors'}));
   if(view==='信息雷达'){RadarFilter(radarFromSearch({...flat,v:'radar'}));RadarQuery(radarQueryFromSearch({...flat,v:'radar'}))}
   C(compareFromSearch(flat));
  }
  window.addEventListener('popstate',onPop);
  return()=>window.removeEventListener('popstate',onPop);
 },[]);
 const record=searchRecord({page,query,region,place:programLocation,direction,mode:studyMode,degree,onlyFav,detail,lookup:lookupQuery,due,sort,programPage,layout:programLayout,school:schoolBrowse,mentor:mentorBrowse,radar:radarFilter,radarQuery,compare});
 useEffect(()=>{
  const url=toQuery(record);
  document.title=pageTitle(record);
  const current=window.location.pathname+window.location.search;
  if(current===url){applied.current=url;return}
  const before=new URLSearchParams(window.location.search);
  const after=new URLSearchParams(url.startsWith('/?')?url.slice(2):'');
  const structural=before.get('v')!==after.get('v')||before.get('pid')!==after.get('pid')||before.get('id')!==after.get('id');
  if(applied.current&&structural)history.pushState(null,'',url);else history.replaceState(null,'',url);
  applied.current=url;
 },[record]);
 useEffect(()=>{if(!scrolled.current){scrolled.current=true;return}scrollPageTop()},[page,detail]);
 useEffect(()=>{
  if(!flash)return;
  const timer=window.setTimeout(()=>SetFlash(''),1800);
  return()=>window.clearTimeout(timer);
 },[flash]);
 useEffect(()=>{
  function onKey(event:KeyboardEvent){
   if(!(event.key==='k'||event.key==='K')||!(event.metaKey||event.ctrlKey)||event.altKey)return;
   event.preventDefault();
   SetPaletteOpen(open=>!open);
  }
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[]);
 useEffect(()=>{
  if(!paletteOpen)return;
  let active=true;
  SetPaletteLoading(true);
  Promise.all([
   loadCatalog().then(rows=>{
    if(!active)return;
    const schools=(rows as CommandSchool[]).filter(row=>row&&typeof row.id==='string'&&typeof row.name==='string');
    SetPaletteSchools(schools);
    SetCatalogSchools(schools.map(row=>({id:row.id,name:row.name,aliases:row.aliases||[]})));
   }).catch(()=>{}),
   loadSupervisors().then(result=>active&&SetPaletteMentors(mergeSupervisors(result.people).map(person=>({id:person.id,name:person.name,school:person.school,department:person.department,fields:person.fields})))).catch(()=>{}),
  ]).finally(()=>{if(active)SetPaletteLoading(false)});
  return()=>{active=false};
 },[paletteOpen]);
 useEffect(()=>{
  if(page!=='信息雷达'||catalogSchools.length)return;
  let active=true;
  loadCatalog().then(rows=>{
   if(!active)return;
   SetCatalogSchools((rows as {id:string;name:string;aliases?:string[]}[]).filter(row=>row&&typeof row.id==='string'&&typeof row.name==='string').map(row=>({id:row.id,name:row.name,aliases:row.aliases||[]})));
  }).catch(()=>{});
  return()=>{active=false};
 },[page,catalogSchools.length]);
 useEffect(()=>{
  if(dataStatus==='loading'||dataStatus==='demo'||dataStatus==='error')return;
  if(!detail)return;
  if(programs.some(p=>p.id===detail)){SetMissingDetail(false);return}
  SetMissingDetail(true);D(null);
 },[detail,programs,dataStatus]);
 useEffect(()=>{if(page!=='项目探索')SetMissingDetail(false)},[page]);
 function toggle(id:string){C(arr=>{
  if(arr.includes(id)){SetFlash('已移出比较');return arr.filter(x=>x!==id)}
  if(arr.length>=compareLimit){SetFlash(compareAddHint(arr.length,false));return arr}
  SetFlash(`已${compareAddHint(arr.length,false)}`);
  return [...arr,id];
 })}
 function favorite(id:string){const next=fav.includes(id)?fav.filter(x=>x!==id):[...fav,id];F(next);localStorage.setItem('gp-fav',JSON.stringify(next));SetFlash(next.includes(id)?'已收藏':'已取消收藏')}
 function persistTasks(next:ActionTask[]){T(next);localStorage.setItem('gp-tasks',serializeActionTasks(next))}
 function programTaskOf(program:Program){return programActionTask(schoolDisplayName(program.school)||program.school,program.name)}
 function addProgramTask(program:Program){
  const text=programTaskOf(program);
  if(hasActionTask(tasks,text)){D(null);S('行动清单');SetFlash('已在清单');return}
  const result=addUniqueTask(tasks,text);
  if(result.full){SetFlash('行动清单已满');return}
  if(result.added){persistTasks(result.tasks);SetFlash('已加入行动清单')}
 }
 function mentorTaskOf(person:Person){return mentorActionTask(person.name,schoolDisplayName(person.school)||person.school)}
 function addMentorTask(person:Person){
  const text=mentorTaskOf(person);
  if(hasActionTask(tasks,text)){SetFlash('已在清单');return}
  const result=addUniqueTask(tasks,text);
  if(result.full){SetFlash('行动清单已满');return}
  if(result.added){persistTasks(result.tasks);SetFlash('已加入行动清单')}
 }
 function addTypedTask(){
  if(!task.trim())return;
  const result=addUniqueTask(tasks,task);
  if(result.exists){SetFlash('已在清单');Task('');return}
  if(result.full){SetFlash('行动清单已满');return}
  if(result.added){persistTasks(result.tasks);Task('')}
 }
 function changeProgram<T>(setter:(value:T)=>void){return (value:T)=>{setter(value);ProgramPage(1)}}
 function openMentors(school:string){SetMentorBrowse({q:'',school,related:false,page:1,region:'全部',direction:'全部'});S('导师搜索');D(null)}
 function openSchoolPrograms(school:string){Q(schoolDisplayName(school)||school);R('全部');ProgramLocation('全部');Direction('全部');StudyMode('全部');Degree('全部');OnlyFav(false);Due('全部');Sort('相关');ProgramPage(1);D(null);S('项目探索')}
 function clearProgramFilters(){Q('');R('全部');ProgramLocation('全部');Direction('全部');StudyMode('全部');Degree('全部');OnlyFav(false);Due('全部');Sort('相关');ProgramPage(1);SetConfirmClearFav(false);SetFlash('已清空筛选')}
 function jumpSearch(target:'院校搜索'|'项目探索'|'导师搜索'){
  const q=jumpQuery.trim();
  D(null);
  if(target==='院校搜索'){SetSchoolBrowse({...emptySchoolBrowse,q,catalog:q?'all':'focused'});S('院校搜索');return}
  if(target==='导师搜索'){SetMentorBrowse({q,school:'全部',related:false,page:1,region:'全部',direction:'全部'});S('导师搜索');return}
  Q(q);R('全部');ProgramLocation('全部');Direction('全部');StudyMode('全部');Degree('全部');OnlyFav(false);Due('全部');Sort('相关');ProgramPage(1);S('项目探索');
 }
 function openView(label:typeof viewItems[number]['label']){
  D(null);
  if(label==='API 接入'){S('升学顾问');openSettings('api');return}
  if(label==='院校搜索')SetSchoolBrowse(emptySchoolBrowse);
  if(label==='导师搜索')SetMentorBrowse({q:'',school:'全部',related:false,page:1,region:'全部',direction:'全部'});
  S(label);
 }
 async function openSchoolPage(school:string){
  const label=schoolDisplayName(school)||school;
  try{
   const data=await loadCatalog() as {id:string;name:string;aliases:string[]}[];
   const resolve=institutionResolver(data);
   const id=resolve(school)||resolve(label)||'';
   SetSchoolBrowse({...emptySchoolBrowse,q:id?'':label,id,catalog:id?'focused':'all'});
  }catch{
   SetSchoolBrowse({...emptySchoolBrowse,q:label,catalog:'all'});
  }
  D(null);S('院校搜索');
 }
 async function exportFavorites(){
  const rows=programs.filter(p=>fav.includes(p.id)).map(p=>({school:schoolDisplayName(p.school)||p.school,name:p.name,degree:p.degree,deadline:p.deadline,cost:p.cost}));
  const text=favoriteExportText(rows);
  try{await navigator.clipboard.writeText(text);SetExported(true)}catch{
   const input=document.createElement('textarea');input.value=text;document.body.appendChild(input);input.select();
   try{document.execCommand('copy');SetExported(true)}catch{SetExported(false)}
   input.remove();
  }
  window.setTimeout(()=>SetExported(false),2000);
 }
 async function copyLink(){
  const url=window.location.origin+toQuery(record);
  try{await navigator.clipboard.writeText(url);SetCopied(true)}catch{
   const input=document.createElement('textarea');input.value=url;document.body.appendChild(input);input.select();
   try{document.execCommand('copy');SetCopied(true)}catch{SetCopied(false)}
   input.remove();
  }
  window.setTimeout(()=>SetCopied(false),2000);
 }
 function openLookup(){S('项目探索');D(null);SetLookupOpen(true);window.setTimeout(()=>scrollIntoViewSmooth(document.getElementById('lookup'),'start'),0)}
 function pickCommand(hit:CommandHit){
  SetPaletteOpen(false);
  if(hit.kind==='view'&&hit.view){openView(hit.view as typeof viewItems[number]['label']);return}
  if(hit.kind==='school'&&hit.schoolId){SetSchoolBrowse({...emptySchoolBrowse,id:hit.schoolId,catalog:'all'});D(null);S('院校搜索');return}
  if(hit.kind==='program'&&hit.programId){D(hit.programId);S('项目探索');return}
  if(hit.kind==='mentor'){SetMentorBrowse({q:hit.mentorQuery||'',school:hit.mentorSchool||'全部',related:false,page:1,region:'全部',direction:'全部'});D(null);S('导师搜索')}
 }
 async function copyCompareSummary(){
  const rows=selected.map(program=>({
   school:schoolDisplayName(program.school)||program.school,
   name:program.name,
   deadline:program.deadline,
   cost:program.cost,
   requirement:program.requirement,
   url:programOfficialUrl(program),
  }));
  const text=compareSummaryText(rows);
  try{await navigator.clipboard.writeText(text);SetCopiedCompare(true)}catch{
   const input=document.createElement('textarea');input.value=text;document.body.appendChild(input);input.select();
   try{document.execCommand('copy');SetCopiedCompare(true)}catch{SetCopiedCompare(false)}
   input.remove();
  }
  window.setTimeout(()=>SetCopiedCompare(false),2000);
 }
 const availableDirections=useMemo(()=>{const candidates=programs.filter(p=>(region==='全部'||p.region===region)&&(programLocation==='全部'||programCountry(p)===programLocation)&&(degree==='全部'||p.degree===degree)&&programSearchText(p).toLowerCase().includes(query.trim().toLowerCase()));const options=programDirections(candidates);return direction!=='全部'&&!options.includes(direction)?[direction,...options]:options},[programs,region,programLocation,degree,query,direction]);
 const filtered=useMemo(()=>{
  const rows=programs.filter(p=>(region==='全部'||p.region===region)&&(programLocation==='全部'||programCountry(p)===programLocation)&&matchesProgramFilters(p,direction,studyMode)&&(degree==='全部'||p.degree===degree)&&matchesDeadlineFilter(p,due)&&(!onlyFav||fav.includes(p.id))&&programSearchText(p).toLowerCase().includes(query.trim().toLowerCase()));
  if(sort==='截止日期')return [...rows].sort((a,b)=>compareProgramsByDeadline(a,b));
  if(sort==='核验')return [...rows].sort(compareProgramsByVerified);
  if(sort==='学校')return [...rows].sort(compareProgramsBySchool);
  return [...rows].sort((a,b)=>relevance(profile||blankProfile,{school:b.school,text:programText(b),region:b.region}).score-relevance(profile||blankProfile,{school:a.school,text:programText(a),region:a.region}).score);
 },[query,region,programLocation,direction,studyMode,degree,due,sort,onlyFav,fav,programs,profile]);
 const currentProgramPage=clampPage(programPage,filtered.length,programPageSize);
 useEffect(()=>{if(page==='项目探索'&&currentProgramPage!==programPage)ProgramPage(currentProgramPage)},[page,currentProgramPage,programPage]);
 useEffect(()=>{
  if(page!=='项目探索'||detail)return;
  if(query.trim()||region!=='全部'||programLocation!=='全部'||direction!=='全部'||studyMode!=='全部'||degree!=='全部'||(due!=='全部'&&due!=='仍有截止日期')||sort==='学校')SetFiltersOpen(true);
 },[page,detail,query,region,programLocation,direction,studyMode,degree,due,sort]);
 const radarResolve=useMemo(()=>institutionResolver(catalogSchools),[catalogSchools]);
 const upcoming=useMemo(()=>upcomingDeadlinePrograms(programs.filter(p=>!p.isDemo),4),[programs]);
 const visiblePrograms=pageSlice(filtered,currentProgramPage,programPageSize);
 const selected=programs.filter(p=>compare.includes(p.id));
 const item=programs.find(p=>p.id===detail);
 const favoriteRows=programs.filter(p=>fav.includes(p.id));
 const activeProgramFilters=[query.trim()&&`关键词 ${query.trim()}`,region!=='全部'&&region,programLocation!=='全部'&&programLocation,direction!=='全部'&&direction,studyMode!=='全部'&&studyMode,degree!=='全部'&&degree,due!=='全部'&&due,sort!=='相关'&&`排序 ${sort}`,onlyFav&&'只看收藏'].filter(Boolean) as string[];
 const filterChips:FilterChip[]=[
  query.trim()?{id:'q',label:`关键词 ${query.trim()}`,onRemove:()=>{Q('');ProgramPage(1)}}:null,
  region!=='全部'?{id:'region',label:region,onRemove:()=>{R('全部');ProgramPage(1)}}:null,
  programLocation!=='全部'?{id:'place',label:programLocation,onRemove:()=>{ProgramLocation('全部');ProgramPage(1)}}:null,
  direction!=='全部'?{id:'direction',label:direction,onRemove:()=>{Direction('全部');ProgramPage(1)}}:null,
  studyMode!=='全部'?{id:'mode',label:studyMode,onRemove:()=>{StudyMode('全部');ProgramPage(1)}}:null,
  degree!=='全部'?{id:'degree',label:degree,onRemove:()=>{Degree('全部');ProgramPage(1)}}:null,
  due!=='全部'?{id:'due',label:due,onRemove:()=>{Due('全部');ProgramPage(1)}}:null,
  sort!=='相关'?{id:'sort',label:programSortLabels[sort as keyof typeof programSortLabels]||`排序 ${sort}`,onRemove:()=>{Sort('相关');ProgramPage(1)}}:null,
  onlyFav?{id:'fav',label:'仅看已收藏',onRemove:()=>{OnlyFav(false);ProgramPage(1)}}:null,
 ].filter(Boolean) as FilterChip[];
 if(!ready)return <MotionRoot><main className="plain-page" role="status">正在读取页面。</main></MotionRoot>;
 const active=profile||blankProfile;
 const tips=profileTips(active);
 const note=programStatusNote(dataStatus);
 const shownItem=item?presentSchoolName(item.school,schoolDisplayName(item.school)):null;
 const showProgramNote=page==='总览'||page==='项目探索'||page==='项目比较'||page==='院校搜索';
 const programNote=dataStatus==='loading'?'正在读取项目。':dataStatus==='error'||dataStatus==='demo'||dataStatus==='partial'?note:'';
 const radarCounts=radarFilterCounts(radarSources,radarQuery);
 const radarRows=radarSources.filter(s=>matchesRadarFilter(s,radarFilter)&&matchesRadarQuery(s,radarQuery));
 const visibleTasks=filterActionTasks(tasks,taskFilter);
 const doneCount=completedActionCount(tasks);
 const compareRows=selected.length?[
  {label:'项目',values:selected.map(x=>`${schoolDisplayName(x.school)||x.school} ${x.name}`),cells:selected.map(x=>{const shown=presentSchoolName(x.school,schoolDisplayName(x.school));return <>{shown.primary} <TitleName name={x.name}/><span className="compare-col-actions"><button type="button" className="text-link" aria-pressed={fav.includes(x.id)} onClick={()=>favorite(x.id)}>{favoriteToggleLabel(fav.includes(x.id))}</button><button type="button" className="text-link compare-remove" onClick={()=>toggle(x.id)}>移出比较</button></span></>})},
  {label:'校名原文',values:selected.map(x=>presentSchoolName(x.school,schoolDisplayName(x.school)).note||'—'),cells:selected.map(x=>presentSchoolName(x.school,schoolDisplayName(x.school)).note||'—')},
  {label:'地区',values:selected.map(x=>`${x.region} · ${programCountry(x)}`),cells:selected.map(x=>`${x.region} · ${programCountry(x)}`)},
  {label:'学位',values:selected.map(x=>x.degree||'待核实'),cells:selected.map(x=>x.degree||'待核实')},
  {label:'来源与核验',values:selected.map(verifiedText),cells:selected.map(verifiedText)},
  {label:'方向',values:selected.map(x=>x.directions?.length?`收录 ${x.directions.length} 条，见详情`:x.direction||'待核实'),cells:selected.map(x=>x.directions?.length?`收录 ${x.directions.length} 条，见详情`:x.direction||'待核实')},
  {label:'截止日期',values:selected.map(x=>`${x.deadline||'待核实'}${deadlineNoteBeside(x.intake,x.deadlineNote)||''}${deadlineMayHavePassed(x.deadline)?'；可能已过':''}`),cells:selected.map(x=><>{x.deadline||'待核实'}<Parenthetical text={deadlineNoteBeside(x.intake,x.deadlineNote)}/>{deadlineMayHavePassed(x.deadline)?'；可能已过':''}</>)},
  {label:'费用',values:selected.map(x=>x.cost||'待核实'),cells:selected.map(x=><FactText text={x.cost}/>)},
  {label:'要求',values:selected.map(x=>x.requirement||'待核实'),cells:selected.map(x=><FactText text={x.requirement}/>)},
 ]:[];
 const visibleCompareRows=filterCompareRows(compareRows,onlyDiff&&selected.length>=2);
 const navCounts={
  '项目比较':compare.length?`${compare.length}/4`:undefined,
  '行动清单':tasks.length?String(tasks.length):undefined,
  '项目探索':fav.length?String(fav.length):undefined,
 };
 const showBackToTop=page==='项目探索'||page==='院校搜索'||page==='导师搜索'||page==='信息雷达';
 const compareTrayVisible=compare.length>0&&page!=='项目比较';
 function closeProfile(){SetEditing(false);window.setTimeout(()=>profileButton.current?.focus(),0)}
 function saveProfile(next:Profile){SetProfile(next);closeProfile();try{localStorage.setItem('gp-profile',JSON.stringify(next))}catch{}SetFlash('已保存学习背景')}
 function saveProfileFromSettings(next:Profile){SetProfile(next);try{localStorage.setItem('gp-profile',JSON.stringify(next))}catch{}SetFlash('已保存学习背景')}
 return <MotionRoot><div className="app-shell"><a className="skip-link" href="#content">跳到主要内容</a><aside className="sidebar"><div className="sidebar-scroll"><div className="brand"><div className="brand-copy"><strong>GradPilot</strong><span>升学资料</span></div><div className="brand-tools"><SiteTools compact copied={copied} onCopy={()=>void copyLink()} onSettings={()=>openSettings('theme')}/></div></div><SiteNav page={page} counts={navCounts} onOpen={openView} onSearch={()=>SetPaletteOpen(true)}/></div><SiteTools copied={copied} onCopy={()=>void copyLink()} onSettings={()=>openSettings('theme')}/></aside><main className="main-area" id="content"><header className="topbar"><b>{page}</b><div className="top-actions"><ProfileButton profile={active} open={editingProfile} buttonRef={profileButton} onToggle={()=>editingProfile?closeProfile():SetEditing(true)}/></div></header>
<ProfileEditor profile={active} open={editingProfile} onClose={closeProfile} onSave={saveProfile}/>
<SettingsPanel open={settingsOpen} initialTab={settingsTab} onClose={()=>SetSettingsOpen(false)} profile={active} onSaveProfile={saveProfileFromSettings} favCount={fav.length} compareCount={compare.length} taskCount={tasks.length} onClearFav={()=>{F([]);localStorage.setItem('gp-fav','[]');SetFlash('已清空收藏')}} onClearCompare={()=>{C([]);SetFlash('已清空比较')}} onClearTasks={()=>{persistTasks([]);SetFlash('已清空行动清单')}} onOpenAbout={()=>{S('关于数据');D(null)}} onOpenAdmin={()=>{S('管理后台');D(null)}}/>
<CommandPalette open={paletteOpen} programs={programs.filter(p=>!p.isDemo)} schools={paletteSchools} mentors={paletteMentors} officialSchools={officialSchoolNames} loading={paletteLoading} onClose={()=>SetPaletteOpen(false)} onPick={pickCommand}/><div className={`${page==='项目比较'?'content-wrap compare-wrap':page==='升学顾问'||page==='关于数据'||page==='管理后台'||(page==='项目探索'&&item&&shownItem)?'content-wrap reading-wrap':'content-wrap'}${compare.length>0&&page!=='项目比较'?' has-compare-tray':''}`}>{copied&&<p className="sr-only" role="status">已复制本页链接。</p>}<FadeNote show={!!flash} className="flash-note" role="status">{flash}</FadeNote>{showProgramNote&&programNote?<p className={dataStatus==='error'||dataStatus==='partial'||dataStatus==='demo'?'status-line is-alert':'status-line'} role={dataStatus==='error'?'alert':'status'}>{programNote}</p>:null}
<ViewPane id={page}>
{page==='总览'&&<><header className="page-intro"><h1><span className="phrase">查计算机、</span><span className="phrase">人工智能方向的</span><span className="phrase">研究生信息</span></h1><p className="page-lead">内地推免和统考，以及港澳、海外硕博项目。</p></header>
<section className="jump-search bubble-panel"><h2>快捷查找</h2><SearchField label="快捷查找" placeholder="学校、项目或导师" value={jumpQuery} onChange={SetJumpQuery} onEnter={()=>jumpSearch('项目探索')}/><div className="home-entry-grid"><button type="button" className="bubble-card home-entry" onClick={()=>jumpSearch('院校搜索')}><strong>搜院校</strong><span>按名称查找学校，并查看已收录项目和师资。</span></button><button type="button" className="bubble-card home-entry" onClick={()=>jumpSearch('项目探索')}><strong>搜项目</strong><span>筛选已经收录的推免、统考与海外项目。</span></button><button type="button" className="bubble-card home-entry" onClick={()=>jumpSearch('导师搜索')}><strong>搜导师</strong><span>按学校分组查看已打开的师资名录。</span></button><button type="button" className="bubble-card home-entry" onClick={openLookup}><strong>查官网入口</strong><span>打开已核对的学校或通知官网。</span></button></div></section>
{upcoming.length>0&&<section className="upcoming-block"><h2>近期截止项目</h2><ul className="entry-list program-grid">{upcoming.map((p,index)=><StaggerItem key={p.id} index={index} className="program-card"><div className="card-top"><button type="button" className="card-school" onClick={()=>void openSchoolPage(p.school)}>{presentSchoolName(p.school,schoolDisplayName(p.school)).primary}</button><span className="card-pills">{soonNote(p.deadline)&&<span className="pill pill-soon">{deadlineSoonLabel(p.deadline)}</span>}</span></div><h2 className="entry-title"><TitleName name={p.name}/></h2><p className="card-deadline">截止 <span className="num date-keep">{p.deadline}</span></p><p className="entry-actions card-actions"><button className="pill-btn" onClick={()=>{D(p.id);S('项目探索')}}>查看详情</button></p></StaggerItem>)}</ul></section>}
<details className="fold"><summary>可以先做的事</summary><p className="muted">{active.school||active.major?`${active.school||'学校未填'} · ${active.major||'专业未填'} · ${active.year} · ${active.goal}`:'还没填学校和专业。下面是通用步骤。'}</p><ol className="compact-steps">{tips.map(tip=><li key={tip}>{tip}</li>)}</ol></details>
<section><h2>记在这台浏览器里的</h2><div className="home-stat-grid"><p className="bubble-card stat-card"><span>收藏的项目</span><b>{fav.length}</b></p><p className="bubble-card stat-card"><span>行动清单</span><b>{tasks.length}</b></p></div>{favoriteRows.length>0&&<ul className="entry-list program-grid">{favoriteRows.slice(0,6).map((p,index)=><ProgramCard key={p.id} program={p} index={index} fav={fav} compare={compare} taskAdded={hasActionTask(tasks,programTaskOf(p))} onDetail={id=>{D(id);S('项目探索')}} onFavorite={favorite} onCompare={toggle} onTask={addProgramTask} onOpenSchool={school=>void openSchoolPage(school)}/>)}</ul>}{favoriteRows.length>6&&<p className="muted">首页只列出前 6 条。完整清单在项目页打开「只看收藏」。</p>}<p className="entry-actions card-actions"><button className="pill-btn" onClick={()=>{OnlyFav(true);S('项目探索')}}>去看收藏</button><button className="pill-btn" onClick={()=>S('项目探索')}>去项目列表</button><button className="pill-btn" onClick={()=>S('行动清单')}>去行动清单</button>{fav.length>0&&<button className="pill-btn" onClick={()=>void exportFavorites()}>{exported?'清单已复制':'复制收藏清单'}</button>}</p></section></>}
{page==='院校搜索'&&<SchoolExplorer programs={programs} programStatus={dataStatus} onRetryPrograms={()=>Refresh(n=>n+1)} onProgram={id=>{D(id);S('项目探索')}} onSchoolPrograms={openSchoolPrograms} onSchoolMentors={openMentors} browse={schoolBrowse} onBrowse={SetSchoolBrowse}/>}
{page==='导师搜索'&&<MentorExplorer profile={active} browse={mentorBrowse} onBrowse={SetMentorBrowse} onOpenSchool={school=>void openSchoolPage(school)} onAddTask={addMentorTask} taskAdded={person=>hasActionTask(tasks,mentorTaskOf(person))}/>}
{page==='项目探索'&&<ViewPane id={item&&shownItem?`program-${item.id}`:'program-list'}>{item&&shownItem?<article><button className="text-link back-link" onClick={()=>D(null)}>返回列表</button><header className="detail-hero"><p className="kicker"><button className="text-link" onClick={()=>void openSchoolPage(item.school)}>{shownItem.primary}</button></p>{shownItem.note&&<p className="name-note">{shownItem.note}</p>}<h1 className="entry-title"><TitleName name={item.name}/></h1><p className="index-meta">{item.region||'地区待核实'} · {programCountry(item)} · {item.degree||'学位待核实'}</p>{soonNote(item.deadline)&&<p className="status-line is-alert" role="status">{deadlineSoonLabel(item.deadline)}</p>}{passedNote(item.deadline)}{earlierRoundNote(item)}{verificationMayBeStale(item.verifiedAt)&&<p className="status-line" role="status">距上次核验或提取已超过 45 天。</p>}</header><div className="detail-stack"><section><h2>关键信息</h2><dl className="fact-list"><div><dt>入学周期</dt><dd>{item.intake||'待核实'}</dd></div>{!!item.studyModes?.length&&<div><dt>学习方式</dt><dd>{item.studyModes.join('、')}</dd></div>}<div><dt>申请截止</dt><dd><span className="num date-keep">{item.deadline||'待核实'}</span>{soonNote(item.deadline)}<Parenthetical text={deadlineNoteBeside(item.intake,item.deadlineNote)}/></dd></div><div><dt>费用</dt><dd><FactText text={item.cost||'待核实'}/></dd></div><div><dt>核验</dt><dd>{verifiedText(item)}</dd></div></dl></section><ProgramKeyDates dates={item.keyDates||[]}/>{item.directions&&item.directions.length>0&&<section><h2>官网所列方向</h2>{item.scopeFiltered&&<p className="muted">这里只列出与关注领域直接相关的方向，其余请对照官网。</p>}<p className="muted">各方向的适用条件和学习方式请对照官网。</p><ul className="entry-list">{item.directions.map((d,index)=><StaggerItem key={d.code+'|'+d.name+'|'+d.study_mode} index={index}><b>{d.code?`${d.code} · `:''}{d.name}</b><span>{d.study_mode}{d.note?` · 官网备注：${d.note}`:''}</span></StaggerItem>)}</ul></section>}{!item.directions?.length&&<section><h2>研究方向</h2><p>{item.direction||'待核实'}</p></section>}<section><h2>申请条件</h2><p><FactText text={item.requirement||'待核实'}/></p>{item.requirementUrl&&<p><a className="text-link" href={item.requirementUrl} target="_blank" rel="noopener noreferrer">入学要求官网</a></p>}</section><section><h2>来源</h2>{item.isDemo?<p className="muted">示例项目，没有对应的真实官网或申请时间。</p>:<p className="entry-actions source-links-first">{item.deadlineUrl&&<a className="text-link" href={item.deadlineUrl} target="_blank" rel="noopener noreferrer">申请信息官网</a>}{item.requirementUrl&&<a className="text-link" href={item.requirementUrl} target="_blank" rel="noopener noreferrer">入学要求官网</a>}{item.costUrl&&<a className="text-link" href={item.costUrl} target="_blank" rel="noopener noreferrer">费用来源</a>}</p>}<p className="source-status-line" role="status">{describeSourceStatus(item.id,item.verifiedAt,sourceStatus)}</p><details className="more"><summary>检测口径</summary><p className="muted">页面变化不一定表示招生条件或费用变了。资料不是实时更新，请对照官网。</p><SourceReviewHistory programId={item.id}/></details></section><section><h2>导师</h2><p className="muted">招生和指导资格请在导师页或教师官网核对。名录不是当年招生名单。</p><p className="entry-actions"><button className="text-link" onClick={()=>void openSchoolPage(item.school)}>查看该校院校页</button><button className="text-link" onClick={()=>openMentors(item.school)}>查看该校已收录名录</button><button className="text-link" onClick={()=>S('导师搜索')}>前往导师搜索</button></p></section></div><p className="detail-actions"><button className="action" onClick={()=>favorite(item.id)}>{fav.includes(item.id)?'取消收藏':'收藏项目'}</button><button className="line-btn" aria-pressed={hasActionTask(tasks,programTaskOf(item))} onClick={()=>addProgramTask(item)}>{hasActionTask(tasks,programTaskOf(item))?'已在清单':'加入行动清单'}</button></p></article>:<>
<header className="page-intro"><h1>项目</h1><p className="page-lead">筛选已经收录的项目。</p></header>
<FadeNote show={missingDetail} className="status-line is-alert" role="status">这条链接里的项目不在当前资料里，已回到列表。</FadeNote>
<OfficialLookup initialQuery={lookupQuery} onQuery={SetLookup} open={lookupOpen} onOpen={SetLookupOpen}/>
<h2>已收录项目</h2>
<div className="filter-toolbar">
<div className="filter-bar"><SearchField label="搜索已收录项目" placeholder="学校、简称、项目或研究方向" value={query} onChange={value=>{Q(value);ProgramPage(1);if(value.trim())SetFiltersOpen(true)}}/></div>
<div className="toolbar-row">
<div className="choice-row program-layout-switch" role="group" aria-label="项目展示方式">
<button type="button" aria-pressed={programLayout==='list'} className={programLayout==='list'?'selected':''} onClick={()=>ProgramLayout('list')}>列表{programLayout==='list'&&<ChoiceInk id="program-layout-ink"/>}</button>
<button type="button" aria-pressed={programLayout==='timeline'} className={programLayout==='timeline'?'selected':''} onClick={()=>ProgramLayout('timeline')}>时间线{programLayout==='timeline'&&<ChoiceInk id="program-layout-ink"/>}</button>
</div>
<div className="toolbar-side">
<ChoiceSelect label="排序" value={sort} onChange={changeProgram(Sort)} options={[{value:'相关',label:programSortLabels['相关']},{value:'截止日期',label:programSortLabels['截止日期']},{value:'核验',label:programSortLabels['核验']},{value:'学校',label:programSortLabels['学校']}]}/>
<button type="button" className="pill-btn" aria-pressed={due==='仍有截止日期'} onClick={()=>{Due(due==='仍有截止日期'?'全部':'仍有截止日期');ProgramPage(1)}}>仅看未过截止</button>
<button type="button" className="pill-btn" aria-pressed={onlyFav} onClick={()=>{OnlyFav(!onlyFav);ProgramPage(1)}}>仅看已收藏</button>
<button type="button" className="fold-summary" aria-expanded={filtersOpen} aria-controls="program-filters" onClick={()=>SetFiltersOpen(!filtersOpen)}>筛选条件{activeProgramFilters.length?` · ${activeProgramFilters.length}`:''}</button>
</div>
</div>
<Collapse open={filtersOpen} id="program-filters"><div className="filter-bar"><ChoiceSelect label="选择地区" value={region} onChange={changeProgram(R)} options={[{value:'全部',label:'全部地区'},{value:'国内',label:'国内'},{value:'港澳台',label:'港澳台'},{value:'海外',label:'海外'}]}/><ChoiceSelect label="项目国家或地区" value={programLocation} onChange={changeProgram(ProgramLocation)} options={[{value:'全部',label:'全部国家或地区'},...Array.from(new Set(programs.map(programCountry))).sort().map(x=>({value:x,label:x}))]}/><ChoiceSelect label="选择研究方向" value={direction} onChange={changeProgram(Direction)} options={[{value:'全部',label:'全部方向'},...availableDirections.map(x=>({value:x,label:x}))]}/><ChoiceSelect label="学习方式" value={studyMode} onChange={changeProgram(StudyMode)} options={[{value:'全部',label:'全部学习方式'},{value:'全日制',label:'全日制'},{value:'非全日制',label:'非全日制'},{value:'未标注',label:'学习方式未标注'}]}/><ChoiceSelect label="选择学位" value={degree} onChange={changeProgram(Degree)} options={[{value:'全部',label:'全部学位'},...Array.from(new Set(programs.map(p=>p.degree).filter(Boolean))).sort().map(x=>({value:x,label:x}))]}/><ChoiceSelect label="截止状态" value={due} onChange={changeProgram(Due)} options={[{value:'全部',label:'全部截止状态'},{value:'仍有截止日期',label:'仍有截止日期'},{value:'可能已过',label:'截止可能已过'},{value:'截止待核实',label:'截止待核实'}]}/>{activeProgramFilters.length>0&&<button className="pill-btn" onClick={clearProgramFilters}>清空筛选</button>}</div></Collapse>
</div>
<FilterChips chips={filterChips}/>
{onlyFav&&fav.length>0&&<p className="entry-actions card-actions"><button className="pill-btn" onClick={()=>void exportFavorites()}>{exported?'清单已复制':'复制收藏清单'}</button>{confirmClearFav?<><button className="pill-btn" onClick={()=>{F([]);localStorage.setItem('gp-fav','[]');SetConfirmClearFav(false)}}>确认清空收藏</button><button className="pill-btn" onClick={()=>SetConfirmClearFav(false)}>取消</button></>:<button className="pill-btn" onClick={()=>SetConfirmClearFav(true)}>清空收藏</button>}</p>}
<p className="result-count" role="status">当前 {filtered.length} 个项目{filtered.length>programPageSize?`，第 ${currentProgramPage} / ${Math.max(1,Math.ceil(filtered.length/programPageSize))} 页`:''} <button className="text-link" onClick={()=>Refresh(refresh+1)}>重新读取资料</button></p>
{filtered.length===0?<p className="empty" role="status">{onlyFav?(fav.length?'当前筛选下没有已收藏的项目。可以清空筛选，或关闭「只看收藏」。':'这台浏览器还没有收藏。可以先在项目列表里收藏。'):'没有匹配的项目。可以换关键词，清空筛选，或打开上面的官网入口。'}</p>:programLayout==='timeline'?<><ProgramTimeline programs={filtered} fav={fav} compare={compare} taskAdded={p=>hasActionTask(tasks,programTaskOf(p))} onDetail={D} onFavorite={favorite} onCompare={toggle} onTask={addProgramTask} onOpenSchool={school=>void openSchoolPage(school)}/><SourceCoverage/></>:<><ul className="entry-list program-grid">{visiblePrograms.map((p,index)=><ProgramCard key={p.id} program={p} index={index} fav={fav} compare={compare} taskAdded={hasActionTask(tasks,programTaskOf(p))} reasons={sort==='相关'?relevance(active,{school:p.school,text:programText(p),region:p.region}).reasons:[]} onDetail={D} onFavorite={favorite} onCompare={toggle} onTask={addProgramTask} onOpenSchool={school=>void openSchoolPage(school)}/>)}</ul>{filtered.length>programPageSize&&<div className="pager"><button className="pill-btn" disabled={currentProgramPage===1} onClick={()=>{ProgramPage(currentProgramPage-1);scrollPageTop()}}>上一页</button><span>第 {currentProgramPage} 页，共 {Math.ceil(filtered.length/programPageSize)} 页</span><button className="pill-btn" disabled={currentProgramPage>=Math.ceil(filtered.length/programPageSize)} onClick={()=>{ProgramPage(currentProgramPage+1);scrollPageTop()}}>下一页</button></div>}<SourceCoverage/></>}
</>}</ViewPane>}
{page==='项目比较'&&<><header className="page-intro"><h1>项目比较</h1><p className="page-lead">最多对照 4 个已收录项目。</p></header>{selected.length===0?<p className="empty">还没有选择项目。 <button className="text-link" onClick={()=>S('项目探索')}>去选项目</button></p>:<><div className="compare-toolbar">{selected.length>=2&&<button type="button" className="line-btn" aria-pressed={onlyDiff} onClick={()=>SetOnlyDiff(!onlyDiff)}>{onlyDiff?'显示全部行':'只看差异'}</button>}<button type="button" className={copiedCompare?'text-link copy-link is-copied':'text-link copy-link'} onClick={()=>void copyCompareSummary()}><span className="copy-swap"><span className="is-idle">复制比较摘要</span><span className="is-done">已复制</span></span></button></div><div className="compare-stack">{selected.map(x=>{const shown=presentSchoolName(x.school,schoolDisplayName(x.school));const fields=visibleCompareRows.filter(row=>row.label!=='项目');return <section key={x.id}><h2>{shown.primary}</h2>{shown.note&&(!onlyDiff||visibleCompareRows.some(row=>row.label==='校名原文'))&&<p className="name-note">{shown.note}</p>}<p className="entry-title"><TitleName name={x.name}/></p><p className="entry-actions"><button type="button" className="text-link" aria-pressed={fav.includes(x.id)} onClick={()=>favorite(x.id)}>{favoriteToggleLabel(fav.includes(x.id))}</button><button type="button" className="text-link" onClick={()=>toggle(x.id)}>移出比较</button></p><dl className="fact-list">{fields.filter(row=>row.label!=='校名原文').map(row=>{const index=selected.findIndex(item=>item.id===x.id);return <div key={row.label}><dt>{row.label}</dt><dd>{row.cells[index]}</dd></div>})}</dl></section>})}</div><div className="table-wrap compare-table-wrap"><table className="compare-table"><caption>已选 {selected.length} 个项目</caption><tbody>{visibleCompareRows.map(row=><tr key={row.label}><th scope="row">{row.label}</th>{row.cells.map((value,index)=><td key={selected[index]?.id||index}>{value}</td>)}</tr>)}</tbody></table></div><p className="entry-actions">{selected.map(x=><button key={x.id} className="text-link" onClick={()=>{D(x.id);S('项目探索')}}>查看详情：{x.name}</button>)}<button className="text-link" onClick={()=>C([])}>清空比较</button></p></>}</>}
{page==='信息雷达'&&<><header className="page-intro"><h1>信息雷达</h1><p className="page-lead">人工整理的官网入口，每条有核验日期。</p></header><div className="filter-toolbar"><div className="filter-bar"><SearchField id="radar-search" label="搜索信息雷达" placeholder="院校、简称、标题或摘要" value={radarQuery} onChange={RadarQuery}/></div><div className="choice-row radar-filters" role="group" aria-label="筛选信息来源">{radarFilterLabels.map(f=><button key={f} type="button" aria-pressed={radarFilter===f} className={radarFilter===f?'selected':''} onClick={()=>RadarFilter(f)}>{f}<span className="choice-count">{radarCounts[f]}</span>{radarFilter===f&&<ChoiceInk id="radar-ink"/>}</button>)}</div></div><ViewPane id={`radar-${radarFilter}-${radarQuery}`}><p className="result-count">{radarRows.length} 个来源</p>{radarRows.length===0?<p className="empty" role="status">{radarQuery.trim()?'没有匹配的来源。可以清空搜索，或换一个分类。':'这一类暂时没有来源。'}</p>:<ul className="entry-list radar-grid">{radarRows.map((source,index)=>{const mapped=radarSchoolOf(source.institution);const schoolId=mapped.school?(radarResolve(mapped.school)||radarResolve(mapped.label)||radarResolve(source.institution)||''):'';return <StaggerItem key={source.id} index={index} className="radar-card"><div className="card-top">{schoolId?<button type="button" className="pill school-pill" onClick={()=>{SetSchoolBrowse({...emptySchoolBrowse,id:schoolId,catalog:'all'});D(null);S('院校搜索')}}>{mapped.label}</button>:<span className="pill">{mapped.label}</span>}<span className="card-pills"><span className="pill">{source.category}</span><span className="pill">{source.kind}</span></span></div><h2>{source.title}</h2><p className="index-meta">{source.published?`${source.published} · `:''}核验于 <span className="num date-keep">{source.verified}</span></p><details className="more"><summary>摘要</summary><p>{source.description}</p><p className="index-meta">{source.institution}</p></details>{verificationMayBeStale(source.verified)&&<p className="status-line" role="status">距上次核验已超过 45 天。</p>}<p className="entry-actions card-actions"><a className="pill-btn" href={source.url} target="_blank" rel="noopener noreferrer">访问官网</a></p></StaggerItem>})}</ul>}</ViewPane></>}
{page==='升学顾问'&&<><header className="page-intro"><h1>升学顾问</h1><p className="page-lead">整理思路。问题会发给当前接入的智能体，请勿写入敏感个人信息。</p><p className="advisor-api-bar"><button type="button" className="advisor-api-pill" onClick={()=>openSettings('api')}>{agentHint}</button></p></header><section className="advisor-panel"><AdvisorPrompts onPick={prompt=>{Question(prompt);window.setTimeout(()=>questionBox.current?.focus(),0)}}/><label className="profile-field">问题<textarea ref={questionBox} aria-label="问题" maxLength={1200} value={question} onChange={e=>Question(e.target.value)} placeholder="例如：我可以怎样开始准备科研？"/></label><p className="entry-actions"><button className="action" disabled={asking||!question.trim()} onClick={async()=>{Asking(true);Answer('');try{let agent:AgentConnection|null=null;try{agent=activeAgent(readAgentStore(localStorage.getItem(AGENT_STORE_KEY)))}catch{}const r=await fetch('/api/advisor',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(agent?{question,agent:{provider:agent.provider,baseUrl:agent.baseUrl,apiKey:agent.apiKey,model:agent.model}}:{question})});const data=await r.json();Answer(r.ok?data.answer:data.error||'服务暂不可用。')}catch{Answer('服务暂不可用。')}finally{Asking(false)}}}>{asking?'正在发送…':'发送问题'}</button></p><AnimatePresence initial={false}>{answer&&<motion.p key={answer} className="answer" role="status" initial={reduceMotion?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={reduceMotion?undefined:{opacity:0,y:-4}} transition={reduceMotion?{duration:0}:{duration:0.22}}>{answer}</motion.p>}</AnimatePresence></section></>}
{page==='API 接入'&&<><header className="page-intro"><h1>升学顾问</h1><p className="page-lead">接口配置已收到设置里。正在打开 API 接入。</p></header></>}
{page==='行动清单'&&<><header className="page-intro"><h1>行动清单</h1><p className="page-lead">只保存在这台浏览器。 <button className="text-link" onClick={()=>SetEditing(true)}>修改学习背景</button></p></header><section><h2>要做的事</h2><div className="lookup-row"><input aria-label="新的行动" value={task} onChange={e=>Task(e.target.value)} placeholder="例如：核对目标学院今年的推免通知" onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addTypedTask()}}}/><button className="action" onClick={addTypedTask}>添加</button></div><div className="choice-row task-filters" role="group" aria-label="筛选行动清单">{actionFilters.map(f=><button key={f} type="button" aria-pressed={taskFilter===f} className={taskFilter===f?'selected':''} onClick={()=>SetTaskFilter(f)}>{f}{taskFilter===f&&<ChoiceInk id="task-ink"/>}</button>)}</div>{doneCount>0&&<p className="entry-actions card-actions">{confirmClearDone?<><button className="pill-btn" onClick={()=>{persistTasks(clearCompletedTasks(tasks));SetConfirmClearDone(false);SetFlash('已清理完成项')}}>确认清理已完成</button><button className="pill-btn" onClick={()=>SetConfirmClearDone(false)}>取消</button></>:<button className="pill-btn" onClick={()=>SetConfirmClearDone(true)}>清理已完成</button>}</p>}{tasks.length===0?<p className="empty">还没有任务。可以从项目详情加入一条核对事项。</p>:visibleTasks.length===0?<p className="empty" role="status">{taskFilter==='已完成'?'还没有已完成的事项。':'当前没有待办事项。'}</p>:<ul className="entry-list task-list task-grid"><AnimatePresence initial={false}>{visibleTasks.map(entry=><motion.li key={entry.text} layout={!reduceMotion} initial={reduceMotion?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={reduceMotion?undefined:{opacity:0,y:-6}} transition={reduceMotion?{duration:0}:{duration:0.2}} className={entry.done?'task-card is-done':'task-card'}><label className="task-check"><input type="checkbox" checked={entry.done} onChange={()=>persistTasks(toggleActionTask(tasks,entry.text))}/><span>{entry.text}</span></label><button className="pill-btn" onClick={()=>persistTasks(removeActionTask(tasks,entry.text))}>移除</button></motion.li>)}</AnimatePresence></ul>}</section></>}
{page==='管理后台'&&<><header className="page-intro"><h1>管理后台</h1><p className="page-lead">查看监测记录和数据源。</p></header><p><Link className="action" href="/admin">前往登录</Link></p></>}
{page==='关于数据'&&<><header className="page-intro"><h1>关于数据</h1></header><section className="about-core"><p>资料来源于官网人工核验，并标明核验日期。</p><p>官网没有写明的费用、截止日期、方向和名额，标为待核实。</p><p>这里不估计录取概率。</p><p>费用、截止日期和招生资格以官网原文为准。</p></section><p className="stat-line"><span>已收录项目</span><b>{programs.filter(p=>!p.isDemo).length}</b></p><details className="more"><summary>资料来源</summary><dl className="fact-list"><div><dt>院校目录</dt><dd>内地用教育部普通高校名单，海外用 ROR 教育类机构数据。</dd></div><div><dt>项目与师资</dt><dd>人工核验记录和官网目录提取分开标注。名录不等于当年招生名单。</dd></div></dl></details></>}
</ViewPane>
<CompareTray count={compare.length} visible={compareTrayVisible} onOpen={()=>S('项目比较')} onClear={()=>C([])}/>
{showBackToTop&&<BackToTop raised={compareTrayVisible}/>}
</div></main></div></MotionRoot>;
}
