import {deadlineMayHavePassed,type ProgramKeyDate} from '@/lib/program';
export default function ProgramKeyDates({dates}:{dates:ProgramKeyDate[]}){
 if(!dates.length)return null;
 return <section><h2>申请时间节点</h2><p className="muted text-sm">各节点的用途不同；可能提前满位或调整，具体时间及适用条件请核对申请官网。</p>{dates.map(d=><div className="detail-row" key={d.label+d.date}><b>{d.label} · {d.date}</b>{d.note&&<span>{d.note}</span>}{deadlineMayHavePassed(d.date)&&<span className="muted">该节点日期可能已过</span>}</div>)}</section>;
}
