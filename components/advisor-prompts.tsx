'use client';
import {useReducedMotion} from 'motion/react';
import {advisorPromptRows,advisorPrompts} from '@/lib/advisor';

export default function AdvisorPrompts({onPick}:{onPick:(prompt:string)=>void}){
 const reduce=useReducedMotion();
 const rows=advisorPromptRows(advisorPrompts);
 if(reduce){
  return <div className="advisor-board is-static" role="group" aria-label="快捷提问">
   {advisorPrompts.map(prompt=><button key={prompt} type="button" className="advisor-bubble" onClick={()=>onPick(prompt)}>{prompt}</button>)}
  </div>;
 }
 return <div className="advisor-board" role="group" aria-label="快捷提问">
  {rows.map((row,rowIndex)=><div className={rowIndex?'advisor-marquee is-offset':'advisor-marquee'} key={rowIndex}>
   <div className="advisor-marquee-track">
    {[0,1].map(copy=><div className="advisor-marquee-group" key={copy} aria-hidden={copy===1?true:undefined}>
     {row.map(prompt=><button key={`${copy}-${prompt}`} type="button" className="advisor-bubble" tabIndex={copy===1?-1:0} onClick={()=>onPick(prompt)}>{prompt}</button>)}
    </div>)}
   </div>
  </div>)}
 </div>;
}
