import {NextResponse} from 'next/server';

// These are manually verified links, not a live crawl or a complete program database.
const SOURCES=[
 {id:'oxford-acs',school:'University of Oxford（牛津大学）',program:'MSc in Advanced Computer Science',url:'https://www.ox.ac.uk/admissions/graduate/courses/msc-advanced-computer-science',terms:'oxford 牛津 大学 advanced computer science 高级计算机 科学 计算机 硕士',verifiedAt:'2026-11-06'},
 {id:'cmu-mscs',school:'Carnegie Mellon University（卡内基梅隆大学）',program:'Master of Science in Computer Science',url:'https://csd.cs.cmu.edu/academics/masters/admissions',terms:'carnegie mellon cmu 卡内基 梅隆 大学 computer science 计算机 科学 硕士 mscs',verifiedAt:'2026-11-06'},
 {id:'nus-mcomp',school:'National University of Singapore（新加坡国立大学）',program:'Master of Computing (General Track)',url:'https://www.comp.nus.edu.sg/programmes/pg/mcomp-gen/application/',terms:'national university of singapore nus 新加坡 国立 大学 computing 计算机 计算 硕士 mcomp',verifiedAt:'2026-11-06'},
];
const headers={'Cache-Control':'public, max-age=300, s-maxage=3600'};
export async function GET(request:Request){
 const q=new URL(request.url).searchParams.get('q')?.trim().toLocaleLowerCase()||'';
 if(q.length<2||q.length>100)return NextResponse.json({error:'请输入 2 至 100 个字符。'},{status:400,headers:{'Cache-Control':'no-store'}});
 const words=q.split(/\s+/).filter(Boolean);
 const compact=(value:string)=>value.toLocaleLowerCase().replace(/\s+/g,'');
 const results=SOURCES.filter(s=>words.every(w=>compact(`${s.school} ${s.program} ${s.terms}`).includes(compact(w)))).map(({terms,...source})=>source);
 return NextResponse.json({status:results.length?'ok':'unsupported',results},{headers});
}
