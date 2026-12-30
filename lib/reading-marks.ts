/** Full-width stops and semicolons carry trailing space that needs tightening before ）. */
export function closeParenTightens(text:string){
 const clean=text.replace(/^[\s\u3000]+|[\s\u3000]+$/gu,'');
 return /[。；]$/.test(clean);
}

/** Keep 。） or ；） with the preceding characters so the closing parenthesis does not wrap alone. */
export function parentheticalParts(text:string){
 const clean=text.replace(/^[\s\u3000]+|[\s\u3000]+$/gu,'');
 if(!clean)return null;
 if(/[。；]$/.test(clean)&&clean.length>=2){
  const n=Math.min(clean.length,6);
  return {head:clean.slice(0,-n),stick:clean.slice(-n)};
 }
 const tail=clean.match(/[A-Za-z0-9]+(?:[:.][A-Za-z0-9]+)*$/)?.[0];
 if(tail)return {head:clean.slice(0,-tail.length),stick:tail};
 return {head:clean.slice(0,-1),stick:clean.slice(-1)};
}

/** Keep clock times such as 12:00 from breaking after the colon. */
export function keepTimesTogether(text:string){
 return text.replace(/(\d)\s*:\s*(\d)/g,'$1\u2060:\u2060$2');
}

const CLAUSE_PUNCT=/[，。；、：！？）]/;
/** Keep closing punctuation with the previous character so it cannot start a line. */
export function keepPunctuationWithPrevious(text:string){
 return text.replace(new RegExp(`([^\\s\\u3000\\u2060])(${CLAUSE_PUNCT.source})`,'g'),'$1\u2060$2');
}

function splitOutsideParens(text:string,mark:string){
 const parts:string[]=[];
 let buf='';
 let depth=0;
 for(const ch of text){
  if(ch==='（'||ch==='(')depth++;
  else if((ch==='）'||ch===')')&&depth>0)depth--;
  if(ch===mark&&depth===0){
   const piece=buf.trim();
   if(piece)parts.push(piece);
   buf='';
   continue;
  }
  buf+=ch;
 }
 const tail=buf.trim();
 if(tail)parts.push(tail);
 return parts;
}

/** Split parallel fee or requirement clauses without dropping official wording. */
export function factClauses(text:string){
 const clean=text.replace(/^[\s\u3000]+|[\s\u3000]+$/gu,'');
 if(!clean)return [];
 const bySemi=splitOutsideParens(clean,'；');
 const clauses=bySemi.length>1?bySemi:[clean];
 if(clauses.length>1)return clauses;
 const byStop=splitOutsideParens(clean,'。');
 if(byStop.length>1&&clean.length>=36)return byStop.map(part=>/[。！？]$/.test(part)?part:`${part}。`);
 return [clean];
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
