import {NextResponse} from 'next/server';
import sources from '@/data/official-lookup.json';

// Manually checked official links. Add a row in data/official-lookup.json only after opening the page.
const SOURCES=sources;
const headers={'Cache-Control':'public, max-age=300, s-maxage=3600'};
export async function GET(request:Request){
 const q=new URL(request.url).searchParams.get('q')?.trim().toLocaleLowerCase()||'';
 if(q.length<2||q.length>100)return NextResponse.json({error:'请输入 2 至 100 个字符。'},{status:400,headers:{'Cache-Control':'no-store'}});
 const words=q.split(/\s+/).filter(Boolean);
 const compact=(value:string)=>value.toLocaleLowerCase().replace(/\s+/g,'');
 const results=SOURCES.filter(s=>words.every(w=>compact(`${s.school} ${s.program} ${s.terms}`).includes(compact(w)))).map(({terms,...source})=>source);
 return NextResponse.json({status:results.length?'ok':'unsupported',results},{headers});
}
