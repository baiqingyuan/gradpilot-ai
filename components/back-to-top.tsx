'use client';
import {useEffect,useState} from 'react';
import {AnimatePresence,motion,useReducedMotion} from 'motion/react';
import {scrollPageTop} from '@/lib/motion';

export const BACK_TO_TOP_AFTER=500;

export default function BackToTop({raised=false}:{raised?:boolean}){
 const [show,setShow]=useState(false);
 const reduce=useReducedMotion();
 useEffect(()=>{
  function onScroll(){setShow(window.scrollY>BACK_TO_TOP_AFTER)}
  onScroll();
  window.addEventListener('scroll',onScroll,{passive:true});
  return()=>window.removeEventListener('scroll',onScroll);
 },[]);
 return <AnimatePresence>
  {show&&<motion.button
   type="button"
   className={raised?'back-to-top is-raised':'back-to-top'}
   onClick={()=>scrollPageTop()}
   initial={reduce?false:{opacity:0,y:8}}
   animate={{opacity:1,y:0}}
   exit={reduce?undefined:{opacity:0,y:6}}
   transition={reduce?{duration:0}:{duration:0.2}}
  >回到顶部</motion.button>}
 </AnimatePresence>;
}
