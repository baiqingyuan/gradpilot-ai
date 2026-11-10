import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
const programs=JSON.parse(await readFile('data/verified-programs.json','utf8'));
test('verified 2027 NUS data retain their applicable intake and official sources',()=>{
 const p=programs.find(x=>x.id==='nus-mcomp-general-aug2027');assert.ok(p);
 assert.match(p.intake,/2027年8月/);assert.equal(p.deadline,'2027-01-31');assert.match(p.cost,/S\$76,409/);assert.match(p.cost,/GST/);assert.match(p.cost,/52 学分/);
 assert.equal(new URL(p.deadline_url).hostname,'www.comp.nus.edu.sg');assert.equal(new URL(p.cost_url).hostname,'www.comp.nus.edu.sg');assert.equal(p.verified_at,'2026-11-10');assert.equal(p.is_demo,false);
});
test('deadline notes preserve official time zones and fee categories',()=>{
 const ox=programs.find(x=>x.id==='oxford-msc-acs-2027');const cmu=programs.find(x=>x.id==='cmu-mscs-fall2027');const stanford=programs.find(x=>x.id==='stanford-mscs-autumn2027');
 assert.equal(ox.deadline,'2027-01-06');assert.match(ox.deadline_note,/英国时间.*12:00/);assert.match(ox.cost,/Overseas £46,350/);assert.match(ox.cost,/Home £20,100/);
 assert.equal(cmu.deadline,'2026-12-09');assert.match(cmu.deadline_note,/EST.*15:00/);assert.match(cmu.intake,/未.*写明入学年份/);
 assert.equal(stanford.deadline,'2026-12-08');assert.match(stanford.deadline_note,/未列具体截止时间/);assert.match(stanford.intake,/未写明入学年份/);
});
test('Australian programs do not invent international deadlines or prices',()=>{
 for(const id of ['unimelb-mcs-overview','sydney-mcs-overview','unsw-mit-overview']){
  const p=programs.find(x=>x.id===id);assert.ok(p);assert.equal(p.deadline,null);assert.match(p.cost,/待核实/);assert.equal(new URL(p.deadline_url).protocol,'https:');
 }
});
