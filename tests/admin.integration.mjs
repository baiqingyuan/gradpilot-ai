import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';

test('admin checks identity and role before returning protected data', {timeout:30000}, async t => {
  const mock=createServer((req,res)=>{
    res.setHeader('Content-Type','application/json');
    const token=req.headers.authorization;
    if(req.url==='/auth/v1/user'){res.statusCode=token==='Bearer invalid'?401:200;res.end('{}');}
    else if(req.url==='/rest/v1/rpc/is_admin') res.end(token==='Bearer administrator'?'true':'false');
    else if(req.url?.startsWith('/rest/v1/programs?')) res.end('[{"id":"1","school":"Verified school","name":"Test","is_demo":false}]');
    else if(req.url?.startsWith('/rest/v1/sources?')) res.end('[{"id":"1","name":"Private source","url":"https://example.invalid","active":false}]');
    else {res.statusCode=404;res.end('{}');}
  });
  await new Promise(resolve=>mock.listen(0,'127.0.0.1',resolve));
  const port=mock.address().port;
  const app=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p','3197'],{env:{...process.env,SUPABASE_URL:`http://127.0.0.1:${port}`,SUPABASE_ANON_KEY:'test-key'},stdio:'ignore'});
  t.after(()=>{app.kill();mock.close();});
  for(let i=0;i<100;i++){try{await fetch('http://127.0.0.1:3197/admin');break}catch{await delay(100)}}
  async function page(token){return (await fetch('http://127.0.0.1:3197/admin',{headers:token?{cookie:`gp_admin_session=${token}`}:{}})).text();}
  for(const token of [null,'invalid','ordinary']) {const html=await page(token);assert.doesNotMatch(html,/Private source/);assert.match(html,/管理员登录/);}
  assert.match(await page('administrator'),/Private source/);
  const programs=await (await fetch('http://127.0.0.1:3197/api/programs')).json(); assert.equal(programs.status,'connected'); assert.equal(programs.programs[0].school,'Verified school');
  const unauth=await fetch('http://127.0.0.1:3197/api/advisor',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({question:'test'})}); assert.equal(unauth.status,401);
});
