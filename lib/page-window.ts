/** Keep a 1-based page inside the available range. Empty lists stay on page 1. */
export function clampPage(page:number,totalItems:number,pageSize:number):number{
 const size=Number.isInteger(pageSize)&&pageSize>0?pageSize:1;
 const total=Math.max(1,Math.ceil(Math.max(0,totalItems)/size));
 if(!Number.isInteger(page)||page<1)return 1;
 return Math.min(page,total);
}

export function pageSlice<T>(rows:T[],page:number,pageSize:number):T[]{
 const current=clampPage(page,rows.length,pageSize);
 return rows.slice((current-1)*pageSize,current*pageSize);
}
