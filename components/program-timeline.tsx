'use client';
import {useState} from 'react';
import {type Program} from '@/lib/program';
import {groupProgramsByDeadlineMonth,passedTimelineCount} from '@/lib/program-timeline';
import ProgramCard from '@/components/program-card';
import {Collapse} from '@/components/motion-ui';

export default function ProgramTimeline({
 programs,fav,compare,taskAdded,onDetail,onFavorite,onCompare,onTask,onOpenSchool,
}:{
 programs:Program[];
 fav:string[];
 compare:string[];
 taskAdded:(program:Program)=>boolean;
 onDetail:(id:string)=>void;
 onFavorite:(id:string)=>void;
 onCompare:(id:string)=>void;
 onTask:(program:Program)=>void;
 onOpenSchool?:(school:string)=>void;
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
   <ul className="entry-list program-grid">{group.programs.map((program,index)=><ProgramCard key={program.id} program={program} index={index} fav={fav} compare={compare} taskAdded={taskAdded(program)} timeline onDetail={onDetail} onFavorite={onFavorite} onCompare={onCompare} onTask={onTask} onOpenSchool={onOpenSchool}/>)}</ul>
  </section>)}
  {passedCount>0&&<section className="timeline-month is-passed">
   <button type="button" className="fold-summary" aria-expanded={passedOpen} aria-controls="passed-deadlines" onClick={()=>setPassedOpen(!passedOpen)}>已过截止（{passedCount} 个项目）</button>
   <Collapse open={passedOpen} id="passed-deadlines">
    {grouped.passed.map(group=><section key={group.key} className="timeline-month">
     <h2>{group.label}</h2>
     <ul className="entry-list program-grid">{group.programs.map((program,index)=><ProgramCard key={program.id} program={program} index={index} fav={fav} compare={compare} taskAdded={taskAdded(program)} timeline onDetail={onDetail} onFavorite={onFavorite} onCompare={onCompare} onTask={onTask} onOpenSchool={onOpenSchool}/>)}</ul>
    </section>)}
   </Collapse>
  </section>}
 </div>;
}
