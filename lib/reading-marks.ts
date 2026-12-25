/** Keep 。） or ；） with the preceding characters so the closing parenthesis does not wrap alone. */
export function parentheticalParts(text:string){
 const clean=text.replace(/^[\s\u3000]+|[\s\u3000]+$/gu,'');
 if(!clean)return null;
 if(/[。；]$/.test(clean)&&clean.length>=2){
  const n=Math.min(clean.length,6);
  return {head:clean.slice(0,-n),stick:clean.slice(-n)};
 }
 return {head:clean.slice(0,-1),stick:clean.slice(-1)};
}

/** Year ranges such as 2026–27 stay on one line. A trailing full-width parenthesis stays with its opening. */
export function titleNameParts(name:string){
 const parts=name.split(/(\d+[–-]\d+)/).filter(part=>part.length>0).map(part=>({text:part,keep:/\d+[–-]\d+/.test(part)}));
 const last=parts[parts.length-1];
 if(!last||last.keep||!last.text.endsWith('）'))return parts;
 const open=last.text.lastIndexOf('（');
 if(open<0)return parts;
 const head=last.text.slice(0,open);
 const tail=last.text.slice(open);
 if(tail.length<2||tail.length>24)return parts;
 return [...parts.slice(0,-1),...(head?[{text:head,keep:false}]:[]),{text:tail,keep:true}];
}
