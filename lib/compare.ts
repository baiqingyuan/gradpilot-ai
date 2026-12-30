export type CompareSummaryRow={
 school:string;
 name:string;
 deadline?:string|null;
 cost?:string;
 requirement?:string;
 url?:string;
};

export function compareValuesSame(values:string[]){
 if(values.length<2)return false;
 const first=values[0]??'';
 return values.every(value=>value===first);
}

export function keepCompareRow(label:string,values:string[],onlyDiff:boolean){
 if(!onlyDiff)return true;
 if(label==='项目')return true;
 return !compareValuesSame(values);
}

export function filterCompareRows<T extends {label:string;values:string[]}>(rows:T[],onlyDiff:boolean){
 return rows.filter(row=>keepCompareRow(row.label,row.values,onlyDiff));
}

function clipLine(text:string,max=180){
 const clean=text.replace(/\s+/g,' ').trim();
 if(clean.length<=max)return clean;
 return `${clean.slice(0,max-1)}…`;
}

export function compareSummaryText(rows:CompareSummaryRow[]){
 if(!rows.length)return '当前没有可复制的比较项目。';
 const lines=['GradPilot 项目比较','截止日期、费用和要求请对照官网。不估计录取概率。',''];
 rows.forEach((row,index)=>{
  lines.push(`${index+1}. ${row.school} · ${row.name}`);
  lines.push(`   截止：${row.deadline||'待核实'}`);
  lines.push(`   费用：${clipLine(row.cost||'待核实')}`);
  lines.push(`   要求：${clipLine(row.requirement||'待核实')}`);
  if(row.url)lines.push(`   官网：${row.url}`);
 });
 return lines.join('\n');
}

export function programOfficialUrl(program:{deadlineUrl?:string;requirementUrl?:string;costUrl?:string}){
 return program.deadlineUrl||program.requirementUrl||program.costUrl||'';
}

export const compareLimit=4;

export function compareAddHint(currentCount:number,alreadyIn:boolean){
 if(alreadyIn)return '已在比较';
 if(currentCount>=compareLimit)return `比较已满 ${compareLimit} 项`;
 return `加入比较 ${currentCount+1}/${compareLimit}`;
}

export function favoriteToggleLabel(favorited:boolean){
 return favorited?'已收藏':'收藏';
}
