import type {Metadata} from 'next';
import HomeApp from '@/components/home-app';
import {pageDescription,pageTitle} from '@/lib/search-state';

type Search=Record<string,string|string[]|undefined>;
function first(value:string|string[]|undefined){return Array.isArray(value)?value[0]||'':value||''}
function flat(params:Search){
 const out:Record<string,string>={};
 for(const [key,value] of Object.entries(params))out[key]=first(value);
 return out;
}

export async function generateMetadata({searchParams}:{searchParams:Promise<Search>}):Promise<Metadata>{
 const search=flat(await searchParams);
 const title=pageTitle(search);
 const description=pageDescription(search);
 return {title,description,openGraph:{title,description,locale:'zh_CN',type:'website',siteName:'GradPilot'},twitter:{card:'summary_large_image',title,description}};
}

export default async function Page({searchParams}:{searchParams:Promise<Search>}){
 return <HomeApp initialSearch={flat(await searchParams)}/>;
}
