/** Keep the closing parenthesis on the same line as the last character, including 。 or ；. */
export function parentheticalParts(text:string){
 const clean=text.replace(/^[\s\u3000]+|[\s\u3000]+$/gu,'');
 if(!clean)return null;
 return {head:clean.slice(0,-1),stick:clean.slice(-1)};
}

/** Year ranges such as 2026–27 stay on one line. */
export function titleNameParts(name:string){
 return name.split(/(\d+[–-]\d+)/).filter(part=>part.length>0).map(part=>({text:part,keep:/\d+[–-]\d+/.test(part)}));
}
