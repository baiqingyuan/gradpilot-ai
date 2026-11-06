import {readFile,writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
const [src,dest]=process.argv.slice(2);
const data=JSON.parse(await readFile(src,'utf8'));
const display=new Intl.DisplayNames(['zh-Hans'],{type:'region'});
const alias={
 'Carnegie Mellon University':['卡内基梅隆大学','卡梅'],
 'Harvard University':['哈佛大学'], 'Stanford University':['斯坦福大学'],
 'Massachusetts Institute of Technology':['麻省理工学院','麻省理工'],
 'California Institute of Technology':['加州理工学院'],
 'University of California, Berkeley':['加州大学伯克利分校','伯克利'],
 'University of Oxford':['牛津大学'], 'University of Cambridge':['剑桥大学'],
 'Imperial College London':['伦敦帝国理工学院','帝国理工'],
 'University College London':['伦敦大学学院'],
 'The University of Melbourne':['墨尔本大学'], 'The University of Sydney':['悉尼大学'],
 'Australian National University':['澳大利亚国立大学'],
 'National University of Singapore':['新加坡国立大学'],
};
const priorities={'中国内地':0,'美国':1,'英国':2,'澳大利亚':3,'中国香港':4,'新加坡':5};
let added=0;
for(const s of data){
 if(s.source==='ror'){
  const code=s.country;
  s.country=({HK:'中国香港',MO:'中国澳门',TW:'中国台湾'})[code]||display.of(code)||code;
  if(alias[s.name]){s.aliases=[...new Set([...s.aliases,...alias[s.name]])];added++}
 }
 if(s.city&&s.city===s.subregion)s.city='';
}
data.sort((a,b)=>(priorities[a.country]??100)-(priorities[b.country]??100)||a.country.localeCompare(b.country,'zh-CN')||a.name.localeCompare(b.name,'zh-CN')||a.id.localeCompare(b.id));
const json=Buffer.from(JSON.stringify(data)); const gz=gzipSync(json,{level:9,mtime:0});
await writeFile(dest,gz);
const counts=Object.fromEntries(['中国内地','美国','英国','澳大利亚'].map(k=>[k,data.filter(x=>x.country===k).length]));
console.log(JSON.stringify({count:data.length,counts,rawBytes:json.length,gzipBytes:gz.length,addedChineseAliasRecords:added}));
