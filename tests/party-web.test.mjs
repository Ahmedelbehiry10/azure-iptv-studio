import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';
import {GUEST,guestFile} from '../public/party/social.js';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('the room hands out all that the page of a guest in a browser opens, and nothing else',()=>{
 for(const p of GUEST)assert.ok(existsSync(new URL('../'+guestFile(p),import.meta.url)),p);
 for(const p of ['/app/app.js','/app/library.js','/app/../server.mjs','/app/party/host.js','/app/shell.mjs','/mobile/www/app.js','/app/party/scenes/../host.js'])assert.equal(guestFile(p),'',p);
 for(const p of GUEST.filter(p=>p.endsWith('.js')))for(const m of file(guestFile(p)).matchAll(/(?:^|[;\n])\s*(?:import|export)\s*(?:[^'";]*?\sfrom\s*)?'([^']+)'|import\('([^']+)'\)/g)){const to=new URL(m[1]||m[2],'http://x'+p).pathname;assert.ok(GUEST.includes(to),p+' opens '+to);}
 for(const m of file(guestFile('/')).matchAll(/(?:href|src)="(\/[^"]+)"/g))assert.ok(GUEST.includes(m[1]),m[1]);
});
test('the Windows app carries the page of the guests',()=>{
 const rules=JSON.parse(file('package.json')).build.files.filter(r=>r.startsWith('mobile/')).flatMap(r=>{const m=/^(.*)\{([^}]*)\}(.*)$/.exec(r);return m?m[2].split(',').map(x=>m[1]+x+m[3]):[r];});
 for(const p of GUEST.map(guestFile).filter(p=>p.startsWith('mobile/')))assert.ok(rules.some(r=>r===p||r==='mobile/web/*'&&p.startsWith('mobile/web/')),p);
});
test('what plays next is told by the host alone, and everybody sees it',async()=>{
 const {socialRoom}=await import('../public/party/social.js'),guests=new Map([['a',{admitted:true,number:1,name:'x',seen:Date.now()}]]),r=socialRoom(guests);
 r.act({op:'queue',items:[{t:' First ',s:'secret'},{t:''},{t:5},{t:'x'.repeat(300)}]},null);r.act({op:'queue',items:[{t:'No'}]},guests.get('a'));
 const q=r.view(guests.get('a')).queue;assert.deepEqual(q.map(x=>x.t.length),[5,100]);assert.deepEqual(q[0],{t:'First'});
});
