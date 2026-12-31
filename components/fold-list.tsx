'use client';
import {useState,type ReactNode} from 'react';
import {Collapse} from '@/components/motion-ui';
import {LIST_PREVIEW,foldToggleLabel,remainingCount,shouldFoldList} from '@/lib/list-fold';

export default function FoldList<T>({
 items,
 renderItem,
 empty,
 limit=LIST_PREVIEW,
 className,
}:{
 items:T[];
 renderItem:(item:T,index:number)=>ReactNode;
 empty?:ReactNode;
 limit?:number;
 className?:string;
}){
 const [open,setOpen]=useState(false);
 if(!items.length)return empty??null;
 const folded=shouldFoldList(items.length,limit);
 const head=folded?items.slice(0,limit):items;
 const rest=folded?items.slice(limit):[];
 const listClass=className?`entry-list ${className}`:'entry-list';
 return <>
  <ul className={listClass}>{head.map((item,index)=>renderItem(item,index))}</ul>
  {folded&&<>
   <Collapse open={open}>
    <ul className={`${listClass} fold-rest`}>{rest.map((item,index)=>renderItem(item,index+limit))}</ul>
   </Collapse>
   <button type="button" className="pill-btn list-fold-toggle" aria-expanded={open} onClick={()=>setOpen(!open)}>{foldToggleLabel(open,remainingCount(items.length,limit))}</button>
  </>}
 </>;
}
