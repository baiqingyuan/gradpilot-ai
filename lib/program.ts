export type ProgramDirection={code:string;name:string;study_mode:string};
export type Program={id:string;school:string;name:string;region:string;direction:string;directions?:ProgramDirection[];degree:string;cost:string;requirement:string;isDemo?:boolean;sourceKind?:string;deadline?:string;deadlineUrl?:string;costUrl?:string;verifiedAt?:string;intake?:string};
export function programText(p:Program){return [p.name,p.direction,...(p.directions||[]).map(x=>x.name)].join(' ')}
