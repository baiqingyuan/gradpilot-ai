'use client';
import {useState} from 'react';
import {schoolDisplayName,type Program} from '@/lib/program';
import {presentSchoolName} from '@/lib/role-label';
import {deadlineDaysLabel,groupProgramsByDeadlineMonth,passedTimelineCount} from '@/lib/program-timeline';
import {compareAddHint,compareLimit,favoriteToggleLabel} from '@/lib/compare';
import {TitleName} from '@/components/reading-marks';
import {Collapse,StaggerItem} from '@/components/motion-ui';

export default function ProgramTimeline({
 programs,fav,compare,taskAdded,onDetail,onFavorite,onCompare,onTask,
}:{
 programs:Program[];
 fav:string[];
 compare:string[];
 taskAdded:(program:Program)=>boolean;
 onDetail:(id:string)=>void;
 onFavorite:(id:string)=>void;
 onCompare:(id:string)=>void;
 onTask:(program:Program)=>void;
}){
 const grouped=groupProgramsByDeadlineMonth(programs);
 const [passedOpen,setPassedOpen]=useState(false);
 const passedCount=passedTimelineCount(grouped.passed);
 if(!grouped.upcoming.length&&!passedCount){
  return <p className="empty" role="status">当前筛选下没有带明确截止日期的项目。没有写明年月日的日期不会出现在时间线里。</p>;
 }
 return <div className="deadline-timeline">
  {grouped.upcoming.map(group=><section key={group.key} className="timeline-month">
   <h2>{group.label}</h2>
   <ul className="entry-list">{group.programs.map((program,index)=><TimelineRow key={program.id} program={program} index={index} fav={fav} compare={compare} taskAdded={taskAdded(program)} onDetail={onDetail} onFavorite={onFavorite} onCompare={onCompare} onTask={onTask}/>)}</ul>
  </section>)}
  {passedCount>0&&<section className="timeline-month is-passed">
   <button type="button" className="fold-summary" aria-expanded={passedOpen} aria-controls="passed-deadlines" onClick={()=>setPassedOpen(!passedOpen)}>已过截止（{passedCount} 个项目）</button>
   <Collapse open={passedOpen} id="passed-deadlines">
    {grouped.passed.map(group=><section key={group.key} className="timeline-month">
     <h2>{group.label}</h2>
     <ul className="entry-list">{group.programs.map((program,index)=><TimelineRow key={program.id} program={program} index={index} fav={fav} compare={compare} taskAdded={taskAdded(program)} onDetail={onDetail} onFavorite={onFavorite} onCompare={onCompare} onTask={onTask}/>)}</ul>
    </section>)}
   </Collapse>
  </section>}
 </div>;
}

function TimelineRow({program,index,fav,compare,taskAdded,onDetail,onFavorite,onCompare,onTask}:{
 program:Program;
 index:number;
 fav:string[];
 compare:string[];
 taskAdded:boolean;
 onDetail:(id:string)=>void;
 onFavorite:(id:string)=>void;
 onCompare:(id:string)=>void;
 onTask:(program:Program)=>void;
}){
 const shown=presentSchoolName(program.school,schoolDisplayName(program.school));
 const inCompare=compare.includes(program.id);
 return <StaggerItem index={index}>
  <p className="index-meta"><span className="num date-keep">{program.deadline}</span> · {deadlineDaysLabel(program.deadline)}</p>
  <p className="entry-kicker">{shown.primary}</p>
  {shown.note&&<p className="name-note">{shown.note}</p>}
  <h2 className="entry-title"><TitleName name={program.name}/></h2>
  <p className="entry-actions entry-actions-quiet">
   <button className="text-link" onClick={()=>onDetail(program.id)}>查看详情</button>
   <button className="text-link" aria-pressed={fav.includes(program.id)} onClick={()=>onFavorite(program.id)}>{favoriteToggleLabel(fav.includes(program.id))}</button>
   <button className="text-link" aria-pressed={inCompare} disabled={!inCompare&&compare.length>=compareLimit} onClick={()=>onCompare(program.id)}>{inCompare?'移出比较':compareAddHint(compare.length,false)}</button>
   <button className="text-link" aria-pressed={taskAdded} onClick={()=>onTask(program)}>{taskAdded?'已在清单':'加入行动清单'}</button>
  </p>
 </StaggerItem>;
}
