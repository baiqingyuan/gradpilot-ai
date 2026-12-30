'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {AnimatePresence,motion,useReducedMotion} from 'motion/react';
import {commandSearchGroups,flattenCommandHits,moveCommandIndex,previewCommandGroups,type CommandHit,type CommandMentor,type CommandSchool} from '@/lib/command-search';
import type {Program} from '@/lib/program';
import {springSoft} from '@/lib/motion';

export default function CommandPalette({
 open,
 programs,
 schools,
 mentors,
 officialSchools,
 loading,
 onClose,
 onPick,
}:{
 open:boolean;
 programs:Program[];
 schools:CommandSchool[];
 mentors:CommandMentor[];
 officialSchools?:string[];
 loading:boolean;
 onClose:()=>void;
 onPick:(hit:CommandHit)=>void;
}){
 const reduce=useReducedMotion();
 const input=useRef<HTMLInputElement>(null);
 const list=useRef<HTMLDivElement>(null);
 const [query,SetQuery]=useState('');
 const [active,SetActive]=useState(0);
 const [expanded,SetExpanded]=useState<Record<string,boolean>>({});
 const groups=useMemo(()=>commandSearchGroups({query,schools,programs,mentors,officialSchools}),[query,schools,programs,mentors,officialSchools]);
 const visible=useMemo(()=>previewCommandGroups(groups,expanded),[groups,expanded]);
 const hits=useMemo(()=>flattenCommandHits(visible),[visible]);
 useEffect(()=>{
  if(!open)return;
  SetQuery('');
  SetActive(0);
  SetExpanded({});
  const timer=window.setTimeout(()=>input.current?.focus(),0);
  const previous=document.body.style.overflow;
  document.body.style.overflow='hidden';
  return()=>{
   window.clearTimeout(timer);
   document.body.style.overflow=previous;
  };
 },[open]);
 useEffect(()=>{SetActive(0);SetExpanded({})},[query]);
 useEffect(()=>{SetActive(index=>Math.min(index,Math.max(0,hits.length-1)))},[hits.length]);
 useEffect(()=>{
  if(!open)return;
  const node=list.current?.querySelector<HTMLElement>('[aria-selected=true]');
  node?.scrollIntoView({block:'nearest'});
 },[active,open,hits.length]);
 useEffect(()=>{
  if(!open)return;
  function onKey(event:KeyboardEvent){
   if(event.key==='Escape'){event.preventDefault();onClose();return}
   if(event.key==='ArrowDown'){event.preventDefault();SetActive(index=>moveCommandIndex(index,1,hits.length));return}
   if(event.key==='ArrowUp'){event.preventDefault();SetActive(index=>moveCommandIndex(index,-1,hits.length));return}
   if(event.key==='Enter'){
    const hit=hits[active];
    if(!hit)return;
    event.preventDefault();
    onPick(hit);
   }
  }
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[open,hits,active,onClose,onPick]);
 return <AnimatePresence>
  {open&&<motion.div
   className="command-layer"
   initial={reduce?false:{opacity:0}}
   animate={{opacity:1}}
   exit={reduce?undefined:{opacity:0}}
   transition={reduce?{duration:0}:{duration:0.16}}
  >
   <button type="button" className="command-mask" aria-label="关闭快速查找" onClick={onClose}/>
   <motion.div
    className="command-panel"
    role="dialog"
    aria-modal="true"
    aria-labelledby="command-title"
    initial={reduce?false:{opacity:0,y:10}}
    animate={{opacity:1,y:0}}
    exit={reduce?undefined:{opacity:0,y:8}}
    transition={reduce?{duration:0}:springSoft}
   >
    <p className="command-kicker" id="command-title">快速查找</p>
    <input
     ref={input}
     className="command-input"
     aria-label="快速查找"
     aria-controls="command-results"
     aria-autocomplete="list"
     placeholder="栏目、院校、项目或导师"
     value={query}
     autoComplete="off"
     onChange={event=>SetQuery(event.target.value)}
    />
    <div className="command-results" id="command-results" role="listbox" ref={list}>
     {hits.length===0?<p className="command-empty" role="status">{query.trim()?(loading?'正在读取资料…':'没有匹配的栏目、院校、项目或导师。'):'输入学校简称、项目或导师姓名。'}</p>:visible.map(group=><section key={group.id} className="command-group">
      <h2>{group.label}</h2>
      <ul>
       {group.hits.map(hit=>{
        const index=hits.findIndex(row=>row.id===hit.id);
        const selected=index===active;
        return <li key={hit.id}>
         <button
          type="button"
          role="option"
          aria-selected={selected}
          className={selected?'command-hit is-active':'command-hit'}
          onMouseEnter={()=>SetActive(index)}
          onClick={()=>onPick(hit)}
         >
          <b>{hit.title}</b>
          <span>{hit.subtitle}</span>
         </button>
        </li>;
       })}
      </ul>
      {group.hidden>0&&<button type="button" className="text-link command-more" onClick={()=>SetExpanded(current=>({...current,[group.id]:true}))}>展开其余 {group.hidden} 条</button>}
     </section>)}
    </div>
    <p className="command-hint">↑↓ 选择 · Enter 打开 · Esc 关闭</p>
   </motion.div>
  </motion.div>}
 </AnimatePresence>;
}
