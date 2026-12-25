import {parentheticalParts,titleNameParts} from '@/lib/reading-marks';

export function TitleName({name}:{name:string}){
 return <>{titleNameParts(name).map((part,index)=>part.keep?<span className="phrase" key={index}>{part.text}</span>:part.text)}</>;
}

export function Parenthetical({text}:{text:string}){
 const parts=parentheticalParts(text);
 if(!parts)return null;
 if(!parts.stick)return <span className="muted paren-note">（{parts.head}）</span>;
 return <span className="muted paren-note">（{parts.head}<span className="phrase">{parts.stick}<span className="close-paren">）</span></span></span>;
}
