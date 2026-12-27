import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {serveMobile} from '../mobile/dev.mjs';
import {cloudHere} from '../mobile/test/cloud.mjs';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),java=n=>file(`mobile/android/app/src/main/java/com/ahmedelbehiry/infinitystudio/${n}.java`);
const post=(url,x)=>fetch(url+'__shell',{method:'POST',body:JSON.stringify({op:'cloud',...x})}).then(r=>r.json());

test('the server of the evenings is kept only when it works, and its key stays with the shell',async()=>{
 const web=await serveMobile(),cloud=await cloudHere(async()=>({}));
 try{
  assert.deepEqual(await post(web.url,{cmd:'open'}),{error:'none'});
  assert.deepEqual(await post(web.url,{cmd:'save',address:cloud.url,key:'a'.repeat(64)}),{error:'refused'});assert.equal((await post(web.url,{cmd:'state'})).cloud.ready,false);
  const saved=await post(web.url,{cmd:'save',address:cloud.url+'/',key:cloud.key});assert.equal(saved.cloud.ready,true);assert.equal(saved.cloud.address,cloud.url);assert.ok(!JSON.stringify(saved).includes(cloud.key));
  assert.equal((await post(web.url,{cmd:'save',address:cloud.url,key:''})).cloud.ready,true);assert.deepEqual(await post(web.url,{cmd:'save',address:'https://other.example',key:''}),{error:'key'});
  const room=(await post(web.url,{cmd:'open'})).cloud;assert.match(room.owner,/^[0-9a-f]{64}$/);assert.equal(cloud.invitation(),`${cloud.url}/#${room.invite}`);
  await post(web.url,{cmd:'forget'});assert.equal((await post(web.url,{cmd:'state'})).cloud.ready,false);
 }finally{cloud.close();web.close();}
});
test('the shell on Android keeps the key locked, and sends it to its own address only',()=>{
 const c=java('Cloud');assert.match(c,/Accounts\.lock\(c\.toString\(\)\)/);assert.match(c,/setInstanceFollowRedirects\(false\)/);assert.match(c,/"https"\.equals\(to\.getProtocol\(\)\)/);
 /* The fourth is `take`: the key that a phone sends to the television of the same person, behind the lock of Wire.java. */assert.equal(c.match(/getString\("key"\)/g).length,4);assert.doesNotMatch(c.slice(c.indexOf('JSONObject told('),c.indexOf('void forget')),/put\("key"[^)]*\)\s*\.put\("used"/);
 assert.match(java('MainActivity'),/near\.front = "https:\/\/" \+ HOST \+ "\/near"/);
});
test('every file that the page of the host asks for goes into the app',()=>{
 const g=file('mobile/android/app/build.gradle');for(const n of ['online.js','qr.js','hls.min.js'])assert.ok(g.includes(n),n);
 assert.match(file('mobile/www/host.js'),/party\/hls\.js/);
});
