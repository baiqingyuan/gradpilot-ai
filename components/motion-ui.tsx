'use client';
import {AnimatePresence,LayoutGroup,MotionConfig,motion,useReducedMotion} from 'motion/react';
import {useEffect,useState,type ReactNode} from 'react';
import {chipTransition,collapseTransition,pageExit,pageTransition,springInk,staggerDelay} from '@/lib/motion';

export function MotionRoot({children}:{children:ReactNode}){
 return <MotionConfig reducedMotion="user"><LayoutGroup>{children}</LayoutGroup></MotionConfig>;
}

export function ViewPane({id,children,className}:{id:string;children:ReactNode;className?:string}){
 const reduce=useReducedMotion();
 return <div className="view-stack">
  <AnimatePresence mode="popLayout" initial={false}>
   <motion.div
    key={id}
    className={className?`view-pane ${className}`:'view-pane'}
    initial={reduce?false:{opacity:0,y:8}}
    animate={{opacity:1,y:0}}
    exit={reduce?{opacity:1,y:0}:{opacity:0,y:-4,transition:pageExit}}
    transition={reduce?{duration:0}:pageTransition}
   >{children}</motion.div>
  </AnimatePresence>
 </div>;
}

export function StaggerItem({index,children,className}:{index:number;children:ReactNode;className?:string}){
 const reduce=useReducedMotion();
 return <motion.li
  className={className}
  initial={reduce?false:{opacity:0,y:8}}
  animate={{opacity:1,y:0}}
  transition={reduce?{duration:0}:{duration:0.22,delay:staggerDelay(index),ease:pageTransition.ease}}
 >{children}</motion.li>;
}

export function NavInk(){
 const reduce=useReducedMotion();
 return <motion.span className="nav-ink" layoutId="nav-ink" transition={reduce?{duration:0}:springInk} aria-hidden="true"/>;
}

export function ChoiceInk({id}:{id:string}){
 const reduce=useReducedMotion();
 return <motion.span className="choice-ink" layoutId={id} transition={reduce?{duration:0}:springInk} aria-hidden="true"/>;
}

export function Collapse({open,id,children}:{open:boolean;id?:string;children:ReactNode}){
 const reduce=useReducedMotion();
 const [overflow,setOverflow]=useState<'hidden'|'visible'>(open&&reduce?'visible':'hidden');
 useEffect(()=>{
  if(!open){setOverflow('hidden');return}
  if(reduce)setOverflow('visible');
 },[open,reduce]);
 return <AnimatePresence initial={false}>
  {open&&<motion.div
   id={id}
   className="collapse-body"
   initial={reduce?false:{height:0,opacity:0}}
   animate={{height:'auto',opacity:1}}
   exit={reduce?undefined:{height:0,opacity:0}}
   transition={reduce?{duration:0}:collapseTransition}
   style={{overflow}}
   onAnimationStart={()=>setOverflow('hidden')}
   onAnimationComplete={()=>{if(open)setOverflow('visible')}}
  >{children}</motion.div>}
 </AnimatePresence>;
}

export type FilterChip={id:string;label:string;onRemove:()=>void};

export function FilterChips({chips}:{chips:FilterChip[]}){
 const reduce=useReducedMotion();
 return <div className="filter-chips">
  <AnimatePresence initial={false}>
   {chips.map(chip=><motion.button
    type="button"
    key={chip.id}
    className="filter-chip"
    layout={!reduce}
    initial={reduce?false:{opacity:0,y:6}}
    animate={{opacity:1,y:0}}
    exit={reduce?undefined:{opacity:0,y:-4}}
    transition={reduce?{duration:0}:chipTransition}
    onClick={chip.onRemove}
   >{chip.label}<span aria-hidden="true"> ×</span><span className="sr-only">，移除这项筛选</span></motion.button>)}
  </AnimatePresence>
 </div>;
}

export function CompareTray({count,visible,onOpen,onClear}:{count:number;visible:boolean;onOpen:()=>void;onClear:()=>void}){
 const reduce=useReducedMotion();
 return <AnimatePresence>
  {visible&&<motion.div
   className="compare-tray"
   role="status"
   initial={reduce?false:{opacity:0,y:18}}
   animate={{opacity:1,y:0}}
   exit={reduce?undefined:{opacity:0,y:12}}
   transition={reduce?{duration:0}:springInk}
  >
   <p>已选 {count} 个项目，最多 4 个。</p>
   <p className="entry-actions">
    <button type="button" className="text-link" onClick={onOpen}>去比较</button>
    <button type="button" className="text-link" onClick={onClear}>清空比较</button>
   </p>
  </motion.div>}
 </AnimatePresence>;
}

export function FadeNote({show,children,className,role}:{show:boolean;children:ReactNode;className?:string;role?:string}){
 const reduce=useReducedMotion();
 return <AnimatePresence initial={false}>
  {show&&<motion.p
   className={className}
   role={role}
   initial={reduce?false:{opacity:0,y:4}}
   animate={{opacity:1,y:0}}
   exit={reduce?undefined:{opacity:0,y:-4}}
   transition={reduce?{duration:0}:chipTransition}
  >{children}</motion.p>}
 </AnimatePresence>;
}
