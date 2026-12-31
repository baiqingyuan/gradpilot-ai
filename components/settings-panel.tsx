'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {AnimatePresence,motion,useReducedMotion} from 'motion/react';
import {blankProfile,type Profile} from '@/lib/profile';
import {THEME_KEY,applyTheme,readStoredTheme,type Theme} from '@/lib/theme';
import ChoiceSelect from '@/components/choice-select';
import FacultySourceBrowser from '@/components/faculty-source-browser';
import AgentApiPanel from '@/components/agent-api-panel';
import {springSoft} from '@/lib/motion';

type ClearKind='fav'|'compare'|'tasks'|null;
type SettingsTab='theme'|'profile'|'faculty'|'api'|'data';

const tabs:{id:SettingsTab;label:string}[]=[
 {id:'theme',label:'外观主题'},
 {id:'profile',label:'升学背景'},
 {id:'faculty',label:'师资来源与目录'},
 {id:'api',label:'API 接入'},
 {id:'data',label:'数据与关于'},
];

function storedTheme():Theme{
 try{return readStoredTheme(localStorage.getItem(THEME_KEY))}catch{return 'light'}
}

export default function SettingsPanel({
 open,
 onClose,
 profile,
 onSaveProfile,
 favCount,
 compareCount,
 taskCount,
 onClearFav,
 onClearCompare,
 onClearTasks,
 onOpenAbout,
 onOpenAdmin,
 initialTab='theme',
}:{
 open:boolean;
 onClose:()=>void;
 profile:Profile;
 onSaveProfile:(profile:Profile)=>void;
 favCount:number;
 compareCount:number;
 taskCount:number;
 onClearFav:()=>void;
 onClearCompare:()=>void;
 onClearTasks:()=>void;
 onOpenAbout:()=>void;
 onOpenAdmin:()=>void;
 initialTab?:SettingsTab;
}){
 const reduce=useReducedMotion();
 const [theme,setTheme]=useState<Theme>('light');
 const [tab,setTab]=useState<SettingsTab>('theme');
 const [draft,setDraft]=useState<Profile>(profile);
 const [confirm,setConfirm]=useState<ClearKind>(null);
 const closeRef=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  if(!open)return;
  const next=storedTheme();
  setTheme(next);
  applyTheme(next);
  setDraft(profile);
  setConfirm(null);
  setTab(initialTab);
  const previous=document.body.style.overflow;
  document.body.style.overflow='hidden';
  window.setTimeout(()=>closeRef.current?.focus(),0);
  return()=>{document.body.style.overflow=previous};
 },[open,profile,initialTab]);
 useEffect(()=>{
  if(!open)return;
  function onKey(event:KeyboardEvent){
   if(event.key==='Escape'){event.preventDefault();onClose()}
  }
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[open,onClose]);
 function chooseTheme(next:Theme){
  setTheme(next);
  applyTheme(next);
 }
 function save(event?:FormEvent){
  event?.preventDefault();
  onSaveProfile({school:draft.school.trim(),major:draft.major.trim(),year:draft.year,goal:draft.goal});
 }
 function clear(kind:ClearKind){
  if(kind==='fav')onClearFav();
  if(kind==='compare')onClearCompare();
  if(kind==='tasks')onClearTasks();
  setConfirm(null);
 }
 return <AnimatePresence>
  {open&&<motion.div
   className="settings-layer"
   initial={reduce?false:{opacity:0}}
   animate={{opacity:1}}
   exit={reduce?undefined:{opacity:0}}
   transition={reduce?{duration:0}:{duration:0.18}}
  >
   <button type="button" className="settings-mask" aria-label="关闭设置" onClick={onClose}/>
   <motion.div
    className="settings-panel"
    role="dialog"
    aria-modal="true"
    aria-labelledby="settings-title"
    initial={reduce?false:{opacity:0,scale:0.96,y:10}}
    animate={{opacity:1,scale:1,y:0}}
    exit={reduce?undefined:{opacity:0,scale:0.98,y:8}}
    transition={reduce?{duration:0}:springSoft}
   >
    <div className="settings-head">
     <h2 id="settings-title">设置</h2>
     <button ref={closeRef} type="button" className="settings-close" aria-label="关闭设置" onClick={onClose}>关闭</button>
    </div>
    <div className="settings-body">
     <nav className="settings-nav" aria-label="设置栏目">
      {tabs.map(item=><button
       key={item.id}
       type="button"
       className={tab===item.id?'settings-nav-btn is-active':'settings-nav-btn'}
       aria-current={tab===item.id?'page':undefined}
       onClick={()=>setTab(item.id)}
      >{item.label}</button>)}
     </nav>
     <div className="settings-content">
      {tab==='theme'&&<section className="settings-block">
       <h3>外观主题</h3>
       <p className="muted">默认使用浅色纸面。只有手动选择后才会改成深色。</p>
       <div className="choice-row settings-theme-row" role="group" aria-label="外观主题">
        <button type="button" className={theme==='light'?'selected':''} aria-pressed={theme==='light'} onClick={()=>chooseTheme('light')}>浅色</button>
        <button type="button" className={theme==='dark'?'selected':''} aria-pressed={theme==='dark'} onClick={()=>chooseTheme('dark')}>深色</button>
       </div>
      </section>}
      {tab==='profile'&&<section className="settings-block">
       <h3>升学背景</h3>
       <form className="settings-profile" onSubmit={save}>
        <label>学校<input value={draft.school} maxLength={80} placeholder="例如：四川大学" onChange={e=>setDraft({...draft,school:e.target.value})}/></label>
        <label>专业<input value={draft.major} maxLength={80} placeholder="例如：计算机科学与技术" onChange={e=>setDraft({...draft,major:e.target.value})}/></label>
        <div className="profile-editor-select"><span>阶段</span><ChoiceSelect label="当前阶段" value={draft.year} onChange={year=>setDraft({...draft,year})} options={['未选择','大一','大二','大三','大四','其他'].map(x=>({value:x,label:x}))}/></div>
        <div className="profile-editor-select"><span>申请方向</span><ChoiceSelect label="申请方向" value={draft.goal} onChange={goal=>setDraft({...draft,goal})} options={['探索中','国内推免','海外申请','两条路径','其他'].map(x=>({value:x,label:x}))}/></div>
        <p className="settings-actions">
         <button type="submit" className="action">保存学习背景</button>
         <button type="button" className="text-link" onClick={()=>setDraft(blankProfile)}>清空</button>
        </p>
       </form>
      </section>}
      {tab==='faculty'&&<section className="settings-block">
       <FacultySourceBrowser/>
      </section>}
      {tab==='api'&&<section className="settings-block">
       <AgentApiPanel compact/>
      </section>}
      {tab==='data'&&<section className="settings-block">
       <h3>数据与关于</h3>
       <p className="stat-line"><span>收藏的项目</span><b>{favCount}</b></p>
       <p className="stat-line"><span>比较中的项目</span><b>{compareCount}</b></p>
       <p className="stat-line"><span>行动清单</span><b>{taskCount}</b></p>
       <div className="settings-clears">
        {confirm==='fav'?<p className="entry-actions"><button type="button" className="text-link" onClick={()=>clear('fav')}>确认清空收藏</button><button type="button" className="text-link" onClick={()=>setConfirm(null)}>取消</button></p>:<button type="button" className="text-link" disabled={!favCount} onClick={()=>setConfirm('fav')}>清空收藏</button>}
        {confirm==='compare'?<p className="entry-actions"><button type="button" className="text-link" onClick={()=>clear('compare')}>确认清空比较</button><button type="button" className="text-link" onClick={()=>setConfirm(null)}>取消</button></p>:<button type="button" className="text-link" disabled={!compareCount} onClick={()=>setConfirm('compare')}>清空比较</button>}
        {confirm==='tasks'?<p className="entry-actions"><button type="button" className="text-link" onClick={()=>clear('tasks')}>确认清空行动清单</button><button type="button" className="text-link" onClick={()=>setConfirm(null)}>取消</button></p>:<button type="button" className="text-link" disabled={!taskCount} onClick={()=>setConfirm('tasks')}>清空行动清单</button>}
       </div>
       <p className="settings-about">
        <button type="button" className="pill-btn" onClick={()=>{onOpenAbout();onClose()}}>关于数据</button>
        <button type="button" className="pill-btn" onClick={()=>{onOpenAdmin();onClose()}}>管理后台</button>
       </p>
      </section>}
     </div>
    </div>
   </motion.div>
  </motion.div>}
 </AnimatePresence>;
}
