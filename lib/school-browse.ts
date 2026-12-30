export type CatalogMode='focused'|'all';
export const schoolLightFilters=['全部','programmes','mentors'] as const;
export type SchoolLight=typeof schoolLightFilters[number];

export type SchoolBrowse={
 q:string;
 country:string;
 province:string;
 tag:string;
 coverage:string;
 light:SchoolLight;
 catalog:CatalogMode;
 page:number;
 id:string;
};

export const emptySchoolBrowse:SchoolBrowse={q:'',country:'全部',province:'全部',tag:'全部',coverage:'全部',light:'全部',catalog:'focused',page:1,id:''};

export function schoolLightOf(value:string|undefined):SchoolLight{
 return value==='programmes'||value==='mentors'?value:'全部';
}

/** Default list stays on schools that already have material. A query or an explicit filter searches the full catalog. */
export function catalogIsFocused(input:Pick<SchoolBrowse,'q'|'country'|'province'|'tag'|'coverage'|'catalog'>){
 return input.catalog!=='all'&&!input.q.trim()&&input.country==='全部'&&input.province==='全部'&&input.tag==='全部'&&input.coverage==='全部';
}

export function focusedCatalogIncludes(kind:string){
 return kind!=='directory';
}

/** Mainland catalog names are already the official Chinese name. Do not replace them with a traditional alias. */
export function catalogSchoolHeading(name:string,displayName:string,aliases:string[]=[]){
 if(/[\u4e00-\u9fff]/.test(name))return name;
 if(displayName)return displayName;
 const chinese=aliases.find(alias=>/[\u4e00-\u9fff]/.test(alias)&&alias!==name);
 return chinese?.match(/[\u4e00-\u9fff·]+/)?.[0]||'';
}
