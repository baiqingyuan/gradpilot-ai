import {closeParenTightens,factClauses,keepPunctuationWithPrevious,keepTimesTogether,parentheticalParts,titleNameParts} from '@/lib/reading-marks';

export function TitleName({name}:{name:string}){
 return <>{titleNameParts(name).map((part,index)=>part.keep?<span className="phrase" key={index}>{part.text}</span>:part.text)}</>;
}

export function Parenthetical({text}:{text:string}){
 const parts=parentheticalParts(text);
 if(!parts)return null;
 const tight=closeParenTightens(text);
 const closeClass=tight?'close-paren is-tight':'close-paren';
 if(!parts.stick)return <span className="muted paren-note">（{parts.head}<span className={closeClass}>）</span></span>;
 return <span className="muted paren-note">（{parts.head}<span className="phrase">{parts.stick}<span className={closeClass}>）</span></span></span>;
}

function FactInline({text}:{text:string}){
 const prepared=keepTimesTogether(keepPunctuationWithPrevious(text));
 return <>{prepared.split(/(\d+\u2060:\u2060\d+)/).map((part,index)=>/\d+\u2060:\u2060\d+/.test(part)?<span className="phrase" key={index}>{part}</span>:part)}</>;
}

export function FactText({text}:{text:string}){
 const clauses=factClauses(text||'');
 if(!clauses.length)return <>待核实</>;
 if(clauses.length===1)return <span className="fact-text"><FactInline text={clauses[0]}/></span>;
 return <span className="fact-clauses">{clauses.map((clause,index)=><span key={index}><FactInline text={clause}/></span>)}</span>;
}
