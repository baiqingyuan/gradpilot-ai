'use client';
import {deadlineMayHavePassed,deadlineNoteBeside,deadlineSoonLabel,earlierRoundMayHavePassed,programCountry,schoolDisplayName,verificationMayBeStale,type Program} from '@/lib/program';
import {formatDate} from '@/lib/format-date';
import {presentSchoolName} from '@/lib/role-label';
import {compareAddHint,compareLimit,favoriteToggleLabel} from '@/lib/compare';
import {deadlineDaysLabel} from '@/lib/program-timeline';
import {FactText,Parenthetical,TitleName} from '@/components/reading-marks';
import {StaggerItem} from '@/components/motion-ui';

function verifiedText(p:Program){
 if(p.isDemo)return '演示数据，不是真实招生信息';
 return `${p.sourceKind==='catalogue_snapshot'?'官网目录提取':'人工核验'} ${p.verifiedAt?formatDate(p.verifiedAt):'日期待核实'}`;
}
function earlierRoundNote(program:Program){
 const earlier=earlierRoundMayHavePassed(program.keyDates,program.deadline);
 if(!earlier)return null;
 return <p className="status-line is-alert" role="status">{earlier.label} {earlier.date} 可能已过，请对照官网是否还有后续轮次。</p>;
}

export default function ProgramCard({
 program,
 index,
 fav,
 compare,
 taskAdded,
 timeline=false,
 reasons,
 onDetail,
 onFavorite,
 onCompare,
 onTask,
 onOpenSchool,
}:{
 program:Program;
 index:number;
 fav:string[];
 compare:string[];
 taskAdded:boolean;
 timeline?:boolean;
 reasons?:string[];
 onDetail:(id:string)=>void;
 onFavorite:(id:string)=>void;
 onCompare:(id:string)=>void;
 onTask:(program:Program)=>void;
 onOpenSchool?:(school:string)=>void;
}){
 const shown=presentSchoolName(program.school,schoolDisplayName(program.school));
 const inCompare=compare.includes(program.id);
 const soon=deadlineSoonLabel(program.deadline);
 const days=timeline?deadlineDaysLabel(program.deadline):'';
 const note=deadlineNoteBeside(program.intake,program.deadlineNote);
 return <StaggerItem index={index} className="program-card">
  {timeline&&<p className="card-deadline-top">
   <span className="num date-keep">{program.deadline}</span>
   {days&&<span className="pill pill-soon">{days}</span>}
  </p>}
  <div className="card-top">
   {onOpenSchool
    ?<button type="button" className="card-school" onClick={()=>onOpenSchool(program.school)}>{shown.primary}</button>
    :<p className="entry-kicker">{shown.primary}</p>}
   <span className="card-pills">
    <span className="pill">{program.region||'地区待核实'}</span>
    <span className="pill">{program.degree||'学位待核实'}</span>
   </span>
  </div>
  {shown.note&&<p className="name-note">{shown.note}</p>}
  <h2 className="entry-title"><TitleName name={program.name}/></h2>
  {!timeline&&<p className="card-deadline">
   截止 <span className="num date-keep">{program.deadline||'待核实'}</span>
   {soon&&<span className="pill pill-soon">{soon}</span>}
   {deadlineMayHavePassed(program.deadline)&&<span className="pill">可能已过</span>}
  </p>}
  {deadlineMayHavePassed(program.deadline)&&<p className="status-line is-alert" role="status">申请截止 {program.deadline} 可能已过，请对照官网是否有新一轮申请。</p>}
  {earlierRoundNote(program)}
  <details className="more entry-more">
   <summary>费用、方向与核验</summary>
   {note&&<p className="muted">截止说明：<Parenthetical text={note}/></p>}
   <dl className="scan-list">
    <div><dt>费用</dt><dd><FactText text={program.cost||'待核实'}/></dd></div>
    <div><dt>核验</dt><dd>{verifiedText(program)}</dd></div>
    <div><dt>国家或地区</dt><dd>{programCountry(program)}</dd></div>
   </dl>
   <p className="muted">方向：{program.directions?.length?`收录 ${program.directions.length} 条，见详情`:program.direction||'待核实'}</p>
   {verificationMayBeStale(program.verifiedAt)&&<p className="status-line" role="status">距上次核验或提取已超过 45 天。</p>}
   {reasons&&reasons.length>0&&<p className="muted">排序依据：{reasons.join(' · ')}</p>}
  </details>
  <p className="entry-actions card-actions">
   <button type="button" className="pill-btn" onClick={()=>onDetail(program.id)}>查看详情</button>
   <button type="button" className="pill-btn" aria-pressed={fav.includes(program.id)} onClick={()=>onFavorite(program.id)}>{favoriteToggleLabel(fav.includes(program.id))}</button>
   <button type="button" className="pill-btn" aria-pressed={inCompare} disabled={!inCompare&&compare.length>=compareLimit} onClick={()=>onCompare(program.id)}>{inCompare?'移出比较':compareAddHint(compare.length,false)}</button>
   <button type="button" className="pill-btn" aria-pressed={taskAdded} onClick={()=>onTask(program)}>{taskAdded?'已在清单':'加入行动清单'}</button>
  </p>
 </StaggerItem>;
}
