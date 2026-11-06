'use client';
import {useState} from 'react';
import {Orbit,ArrowRight} from 'lucide-react';
import {blankProfile,type Profile} from '@/lib/profile';
import ChoiceSelect from '@/components/choice-select';
const schools=['四川大学','北京大学','清华大学','浙江大学','上海交通大学','复旦大学','华中科技大学','电子科技大学'];
const majors=['计算机科学与技术','软件工程','人工智能','数据科学','电子信息','数学'];
function ProfileInput({label,hint,value,onChange,placeholder,items}:{label:string;hint:string;value:string;onChange:(v:string)=>void;placeholder:string;items:string[]}){
 const [show,Show]=useState(false);
 return <div className="profile-field"><label>{label} <span>{hint}</span><input value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} maxLength={80} required/></label><button type="button" className="suggestion-toggle" aria-expanded={show} onClick={()=>Show(!show)}>{show?'收起常用选项':'查看常用选项'}</button>{show&&<div className="suggestion-list" aria-label={`${label}常用选项`}>{items.map(item=><button type="button" key={item} onClick={()=>{onChange(item);Show(false)}}>{item}</button>)}</div>}</div>
}
export default function ProfileSetup({initial,onSave,onCancel}:{initial:Profile|null;onSave:(p:Profile)=>void;onCancel?:()=>void}){
 const [p,set]=useState<Profile>(initial||blankProfile);const editing=!!initial;
 return <div className="setup-shell"><div className="setup-orbit setup-orbit-one"/><div className="setup-orbit setup-orbit-two"/><main className="setup-card"><div className="setup-brand"><span><Orbit size={21}/></span> GRADPILOT</div><p className="micro-label mt-9">YOUR JOURNEY / 01</p><h1>{editing?'更新你的探索档案':'先认识一下你'}</h1><p className="setup-intro">选择学校、专业和方向，让工作台更贴近你的计划。信息可随时修改。</p><form onSubmit={e=>{e.preventDefault();onSave({school:p.school.trim(),major:p.major.trim(),year:p.year,goal:p.goal})}}><div className="setup-grid"><ProfileInput label="所在学校" hint="可输入任意学校" value={p.school} onChange={school=>set({...p,school})} placeholder="例如：四川大学" items={schools}/><ProfileInput label="所学专业" hint="可自行输入" value={p.major} onChange={major=>set({...p,major})} placeholder="例如：计算机科学与技术" items={majors}/><div className="profile-field"><span className="profile-label">当前阶段</span><ChoiceSelect label="当前阶段" value={p.year} onChange={year=>set({...p,year})} options={['未选择','大一','大二','大三','大四','其他'].map(x=>({value:x,label:x}))}/></div><div className="profile-field"><span className="profile-label">意向路径</span><ChoiceSelect label="意向路径" value={p.goal} onChange={goal=>set({...p,goal})} options={['探索中','国内推免','海外申请','两条路径','其他'].map(x=>({value:x,label:x}))}/></div></div><p className="setup-privacy">✳ 这不是身份认证。档案只保存在当前浏览器，不会自动发送给 AI 或同步到其他设备。</p><div className="setup-actions"><button className="hero-cta" type="submit">{editing?'保存档案':'进入探索'} <ArrowRight size={17}/></button><button type="button" className="setup-skip" onClick={()=>editing&&onCancel?onCancel():onSave(blankProfile)}>{editing?'取消':'暂时跳过'}</button></div></form></main><div className="setup-foot">A SMALL STEP TOWARD YOUR NEXT CHAPTER　✳</div></div>
}
