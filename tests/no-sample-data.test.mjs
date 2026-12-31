import {readdirSync,readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';

const banned=/示例大学|示例项目|示例导师|Sample University|Demo University/;
const roots=['app','components','lib','data','public','service','supabase','docs','scripts'];
const extraFiles=['README.md'];

function walk(dir,files=[]){
 for(const name of readdirSync(dir)){
  if(name==='node_modules'||name==='.git'||name==='.next')continue;
  const path=join(dir,name);
  const stat=statSync(path);
  if(stat.isDirectory())walk(path,files);
  else files.push(path);
 }
 return files;
}

test('production code, snapshots and seeds contain no sample universities or programmes',()=>{
 const files=[...roots.flatMap(root=>walk(root)),...extraFiles];
 const hits=[];
 for(const file of files){
  if(/\.(png|jpg|jpeg|gif|webp|ico|woff2?|bin|gz)$/i.test(file))continue;
  const text=readFileSync(file,'utf8');
  if(banned.test(text))hits.push(file);
 }
 assert.deepEqual(hits,[]);
});
