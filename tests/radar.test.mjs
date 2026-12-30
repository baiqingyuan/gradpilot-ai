import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import ts from 'typescript';
const code=ts.transpileModule(await readFile('lib/radar.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const {radarSources}=await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
test('official source catalog identifies unique HTTPS links and reviewed categories',()=>{
 const ids=new Set();const urls=new Set(); const allowed=new Set(['jwc.scu.edu.cn','yz.tsinghua.edu.cn','cs.pku.edu.cn','csd.cs.cmu.edu','www.comp.nus.edu.sg','gsas.seu.edu.cn','yzbm.uestc.edu.cn','cs.bit.edu.cn','cse.csu.edu.cn','uwaterloo.ca','ethz.ch','cc.nankai.edu.cn','cs.dlut.edu.cn','yz.neu.edu.cn','yz.cqu.edu.cn','cs.nju.edu.cn','yzb.nju.edu.cn','ccst.jlu.edu.cn','cose.seu.edu.cn','yz.uestc.edu.cn','www.kcl.ac.uk','www.tudelft.nl','cs.nyu.edu','cse.ucsd.edu','www.cis.upenn.edu','graduateprograms.brown.edu','www.cs.cityu.edu.hk','www.polyu.edu.hk','grs.um.edu.mo','www.epfl.ch','www.cit.tum.de','study.ed.ac.uk','www.ntu.edu.sg','www.manchester.ac.uk','www.unsw.edu.au','omscs.gatech.edu','siebelschool.illinois.edu']);
 for(const item of radarSources){assert.ok(!ids.has(item.id));ids.add(item.id);assert.ok(!urls.has(item.url));urls.add(item.url);const url=new URL(item.url);assert.equal(url.protocol,'https:');assert.ok(allowed.has(url.hostname));assert.match(item.verified,/^\d{4}-\d{2}-\d{2}$/);if(item.kind==='历史通知')assert.ok(item.published);}
 for(const group of ['四川大学推免资格','国内院校接收','海外申请'])assert.ok(radarSources.some(x=>x.category===group));
});
