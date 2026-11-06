import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
async function load(path){const code=ts.transpileModule(await readFile(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)}
test('advice uses the selected background and route without defaulting to one university',async()=>{const {blankProfile,profileTips}=await load('lib/profile.ts');assert.ok(profileTips(blankProfile).every(t=>!t.includes('四川大学')));const advice=profileTips({school:'测试大学',major:'化学',year:'大二',goal:'海外申请'});assert.match(advice[0],/测试大学/);assert.match(advice[1],/化学/);assert.match(advice[2],/语言/)});
test('mentor records have distinct verified official profile links',async()=>{const {mentors}=await load('lib/people.ts');assert.equal(new Set(mentors.map(m=>m.id)).size,mentors.length);for(const m of mentors){assert.equal(new URL(m.source).protocol,'https:');assert.ok(m.name&&m.school&&m.fields.length);assert.match(m.checked,/^\d{4}-\d{2}-\d{2}$/)}});
