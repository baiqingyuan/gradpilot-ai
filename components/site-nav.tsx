'use client';
import {useEffect,useRef} from 'react';
import {viewGroups,viewItems} from '@/lib/search-state';
import {NavInk} from '@/components/motion-ui';
import {prefersReducedMotion} from '@/lib/motion';

type ViewLabel=typeof viewItems[number]['label'];

export default function SiteNav({
 page,
 counts,
 onOpen,
 onSearch,
}:{
 page:string;
 counts:Partial<Record<ViewLabel,string>>;
 onOpen:(label:ViewLabel)=>void;
 onSearch?:()=>void;
}){
 const nav=useRef<HTMLElement>(null);
 useEffect(()=>{
  const node=nav.current;
  const active=node?.querySelector<HTMLElement>('.navbtn.active');
  if(!node||!active)return;
  const frame=window.requestAnimationFrame(()=>{
   const left=active.offsetLeft-(node.clientWidth-active.clientWidth)/2;
   node.scrollTo({left:Math.max(0,left),behavior:prefersReducedMotion()?'auto':'smooth'});
  });
  return()=>window.cancelAnimationFrame(frame);
 },[page]);
 return <nav ref={nav} className="main-nav" aria-label="主导航">
  {onSearch&&<button type="button" className="navbtn nav-search" onClick={onSearch}>
   <span className="nav-label">快速查找</span>
   <span className="nav-count">⌘K</span>
  </button>}
  {viewGroups.map(group=><div className="nav-group" key={group.id}>
   <p className="nav-group-label">{group.label}</p>
   {group.items.map(label=>{
    const item=viewItems.find(entry=>entry.label===label);
    if(!item)return null;
    const count=counts[label];
    return <button
     key={item.id}
     className={page===label?'navbtn active':'navbtn'}
     aria-current={page===label?'page':undefined}
     onClick={()=>onOpen(label)}
    >
     <span className="nav-label">{label}</span>
     {count?<span className="nav-count">{count}</span>:null}
     {page===label&&<NavInk/>}
    </button>;
   })}
  </div>)}
 </nav>;
}
