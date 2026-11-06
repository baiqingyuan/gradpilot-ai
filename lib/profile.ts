export type Profile={school:string;major:string;year:string;goal:string};
export const blankProfile:Profile={school:'',major:'',year:'未选择',goal:'探索中'};
export function profileTips(p:Profile):string[]{
 const a=p.school?`查看${p.school}及所在学院适用于你年级的升学或推免规则。`:'在成长中心补充所在学校，方便标记需要核实的本校规则。';
 const b=p.major?`围绕${p.major}梳理课程、项目或研究经历，记录可展示的成果。`:'梳理课程与项目经历，逐步明确感兴趣的研究方向。';
 const c=p.goal==='国内推免'?'区分本校推荐资格与目标院校接收要求，并分别查阅官方通知。':p.goal==='海外申请'?'按项目比较申请材料、语言要求与费用，并留意对应入学年份。':p.goal==='两条路径'?'并行整理本校推免资格与海外项目材料，定期检查时间与预算。':'先比较不同路径所需时间、材料与费用，再决定准备重点。';
 return [a,b,c];
}
