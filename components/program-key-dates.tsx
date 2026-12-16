import {deadlineMayHavePassed,type ProgramKeyDate} from '@/lib/program';
export default function ProgramKeyDates({dates}:{dates:ProgramKeyDate[]}){
 if(!dates.length)return null;
 return <section><h2>申请时间节点</h2><p className="muted">各节点用途不同，可能调整。请对照申请官网。</p><dl className="fact-list">{dates.map(d=><div key={d.label+d.date}><dt>{d.label}</dt><dd><span className="num">{d.date}</span>{d.note&&<span className="muted"> {d.note}</span>}{deadlineMayHavePassed(d.date)&&<span className="status-line is-alert">该节点日期可能已过，请对照官网。</span>}</dd></div>)}</dl></section>;
}
