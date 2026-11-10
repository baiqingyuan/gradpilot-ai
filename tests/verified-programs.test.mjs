import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
const programs=JSON.parse(await readFile('data/verified-programs.json','utf8'));
test('verified 2027 NUS data retain their applicable intake and official sources',()=>{
 const p=programs.find(x=>x.id==='nus-mcomp-general-aug2027');assert.ok(p);
 assert.match(p.intake,/2027年8月/);assert.equal(p.deadline,'2027-01-31');assert.match(p.cost,/S\$76,409/);assert.match(p.cost,/GST/);assert.match(p.cost,/52 学分/);
 assert.equal(new URL(p.deadline_url).hostname,'www.comp.nus.edu.sg');assert.equal(new URL(p.cost_url).hostname,'www.comp.nus.edu.sg');assert.equal(p.verified_at,'2026-11-10');assert.equal(p.is_demo,false);
});
