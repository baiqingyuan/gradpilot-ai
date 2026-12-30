'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {blankProfile,type Profile} from '@/lib/profile';
import {applyTheme,readAppliedTheme,type Theme} from '@/lib/theme';
import ChoiceSelect from '@/components/choice-select';

type ClearKind='fav'|'compare'|'tasks'|null;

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
}){
 const [theme,setTheme]=useState<Theme>('light');
 const [draft,setDraft]=useState<Profile>(profile);
 const [confirm,setConfirm]=useState<ClearKind>(null);
 const closeRef=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  if(!open)return;
  setTheme(readAppliedTheme());
  setDraft(profile);
  setConfirm(null);
  window.setTimeout(()=>closeRef.current?.focus(),0);
 },[open,profile]);
 useEffect(()=>{
  if(!open)return;
  function onKey(event:KeyboardEvent){
   if(event.key==='Escape'){event.preventDefault();onClose()}
  }
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[open,onClose]);
 if(!open)return null;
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
 return <div className="settings-layer">
  <button type="button" className="settings-mask" aria-label="关闭设置" onClick={onClose}/>
  <div className="settings-panel" role="dialog" aria-modal="true" aria-labelledby="settings-title">
   <div className="settings-head">
    <h2 id="settings-title">设置</h2>
    <button ref={closeRef} type="button" className="text-link" onClick={onClose}>关闭</button>
   </div>
   <section className="settings-block">
    <h3>外观</h3>
    <div className="choice-row" role="group" aria-label="外观主题">
     <button type="button" className={theme==='light'?'selected':''} aria-pressed={theme==='light'} onClick={()=>chooseTheme('light')}>浅色</button>
     <button type="button" className={theme==='dark'?'selected':''} aria-pressed={theme==='dark'} onClick={()=>chooseTheme('dark')}>深色</button>
    </div>
   </section>
   <section className="settings-block">
    <h3>学习背景</h3>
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
   </section>
   <section className="settings-block">
    <h3>本地数据</h3>
    <p className="stat-line"><span>收藏的项目</span><b>{favCount}</b></p>
    <p className="stat-line"><span>比较中的项目</span><b>{compareCount}</b></p>
    <p className="stat-line"><span>行动清单</span><b>{taskCount}</b></p>
    <div className="settings-clears">
     {confirm==='fav'?<p className="entry-actions"><button type="button" className="text-link" onClick={()=>clear('fav')}>确认清空收藏</button><button type="button" className="text-link" onClick={()=>setConfirm(null)}>取消</button></p>:<button type="button" className="text-link" disabled={!favCount} onClick={()=>setConfirm('fav')}>清空收藏</button>}
     {confirm==='compare'?<p className="entry-actions"><button type="button" className="text-link" onClick={()=>clear('compare')}>确认清空比较</button><button type="button" className="text-link" onClick={()=>setConfirm(null)}>取消</button></p>:<button type="button" className="text-link" disabled={!compareCount} onClick={()=>setConfirm('compare')}>清空比较</button>}
     {confirm==='tasks'?<p className="entry-actions"><button type="button" className="text-link" onClick={()=>clear('tasks')}>确认清空行动清单</button><button type="button" className="text-link" onClick={()=>setConfirm(null)}>取消</button></p>:<button type="button" className="text-link" disabled={!taskCount} onClick={()=>setConfirm('tasks')}>清空行动清单</button>}
    </div>
   </section>
   <section className="settings-block">
    <h3>关于数据</h3>
    <button type="button" className="text-link" onClick={()=>{onOpenAbout();onClose()}}>查看数据来源与更新</button>
   </section>
  </div>
 </div>;
}
