'use client';

export default function CopyLinkButton({
 copied,
 onCopy,
 compact=false,
}:{
 copied:boolean;
 onCopy:()=>void;
 compact?:boolean;
}){
 const idle=compact?'复制链接':'复制本页链接';
 return <button type="button" className={copied?'text-link copy-link is-copied':'text-link copy-link'} onClick={onCopy}>
  <span className="copy-swap">
   <span className="is-idle">{idle}</span>
   <span className="is-done">已复制</span>
  </span>
 </button>;
}
