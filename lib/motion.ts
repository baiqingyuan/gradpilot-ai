export const easeOut:[number,number,number,number]=[0.16,1,0.3,1];
export const easeInk:[number,number,number,number]=[0.22,1,0.36,1];

export const springInk={type:'spring' as const,stiffness:460,damping:38,mass:0.72};
export const springSoft={type:'spring' as const,stiffness:380,damping:34,mass:0.8};

export const pageTransition={duration:0.22,ease:easeOut};
export const pageExit={duration:0.14,ease:easeInk};
export const collapseTransition={duration:0.28,ease:easeOut};
export const chipTransition={duration:0.2,ease:easeOut};

export function staggerDelay(index:number,step=0.018,cap=8){
 return Math.min(index,cap)*step;
}

export function prefersReducedMotion(){
 return typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function scrollPageTop(){
 if(typeof window==='undefined')return;
 window.scrollTo({top:0,behavior:prefersReducedMotion()?'auto':'smooth'});
}

export function scrollIntoViewSmooth(node:Element|null|undefined,block:ScrollLogicalPosition='start'){
 if(!node)return;
 node.scrollIntoView({block,behavior:prefersReducedMotion()?'auto':'smooth'});
}
