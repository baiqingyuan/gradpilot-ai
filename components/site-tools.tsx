'use client';
import CopyLinkButton from '@/components/copy-link-button';

export default function SiteTools({
 copied,
 onCopy,
 onSettings,
 compact=false,
}:{
 copied:boolean;
 onCopy:()=>void;
 onSettings:()=>void;
 compact?:boolean;
}){
 return <div className={compact?'site-tools is-compact':'site-tools'}>
  <CopyLinkButton copied={copied} onCopy={onCopy} compact={compact}/>
  <button type="button" className="text-link settings-btn" onClick={onSettings}>设置</button>
 </div>;
}
