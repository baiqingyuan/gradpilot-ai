import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {strict as assert} from 'node:assert';import {test} from 'node:test';
const rows=JSON.parse(gunzipSync(readFileSync('public/data/universities.json.gz')).toString('utf8'));
test('catalog preserves identified source scope, counts and unique identifiers',()=>{
 assert.equal(new Set(rows.map(x=>x.id)).size,rows.length);
 assert.equal(rows.filter(x=>x.source==='moe-2026').length,1412);
 assert.equal(rows.filter(x=>x.tags.includes('985（2006名单）')).length,39);
 for(const [country,n] of [['美国',4433],['英国',599],['澳大利亚',144]])assert.equal(rows.filter(x=>x.country===country).length,n);
 for(const x of rows)assert.ok(x.id&&x.name&&x.country&&Array.isArray(x.aliases)&&Array.isArray(x.tags));
});
test('domestic, historic-campus and international examples remain discoverable',()=>{
 for(const name of ['四川大学','深圳大学','中国石油大学（北京）','University of Oxford','Carnegie Mellon University','The University of Melbourne']) assert.ok(rows.some(x=>x.name===name),name);
 assert.ok(rows.some(x=>x.name==='University of Oxford'&&x.aliases.includes('牛津大学')));
 assert.ok(rows.some(x=>x.name==='中国石油大学（北京）'&&x.tags.includes('211（政府参考名单）')));
});
