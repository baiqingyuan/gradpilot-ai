'use client';
import {useEffect,useRef} from 'react';

export default function SearchField({
 id,
 label,
 value,
 onChange,
 placeholder,
 hotkey=true,
 onEnter,
}:{
 id?:string;
 label:string;
 value:string;
 onChange:(value:string)=>void;
 placeholder?:string;
 hotkey?:boolean;
 onEnter?:()=>void;
}){
 const input=useRef<HTMLInputElement>(null);
 useEffect(()=>{
  if(!hotkey)return;
  function onKey(event:KeyboardEvent){
   if(event.key!=='/'||event.metaKey||event.ctrlKey||event.altKey)return;
   const target=event.target as HTMLElement|null;
   if(target&&(target.tagName==='INPUT'||target.tagName==='TEXTAREA'||target.tagName==='SELECT'||target.isContentEditable))return;
   event.preventDefault();
   input.current?.focus();
  }
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[hotkey]);
 return <div className={value?'search-field has-value':'search-field'}>
  <input
   ref={input}
   id={id}
   data-page-search=""
   aria-label={label}
   placeholder={placeholder}
   value={value}
   autoComplete="off"
   onChange={event=>onChange(event.target.value)}
   onKeyDown={event=>{
    if(event.key==='Enter'&&onEnter){event.preventDefault();onEnter();return}
    if(event.key!=='Escape')return;
    event.preventDefault();
    if(value)onChange('');
    else input.current?.blur();
   }}
  />
  <button
   type="button"
   className="search-clear"
   tabIndex={value?0:-1}
   aria-hidden={!value}
   aria-label="清空搜索"
   onClick={()=>{onChange('');input.current?.focus()}}
  >清空</button>
 </div>;
}
