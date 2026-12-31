import {facultyFreshnessWarning} from '@/lib/faculty-freshness';
import {formatDateTime} from '@/lib/format-date';
import {presentRole} from '@/lib/role-label';
import {schoolDisplayName} from '@/lib/program';
import type {Person} from '@/lib/supervisor-data';

function kindLabel(person:Person){
 if(person.kind==='faculty')return person.automatic?'官网教师名录自动提取':'官网教师名录人工核验';
 if(person.kind==='supervisor')return person.automatic?'官网导师名单自动提取':'官网导师名单人工核验';
 return '人工整理的官网资料';
}
function checkedLabel(person:Person){
 const when=/^\d{4}-\d{2}-\d{2}$/.test(person.checked)?person.checked:formatDateTime(person.checked);
 return `${person.automatic?'抓取时间':'人工核验'} ${when}`;
}
function roleText(role:string){
 const shown=presentRole(role);
 return shown.note?`${shown.primary}（${shown.note}）`:shown.primary;
}

export default function PersonSummary({
 person,
 sortNote,
 showWarning=true,
 showSchool=false,
 onOpenSchool,
 onAddTask,
 taskAdded=false,
}:{
 person:Person;
 sortNote?:string;
 showWarning?:boolean;
 showSchool?:boolean;
 onOpenSchool?:(school:string)=>void;
 onAddTask?:(person:Person)=>void;
 taskAdded?:boolean;
}){
 const roleRaw=person.listedRoles?.[0]||person.listings.find(item=>item.role)?.role||'';
 const role=roleRaw?presentRole(roleRaw):null;
 const department=person.department||'院系待核实';
 const latinDepartment=/[A-Za-z]{4,}/.test(department)&&!/[\u4e00-\u9fff]/.test(department);
 const extraRoles=(person.listedRoles||[]).filter(item=>item!==roleRaw);
 const warning=showWarning?facultyFreshnessWarning(person.checked,person.automatic):null;
 const schoolLabel=schoolDisplayName(person.school)||person.school;
 const fields=person.fields.slice(0,6);
 return <div className="mentor-card-body">
  <h3>{person.name}{/\(emeritus\)/i.test(person.name)&&<span className="name-note">官网标注荣休</span>}</h3>
  <p className="index-meta">
   {showSchool&&(onOpenSchool?<button type="button" className="card-school" onClick={()=>onOpenSchool(person.school)}>{schoolLabel}</button>:schoolLabel)}
   {showSchool?' · ':''}
   {role?.primary||'职称待核实'} · {department}
  </p>
  {person.fields.length===0?<p className="muted">研究方向待核实。</p>:<p className="card-pills field-pills">{fields.map(field=><span className="pill" key={field}>{field}</span>)}{person.fields.length>fields.length&&<span className="pill">+{person.fields.length-fields.length}</span>}</p>}
  {warning&&<p className="status-line" role="status">{warning}</p>}
  <details className="more"><summary>核验来源</summary>
   <p className="index-meta">{kindLabel(person)} · {checkedLabel(person)}</p>
   {role?.note&&<p>{role.note}</p>}
   {latinDepartment&&<p className="muted">院系名称保留官网原文。</p>}
   {!!person.major&&<p>官网所列专业：{person.major}</p>}
   {!!person.sourceGroups?.length&&<p>官网名录分组：{person.sourceGroups.join('、')}</p>}
   {!!extraRoles.length&&<p>其他职称或身份：{extraRoles.map(roleText).join('；')}。招生情况须另行核实。</p>}
   {person.listings.length>0&&<p>官网所列指导信息：{person.listings.map(item=>item.direction?`${item.direction}（${roleText(item.role)}）`:roleText(item.role)).join('；')}</p>}
   {!!sortNote&&<p className="muted">排序依据：{sortNote}</p>}
  </details>
  <p className="entry-actions card-actions">
   {person.listUrl&&<a className="pill-btn" href={person.listUrl} target="_blank" rel="noopener noreferrer">官网名单</a>}
   {person.source!==person.listUrl?<a className="pill-btn" href={person.source} target="_blank" rel="noopener noreferrer">官网主页</a>:<span className="muted">个人主页待核实</span>}
   {onAddTask&&<button type="button" className="pill-btn" aria-pressed={taskAdded} onClick={()=>onAddTask(person)}>{taskAdded?'已在清单':'加入行动清单'}</button>}
  </p>
 </div>;
}
