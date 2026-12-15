export type CatalogMode='focused'|'all';
export type SchoolBrowse={
 q:string;
 country:string;
 province:string;
 tag:string;
 coverage:string;
 catalog:CatalogMode;
 page:number;
 id:string;
};

export const emptySchoolBrowse:SchoolBrowse={q:'',country:'全部',province:'全部',tag:'全部',coverage:'全部',catalog:'focused',page:1,id:''};

/** Default list stays on schools that already have material. A query or an explicit filter searches the full catalog. */
export function catalogIsFocused(input:Pick<SchoolBrowse,'q'|'country'|'province'|'tag'|'coverage'|'catalog'>){
 return input.catalog!=='all'&&!input.q.trim()&&input.country==='全部'&&input.province==='全部'&&input.tag==='全部'&&input.coverage==='全部';
}

export function focusedCatalogIncludes(kind:string){
 return kind!=='directory';
}
