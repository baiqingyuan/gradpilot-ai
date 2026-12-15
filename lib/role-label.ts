export type LabeledText={primary:string;note:string};

const ranks:[string,string][]=[
 ['research assistant professor','研究助理教授'],
 ['adjunct associate professor','兼任副教授'],
 ['adjunct assistant professor','兼任助理教授'],
 ['adjunct professor','兼任教授'],
 ['associate professor','副教授'],
 ['assistant professor','助理教授'],
 ['professor emeritus','荣休教授'],
 ['emeritus professor','荣休教授'],
 ['senior lecturer','高级讲师'],
 ['part-time lecturer','兼职讲师'],
 ['chair professor','讲座教授'],
 ['professor','教授'],
 ['lecturer','讲师'],
];

/** Show a Chinese rank only when the whole title, or its leading rank plus a department phrase, is unambiguous. */
export function presentRole(role:string):LabeledText{
 const raw=role.trim().replace(/\s+/g,' ');
 if(!raw)return {primary:'',note:''};
 if(/[\u4e00-\u9fff]/.test(raw)){
  return /[A-Za-z]{4,}/.test(raw)?{primary:raw,note:'中英混合，按官网原文保留。'}:{primary:raw,note:''};
 }
 const lower=raw.toLowerCase();
 for(const [en,zh] of ranks){
  if(lower===en)return {primary:zh,note:`官网原文：${raw}`};
  if(lower.startsWith(en+' of ')||lower.startsWith(en+' in '))return {primary:zh,note:`中文只对照了开头的职称。官网原文：${raw}`};
 }
 return {primary:raw,note:'没有可靠的中文对照，保留官网原文。'};
}

export function presentSchoolName(name:string,chinese:string):LabeledText{
 const zh=chinese.trim();
 if(zh&&zh!==name)return {primary:zh,note:`校名原文：${name}`};
 if(/[\u4e00-\u9fff]/.test(name))return {primary:name,note:''};
 return {primary:name,note:'尚无已核对的中文校名，保留原文。'};
}
