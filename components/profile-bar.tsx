'use client';
import {useEffect,useRef,useState,type FormEvent,type KeyboardEvent as ReactKeyboardEvent} from 'react';
import {blankProfile,type Profile} from '@/lib/profile';
import ChoiceSelect from '@/components/choice-select';
import {Collapse} from '@/components/motion-ui';

export function profileLabel(profile:Profile){
 return `${profile.school||'填写学校'} · ${profile.major||'填写专业'}`;
}

export function ProfileButton({
 profile,
 open,
 onToggle,
 buttonRef,
}:{
 profile:Profile;
 open:boolean;
 onToggle:()=>void;
 buttonRef?:React.RefObject<HTMLButtonElement|null>;
}){
 const label=profileLabel(profile);
 return <button ref={buttonRef} type="button" className="top-profile" onClick={onToggle} title="填写学校和专业，只保存在这台浏览器。" aria-expanded={open} aria-controls="profile-editor" aria-label={`修改学习背景：${label}`}>{label}</button>;
}

export function ProfileEditor({
 profile,
 open,
 onClose,
 onSave,
}:{
 profile:Profile;
 open:boolean;
 onClose:()=>void;
 onSave:(profile:Profile)=>void;
}){
 const [draft,setDraft]=useState<Profile>(profile);
 const schoolRef=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(open){setDraft(profile);window.setTimeout(()=>schoolRef.current?.focus(),0)}},[open,profile]);
 useEffect(()=>{
  if(!open)return;
  function onKey(event:KeyboardEvent){
   if(event.key==='Escape'){event.preventDefault();onClose()}
  }
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[open,onClose]);
 function save(event?:FormEvent){
  event?.preventDefault();
  onSave({school:draft.school.trim(),major:draft.major.trim(),year:draft.year,goal:draft.goal});
 }
 function onFieldKey(event:ReactKeyboardEvent<HTMLInputElement>){
  if(event.key==='Enter'){event.preventDefault();save()}
 }
 return <Collapse open={open} id="profile-editor">
  <form className="profile-editor" onSubmit={save}>
   <div className="profile-editor-inner">
    <div className="profile-editor-grid">
     <label>学校<input ref={schoolRef} value={draft.school} maxLength={80} placeholder="例如：四川大学" onChange={e=>setDraft({...draft,school:e.target.value})} onKeyDown={onFieldKey}/></label>
     <label>专业<input value={draft.major} maxLength={80} placeholder="例如：计算机科学与技术" onChange={e=>setDraft({...draft,major:e.target.value})} onKeyDown={onFieldKey}/></label>
     <div className="profile-editor-select"><span>阶段</span><ChoiceSelect label="当前阶段" value={draft.year} onChange={year=>setDraft({...draft,year})} options={['未选择','大一','大二','大三','大四','其他'].map(x=>({value:x,label:x}))}/></div>
     <div className="profile-editor-select"><span>路径</span><ChoiceSelect label="意向路径" value={draft.goal} onChange={goal=>setDraft({...draft,goal})} options={['探索中','国内推免','海外申请','两条路径','其他'].map(x=>({value:x,label:x}))}/></div>
    </div>
    <p className="profile-editor-actions">
     <button type="submit" className="action">保存</button>
     <button type="button" className="text-link" onClick={onClose}>取消</button>
     <button type="button" className="text-link" onClick={()=>setDraft(blankProfile)}>清空</button>
    </p>
    <p className="muted profile-editor-note">只保存在这台浏览器。按 Enter 保存，Esc 取消。</p>
   </div>
  </form>
 </Collapse>;
}
