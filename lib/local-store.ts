/** Browser-only lists must stay arrays of short strings, even if storage was edited by hand. */
export function readStoredStringList(raw:string|null,maxItems=200,maxLen=200):string[]{
 if(!raw)return [];
 try{
  const value=JSON.parse(raw);
  if(!Array.isArray(value))return [];
  const out:string[]=[];
  const seen=new Set<string>();
  for(const item of value){
   if(typeof item!=='string')continue;
   const text=item.trim();
   if(!text||text.length>maxLen||seen.has(text))continue;
   seen.add(text);
   out.push(text);
   if(out.length>=maxItems)break;
  }
  return out;
 }catch{
  return [];
 }
}

export function keepKnownIds(ids:string[],known:Iterable<string>):string[]{
 const set=known instanceof Set?known:new Set(known);
 return ids.filter(id=>set.has(id));
}

export function favoriteExportText(rows:{school:string;name:string;degree?:string;deadline?:string|null;cost?:string}[]):string{
 if(!rows.length)return '当前没有可导出的收藏项目。';
 const lines=['GradPilot 收藏清单','只保存在这台浏览器。截止日期和费用请对照官网。不估计录取概率。',''];
 rows.forEach((row,index)=>{
  lines.push(`${index+1}. ${row.school} · ${row.name}`);
  lines.push(`   学位：${row.degree||'待核实'}`);
  lines.push(`   截止：${row.deadline||'待核实'}`);
  lines.push(`   费用：${row.cost||'待核实'}`);
 });
 return lines.join('\n');
}
