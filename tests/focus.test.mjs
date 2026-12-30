import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';
const code=ts.transpileModule(await readFile('lib/focus.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const exports={};vm.runInNewContext(code,{exports,Array});const focus=exports.focusProgram;
test('focuses on explicitly related programs without relying on school name',()=>{
 assert.equal(focus({name:'哲学学院 · 中国哲学',direction:''}),null);
 assert.equal(focus({name:'计算机学院 · 哲学',direction:''}),null);
 assert.ok(focus({name:'计算机学院 · 计算机科学与技术',direction:''}));
 assert.ok(focus({name:'密码与网络空间安全学院 · 密码（145200）',direction:''}));
 assert.ok(focus({name:'计算机学院 · 计算数学（070102）',direction:''}));
 assert.ok(focus({name:'Master of Science in Computer Science · 2027',direction:''}));
 assert.ok(focus({name:'计算机学院 · 电子信息',direction:''}));
 assert.ok(focus({name:'计算机科学与技术系 · 电子信息',direction:'',directions:[{name:'工程硕博士培养改革专项'}]}).directions.some(d=>d.name==='工程硕博士培养改革专项'));
 const system=focus({name:'计算机学院 · 电子信息',direction:'',directions:[{name:'操作系统'},{name:'人工智能'},{name:'其他未标注'}]});
 assert.equal(system.directions.length,2);assert.ok(system.directions.some(d=>d.name==='操作系统'));
});
test('keeps only related directions of cross-disciplinary programs and marks the subset',()=>{
 const p=focus({name:'哲学学院 · 应用伦理',direction:'',directions:[{name:'人工智能伦理',study_mode:'全日制'},{name:'医学伦理',study_mode:'全日制'}]});
 assert.equal(p.directions.length,1);assert.equal(p.directions[0].name,'人工智能伦理');assert.equal(p.scope_filtered,true);
 const full=focus({name:'人工智能学院 · 人工智能',direction:'',directions:[{name:'不设方向'}]});assert.equal(full.directions.length,1);assert.equal(full.scope_filtered,undefined);
});
test('does not classify broad information labels or management degrees as technical programmes',()=>{
 assert.equal(focus({name:'地球科学学院 · 地球探测与信息技术'}),null);
 assert.equal(focus({name:'地理学院 · 地图学与地理信息系统'}),null);
 assert.equal(focus({name:'商学院 · 工商管理',directions:[{name:'机器人与智能制造'}]}),null);
 assert.ok(focus({name:'Master of Information Technology'}));
 const cross=focus({name:'地理学院 · 地图学与地理信息系统',directions:[{name:'地理智能（GeoAI）人工智能'},{name:'遥感应用'}]});
 assert.equal(cross.directions.length,1);assert.equal(cross.scope_filtered,true);
});

test('Melbourne coursework and research programmes reach the focused public listing',async()=>{
 const rows=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>p.school==='University of Melbourne');
 assert.equal(rows.length,9);
 for(const p of rows)assert.ok(focus(p),p.id);
});

test('2026-12-30 computing additions pass the public listing filter',async()=>{
 const rows=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>/^(bit-cs-recommend-2027-|csu-cs-recommend-2027-|nwpu-cs-phd-2027-|waterloo-mmath-cs|eth-msc-computer-science|columbia-cs-ms|imperial-computing-msc-2027)/.test(p.id));
 assert.equal(rows.length,12);
 for(const programme of rows)assert.ok(focus(programme),programme.id);
});
test('2026-12-30 catalog and overseas additions pass the public listing filter',async()=>{
 const rows=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>/^(cqu-cs-catalog-2027-|cqu-sse-catalog-2027-|neu-cs-catalog-2027-|neu-sse-catalog-2027-|kcl-advanced-computing-msc-2027|kcl-ai-msc-2027|tudelft-msc-computer-science|nyu-mscs|ucsd-ms-cs-fall2027|upenn-mse-cis|brown-scm-cs)/.test(p.id));
 assert.equal(rows.length,17);
 for(const programme of rows)assert.ok(focus(programme),programme.id);
});
test('2026-12-30 thin-coverage programmes pass the public listing filter',async()=>{
 const ids=['mcgill-msc-cs-thesis-fall2027','mcgill-phd-cs','berkeley-ms-cs-fall2027','berkeley-phd-cs-fall2027','uci-ms-cs','uci-phd-cs','cmu-msml','uoft-phd-cs','cambridge-mphil-mlmi-2027','ucla-mscs-overview'];
 const rows=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>ids.includes(p.id));
 assert.equal(rows.length,ids.length);
 for(const programme of rows)assert.ok(focus(programme),programme.id);
});
test('2026-12-30 mentor-round overseas programmes pass the public listing filter',async()=>{
 const ids=['manchester-ai-msc-2027','manchester-cyber-msc-2027','manchester-ml-msc-2027','edinburgh-cs-msc-2027','utaustin-ms-cs-oncampus','utaustin-mscs-online','uiuc-phd-cs','gatech-phd-cs','gatech-omscs'];
 const rows=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>ids.includes(p.id));
 assert.equal(rows.length,ids.length);
 for(const programme of rows)assert.ok(focus(programme),programme.id);
});

test('Hunan recommend and Xiamen Hong Kong-Macao-Taiwan computing programmes pass the public listing filter',async()=>{
 const rows=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>p.id.startsWith('hnu-cs-recommend-2027-')||p.id.startsWith('xmu-informatics-hmt-2027-'));
 assert.equal(rows.length,19);
 for(const programme of rows)assert.ok(focus(programme),programme.id);
});

test('all five verified HKU computing-related programmes pass the public listing filter',async()=>{
 const published=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>p.school==='University of Hong Kong');
 assert.equal(published.length,5);
 for(const programme of published)assert.ok(focus(programme),programme.id);
});

test('CUHK taught and research computing programmes reach the public listing',async()=>{
 const rows=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>p.school==='Chinese University of Hong Kong');
 assert.equal(rows.length,7);
 for(const programme of rows)assert.ok(focus(programme),programme.id);
});

test('CityUHK taught and research computing programmes reach the public listing',async()=>{
 const rows=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>p.school==='City University of Hong Kong');
 assert.equal(rows.length,9);
 for(const programme of rows)assert.ok(focus(programme),programme.id);
});

test('PolyU computing programmes, including blockchain and metaverse, reach the listing',async()=>{
 const rows=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>p.school==='Hong Kong Polytechnic University');
 assert.equal(rows.length,12);
 for(const programme of rows)assert.ok(focus(programme),programme.id);
});

test('HKBU programmes in the computing-related scope reach the public listing',async()=>{
 const rows=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>p.school==='Hong Kong Baptist University');
 assert.equal(rows.length,8);
 for(const programme of rows)assert.ok(focus(programme),programme.id);
});

test('Lingnan computing programmes and separate entry cohorts reach the public listing',async()=>{
 const rows=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>p.school==='Lingnan University');
 assert.equal(rows.length,12);
 for(const programme of rows)assert.ok(focus(programme),programme.id);
});

test('EdUHK technical and applied AI programmes reach the public listing',async()=>{
 const rows=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>p.school==='Education University of Hong Kong');
 assert.equal(rows.length,8);
 for(const programme of rows)assert.ok(focus(programme),programme.id);
});

test('University of Macau computing programmes and data science specializations pass the listing filter',async()=>{
 const rows=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>p.school==='University of Macau');
 assert.equal(rows.length,18);
 for(const programme of rows)assert.ok(focus(programme),programme.id);
});

test('MUST computing science, data and intelligent systems reach the public listing',async()=>{
 const rows=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>p.school==='Macau University of Science and Technology');
 assert.equal(rows.length,12);
 for(const programme of rows)assert.ok(focus(programme),programme.id);
});

test('Macau CityU computing and related applied data programmes are listed',async()=>{
 const rows=JSON.parse(await readFile('data/verified-programs.json','utf8')).filter(p=>p.school==='City University of Macau');
 assert.equal(rows.length,7);
 for(const programme of rows)assert.ok(focus(programme),programme.id);
});
