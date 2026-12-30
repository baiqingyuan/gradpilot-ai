'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {AnimatePresence,motion,useReducedMotion} from 'motion/react';
import {pageTransition} from '@/lib/motion';

type Option={value:string;label:string};
export default function ChoiceSelect({label,value,options,onChange,disabled=false}:{label:string;value:string;options:Option[];onChange:(value:string)=>void;disabled?:boolean}){
 const [open,Open]=useState(false),[active,Active]=useState(0),[placement,Place]=useState<'bottom'|'top'>('bottom');const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null);const id=useId();
 const reduce=useReducedMotion();
 const selected=options.find(o=>o.value===value);
 useEffect(()=>{if(!open)return;const outside=(event:PointerEvent)=>{if(root.current&&!root.current.contains(event.target as Node))Open(false)};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside)},[open]);
 useEffect(()=>{if(disabled)Open(false)},[disabled]);
 useEffect(()=>{if(!open||!trigger.current)return;const rect=trigger.current.getBoundingClientRect();const spaceBelow=window.innerHeight-rect.bottom;Place(spaceBelow<220&&rect.top>spaceBelow?'top':'bottom')},[open]);
 function show(){Active(Math.max(0,options.findIndex(o=>o.value===value)));Open(true)}
 function choose(index:number){const option=options[index];if(!option)return;onChange(option.value);Open(false);trigger.current?.focus()}
 function key(e:React.KeyboardEvent){
  if(e.key==='Escape'&&open){e.preventDefault();Open(false);trigger.current?.focus();return}
  if(e.key==='Tab'){Open(false);return}
  if(!open&&['ArrowDown','ArrowUp','Enter',' '].includes(e.key)){e.preventDefault();show();return}
  if(!open)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'||e.key==='Home'||e.key==='End'){
   e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?options.length-1:Math.max(0,Math.min(options.length-1,active+(e.key==='ArrowDown'?1:-1)));Active(next);document.getElementById(`${id}-option-${next}`)?.scrollIntoView({block:'nearest'});
  }else if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(active)}
 }
 return <div ref={root} className="choice-select" onKeyDown={key}><button ref={trigger} type="button" className="choice-trigger" aria-label={`${label}：${selected?.label||value}`} aria-haspopup="listbox" aria-expanded={open} aria-controls={open?`${id}-list`:undefined} aria-activedescendant={open?`${id}-option-${active}`:undefined} disabled={disabled} onClick={()=>open?Open(false):show()}><span>{selected?.label||value}</span><span className="choice-chevron" aria-hidden="true"/></button><AnimatePresence>{open&&<motion.div key="choice-menu" className="choice-menu" data-placement={placement} id={`${id}-list`} role="listbox" aria-label={label} initial={reduce?false:{opacity:0,y:placement==='top'?6:-6}} animate={{opacity:1,y:0}} exit={reduce?undefined:{opacity:0,y:placement==='top'?4:-4}} transition={reduce?{duration:0}:pageTransition}>{options.map((option,index)=><button type="button" role="option" id={`${id}-option-${index}`} aria-selected={option.value===value} className={index===active?'choice-option active':'choice-option'} key={option.value} onPointerMove={()=>Active(index)} onClick={()=>choose(index)}>{option.label}</button>)}</motion.div>}</AnimatePresence></div>
}
