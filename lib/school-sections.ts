export const schoolSections=['programmes','mentors','official','radar','overview'] as const;
export type SchoolSection=typeof schoolSections[number];

export const schoolSectionLabels:Record<SchoolSection,string>={
 programmes:'已收录项目',
 mentors:'已收录导师',
 official:'官网入口',
 radar:'信息雷达',
 overview:'概况与方向',
};

export function schoolTagBadges(tags:string[]){
 const badges:string[]=[];
 if(tags.some(tag=>tag.startsWith('985')))badges.push('985');
 if(tags.some(tag=>/(^|[^0-9])211/.test(tag)||tag.includes('211')))badges.push('211');
 return badges;
}

export function defaultSchoolSection(counts:{programmes:number;mentors:number;official:number;radar:number}):SchoolSection{
 if(counts.programmes>0)return 'programmes';
 if(counts.mentors>0)return 'mentors';
 if(counts.official>0)return 'official';
 if(counts.radar>0)return 'radar';
 return 'overview';
}

export function schoolDetailStats(programmes:number,mentors:number,official:number){
 return `${programmes} 个项目 · ${mentors} 位导师 · ${official} 个官网入口`;
}
