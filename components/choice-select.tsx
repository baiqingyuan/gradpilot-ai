'use client';
import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence,motion,useReducedMotion} from 'motion/react';
import {choiceMenuBox,type ChoiceBox} from '@/lib/choice-menu';
import {pageTransition} from '@/lib/motion';

type Option={value:string;label:string};

export default function ChoiceSelect({label,value,options,onChange,disabled=false}:{label:string;value:string;options:Option[];onChange:(value:string)=>void;disabled?:boolean}){
 const [open,Open]=useState(false),[active,Active]=useState(0),[box,Box]=useState<ChoiceBox|null>(null);
 const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),menu=useRef<HTMLDivElement>(null);
 const id=useId();
 const reduce=useReducedMotion();
 const selected=options.find(o=>o.value===value);
 function place(){
  if(!trigger.current)return;
  Box(choiceMenuBox(trigger.current.getBoundingClientRect(),{width:window.innerWidth,height:window.innerHeight}));
 }
 useLayoutEffect(()=>{if(open)place()},[open]);
 useEffect(()=>{
  if(!open)return;
  const outside=(event:PointerEvent)=>{
   const target=event.target as Node;
   if(root.current?.contains(target)||menu.current?.contains(target))return;
   Open(false);
  };
  const follow=()=>place();
  document.addEventListener('pointerdown',outside);
  window.addEventListener('resize',follow);
  window.addEventListener('scroll',follow,true);
  return()=>{
   document.removeEventListener('pointerdown',outside);
   window.removeEventListener('resize',follow);
   window.removeEventListener('scroll',follow,true);
  };
 },[open]);
 useEffect(()=>{if(disabled)Open(false)},[disabled]);
 function show(){Active(Math.max(0,options.findIndex(o=>o.value===value)));Open(true)}
 function choose(index:number){const option=options[index];if(!option)return;onChange(option.value);Open(false);trigger.current?.focus()}
 function key(e:React.KeyboardEvent){
  if(e.key==='Escape'&&open){e.preventDefault();Open(false);trigger.current?.focus();return}
  if(e.key==='Tab'){Open(false);return}
  if(!open&&['ArrowDown','ArrowUp','Enter',' '].includes(e.key)){e.preventDefault();show();return}
  if(!open)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'||e.key==='Home'||e.key==='End'){
   e.preventDefault();
   const next=e.key==='Home'?0:e.key==='End'?options.length-1:Math.max(0,Math.min(options.length-1,active+(e.key==='ArrowDown'?1:-1)));
   Active(next);
   document.getElementById(`${id}-option-${next}`)?.scrollIntoView({block:'nearest'});
  }else if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(active)}
 }
 const menuNode=open&&box&&typeof document!=='undefined'?createPortal(
  <AnimatePresence>
   <motion.div
    ref={menu}
    key="choice-menu"
    className="choice-menu is-portal"
    data-placement={box.placement}
    id={`${id}-list`}
    role="listbox"
    aria-label={label}
    style={{left:box.left,width:box.width,top:box.top,bottom:box.bottom,maxHeight:box.maxHeight}}
    initial={reduce?false:{opacity:0,y:box.placement==='top'?6:-6}}
    animate={{opacity:1,y:0}}
    exit={reduce?undefined:{opacity:0,y:box.placement==='top'?4:-4}}
    transition={reduce?{duration:0}:pageTransition}
    onKeyDown={key}
   >
    {options.map((option,index)=><button type="button" role="option" id={`${id}-option-${index}`} aria-selected={option.value===value} className={index===active?'choice-option active':'choice-option'} key={option.value} onPointerMove={()=>Active(index)} onClick={()=>choose(index)}>{option.label}</button>)}
   </motion.div>
  </AnimatePresence>,
  document.body,
 ):null;
 return <div ref={root} className="choice-select" onKeyDown={key}>
  <button ref={trigger} type="button" className="choice-trigger" aria-label={`${label}：${selected?.label||value}`} aria-haspopup="listbox" aria-expanded={open} aria-controls={open?`${id}-list`:undefined} aria-activedescendant={open?`${id}-option-${active}`:undefined} disabled={disabled} onClick={()=>open?Open(false):show()}>
   <span>{selected?.label||value}</span>
   <span className="choice-chevron" aria-hidden="true"/>
  </button>
  {menuNode}
 </div>;
}
