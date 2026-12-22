/** Keep a closing full-width parenthesis against a trailing 。 or ；. */
export function parentheticalParts(text:string){
 const clean=text.replace(/^[\s\u3000]+|[\s\u3000]+$/gu,'');
 if(!clean)return null;
 if(!/[。；]$/.test(clean)||clean.length<2)return {head:clean,stick:''};
 return {head:clean.slice(0,-2),stick:clean.slice(-2)};
}

/** Year ranges such as 2026–27 stay on one line. */
export function titleNameParts(name:string){
 return name.split(/(\d+[–-]\d+)/).filter(part=>part.length>0).map(part=>({text:part,keep:/\d+[–-]\d+/.test(part)}));
}
