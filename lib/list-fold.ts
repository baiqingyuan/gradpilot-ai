export const LIST_PREVIEW=5;

export function remainingCount(total:number,limit=LIST_PREVIEW){
 return Math.max(0,total-limit);
}

export function previewItems<T>(items:T[],expanded:boolean,limit=LIST_PREVIEW){
 return expanded||items.length<=limit?items:items.slice(0,limit);
}

export function foldToggleLabel(expanded:boolean,remaining:number){
 return expanded?'收起':`展开其余 ${remaining} 条`;
}

export function shouldFoldList(total:number,limit=LIST_PREVIEW){
 return total>limit;
}
