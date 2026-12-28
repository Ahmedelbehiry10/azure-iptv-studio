import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';
import {GUEST,guestFile} from '../public/party/social.js';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('in a browser the link of an evening has only the page that offers the app',()=>{
 for(const p of GUEST)assert.ok(existsSync(new URL('../'+guestFile(p),import.meta.url)),p);
 for(const p of ['/app/web.js','/app/room.js','/watch.html','/../server.mjs','/scenes/../host.js','/room.js'])assert.equal(guestFile(p),'',p);
 for(const m of file('cloud/watch.html').matchAll(/(?:href|src)="(\/[^"]+)"|url\((\/[^)]+)\)/g))assert.ok(GUEST.includes(m[1]||m[2]),m[0]);
 assert.doesNotMatch(file('cloud/watch.html')+file('cloud/watch.js'),/<video|RTCPeer|WebSocket|fetch\(/);assert.doesNotMatch(file('cloud/worker.js'),/guestFile/);
});
test('the Windows app carries that page',()=>assert.ok(JSON.parse(file('package.json')).build.files.includes('cloud/watch.{html,js}')));
test('what plays next is told by the host alone, and everybody sees it',async()=>{
 const {socialRoom}=await import('../public/party/social.js'),guests=new Map([['a',{admitted:true,number:1,name:'x',seen:Date.now()}]]),r=socialRoom(guests);
 r.act({op:'queue',items:[{t:' First ',s:'secret'},{t:''},{t:5},{t:'x'.repeat(300)}]},null);r.act({op:'queue',items:[{t:'No'}]},guests.get('a'));
 const q=r.view(guests.get('a')).queue;assert.deepEqual(q.map(x=>x.t.length),[5,100]);assert.deepEqual(q[0],{t:'First'});
});
