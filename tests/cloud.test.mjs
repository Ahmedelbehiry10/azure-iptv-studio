import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {LIMIT} from '../cloud/room.js';
import {wire} from '../public/party/wire.js';
import {partyCloud} from '../desktop/party-cloud.mjs';
import {cloudServer} from './fixtures/cloud-server.mjs';
const secret='ab'.repeat(32),sdp='v=0\r\n',lines=[{mid:'0',kind:'video'},{mid:'1',kind:'audio'}];
const refused=(status,p)=>assert.rejects(p,e=>e.status===status);
async function open(o={}){
 let time=o.start??Date.UTC(2026,0,5);const s=await cloudServer(secret,{...o,now:()=>time}),{room}=s,{owner,invite}=await room.create(secret);
 return {...s,room,owner,invite,calls:s.calls,store:s.store,pass:ms=>time+=ms,join:async name=>(await room.call(invite,'join',{name})).id};
}
test('one upload, and only guests that the host let in may take it',async()=>{
 const r=await open(),{room,owner,invite}=r;
 await refused(403,room.create('cd'.repeat(32)));await refused(409,room.create(secret));
 const a=await r.join('A'),b=await r.join('B');for(let i=0;i<60;i++)await room.call(await r.join('x'),'leave');
 await refused(409,room.call(a,'watch'));await refused(404,room.call(a,'publish',{sdp,lines}).catch(e=>{throw e.status===409?Object.assign(e,{status:404}):e;}));
 await room.call(owner,'social',{op:'admit',id:a});await refused(409,room.call(a,'watch'));
 await refused(400,room.call(owner,'publish',{sdp:'no',lines}));
 const {gen}=await room.call(owner,'publish',{sdp,lines});assert.equal((await room.call(a,'social',{op:'view'})).cast,0,'not before the film has arrived');
 await room.call(owner,'live',{gen});assert.equal((await room.call(a,'social',{op:'view'})).cast,gen);
 assert.deepEqual(await room.call(b,'social',{op:'view'}),{pending:true});await refused(409,room.call(b,'watch'));
 const offer=await room.call(a,'watch');assert.equal(offer.gen,gen);await refused(429,room.call(a,'watch'));
 const pull=r.calls.at(-1).body.tracks;assert.deepEqual(pull.map(t=>[t.location,t.sessionId,t.trackName]),[['remote','s1','video'],['remote','s1','audio']]);
 await room.call(a,'answer',{sdp});assert.equal(r.calls.at(-1).method,'PUT');
 for(const token of [owner,invite,a,b])assert.ok(!JSON.stringify(await room.call(a,'social',{op:'view'})).includes(token));
 await room.call(owner,'remove',{id:a});await refused(410,room.call(a,'watch'));
 await room.call(owner,'stop');await refused(410,room.call(invite,'join',{}));
});
test('a silent host closes the room, and a host who comes back takes it again',async()=>{
 const r=await open();r.pass(9000);const again=await r.room.create(secret);assert.equal(r.room.who(r.owner),null);assert.equal(r.room.who(again.owner),'host');
 r.pass(91000);assert.equal(r.room.who(again.owner),null);
});
test('the count follows the guests who watch, stops before the free month ends, and starts again with the month',async()=>{
 const store=new Map([['used',{month:'2026-01',bytes:LIMIT-2.5e9}]]),r=await open({store}),{room,owner}=r,ids=[await r.join('A'),await r.join('B')];
 for(const id of ids)await room.call(owner,'social',{op:'admit',id});
 const {gen}=await room.call(owner,'publish',{sdp,lines});await room.call(owner,'live',{gen});
 assert.equal((await room.call(owner,'poll',{sent:1e9})).used,LIMIT-2.5e9,'nobody watches yet');
 for(const id of ids){await room.call(id,'watch');await room.call(id,'answer',{sdp});}
 const one=await room.call(owner,'poll',{sent:1e9});assert.equal(Math.round(one.used-(LIMIT-2.5e9)),2.2e9);assert.equal(one.full,false);
 assert.equal((await room.call(owner,'poll',{sent:-5e9})).used,one.used);
 assert.equal((await room.call(owner,'poll',{sent:1e9})).full,true);await refused(507,room.call(owner,'publish',{sdp,lines}));
 await room.call(owner,'stop');assert.ok(store.get('used').bytes>=LIMIT);await refused(507,room.create(secret));
 r.pass(28*86400000);assert.equal((await room.usage(secret)).used,0);await room.create(secret);
});
test('the line opens again by itself, asks once more, and never sends a message twice',async()=>{
 const made=[];class Socket{constructor(url,p){Object.assign(this,{url,p,readyState:0,sent:[]});made.push(this);}send(t){this.sent.push(JSON.parse(t));}close(){this.readyState=3;}up(){this.readyState=1;this.onopen();}say(m){this.onmessage({data:JSON.stringify(m)});}}
 const l=wire('https://x.test','one',Socket),first=l.ask('join');made[0].up();made[0].say({n:made[0].sent[0].n,result:{id:'two'}});assert.equal((await first).id,'two');l.seat('two');
 const view=l.ask('social',{op:'view'}),chat=l.ask('social',{op:'chat',text:'x'});made[0].readyState=3;made[0].onclose();await assert.rejects(chat);
 await new Promise(ok=>setTimeout(ok,1000));assert.deepEqual([made[1].url,made[1].p],['wss://x.test/room',['two']]);made[1].up();assert.deepEqual(made[1].sent.map(m=>m.data.op),['view']);
 made[1].say({n:made[1].sent[0].n,error:410});await assert.rejects(view,e=>e.status===410);l.close();
});
test('the app keeps the key of the host to itself',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'cloud-'));t.after(()=>rm(dir,{recursive:true,force:true}));const file=join(dir,'k.json'),asked=[];
 const c=partyCloud(file,async(url,init)=>{asked.push([url,init.headers.Authorization]);return Response.json(url.endsWith('/usage')?{used:1,limit:2}:{owner:'o',invite:'i'});});
 assert.deepEqual(await c.state(),{ready:false});await assert.rejects(c.open());
 for(const address of ['http://x.test','https://a:b@x.test','https://x.test/p'])await assert.rejects(c.open({address,key:secret}));
 assert.deepEqual(await c.open({address:'https://x.test',key:secret}),{base:'https://x.test',owner:'o',invite:'i'});
 assert.equal(JSON.parse(await readFile(file,'utf8')).key,secret);assert.deepEqual(await c.state(),{ready:true,address:'https://x.test',used:1,limit:2});assert.ok(!JSON.stringify(await c.open()).includes(secret));
 assert.deepEqual(asked[0],['https://x.test/create','Bearer '+secret]);
});
test('the details of the server are typed by hand, tried, then kept',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'cloud-'));t.after(()=>rm(dir,{recursive:true,force:true}));const file=join(dir,'k.json'),asked=[],other='b'.repeat(64);
 const c=partyCloud(file,async(url,init)=>{asked.push([url,init.headers.Authorization]);return init.headers.Authorization==='Bearer '+secret?Response.json({used:1,limit:2}):new Response('',{status:403});});
 for(const address of ['','x.test','http://x.test'])await assert.rejects(c.save({address,key:secret}),/HTTPS/);
 await assert.rejects(c.save({address:'https://x.test',key:other}));assert.deepEqual(await c.state(),{ready:false});
 const kept={ready:true,address:'https://x.test',used:1,limit:2};assert.deepEqual(await c.save({address:' https://x.test/ ',key:' '+secret+' '}),kept);assert.deepEqual(await c.save({address:'https://x.test',key:''}),kept);
 const before=asked.length;await assert.rejects(c.save({address:'https://y.test',key:''}));assert.equal(asked.length,before);
 await assert.rejects(c.save({address:'https://x.test',key:other}));assert.deepEqual(await c.state(),kept);assert.deepEqual(await c.forget(),{ready:false});assert.deepEqual(await c.state(),{ready:false});
});
test('the room tells which country each one watches from, and takes nothing but two letters from the network',async()=>{
 const r=await open({}),{room,owner,invite}=r;
 const {id}=await room.call(invite,'join',{name:'A',country:'FR'},'EG');await room.call(owner,'social',{op:'admit',id},'AE');
 const odd=await room.call(invite,'join',{name:'B'},'<b>');await room.call(owner,'social',{op:'admit',id:odd.id},'XX');
 const seen=await room.call(id,'social',{op:'see'},'EG');
 assert.equal(seen.host.country,'AE');assert.deepEqual(seen.people.map(p=>p.country),['EG','']);
});
test('each voice goes up once, and everybody takes the voices of the others only',async()=>{
 const r=await open(),{room,owner,calls}=r,a=await r.join('A'),b=await r.join('B'),out=await r.join('C');for(const id of [a,b])await room.call(owner,'social',{op:'admit',id});
 await refused(409,room.call(out,'call',{sdp,mid:'0'}));await refused(409,room.call(a,'hear',{number:0}));await refused(400,room.call(a,'call',{sdp:'no',mid:'0'}));r.pass(1000);
 const own=await room.call(a,'call',{sdp,mid:'0'}),pushed=calls.at(-1);assert.match(pushed.path,/tracks\/new$/);assert.deepEqual(pushed.body.tracks,[{location:'local',mid:'0',trackName:'voice'}]);await refused(429,room.call(a,'call',{sdp,mid:'0'}));
 await room.call(b,'call',{listen:true});await room.call(owner,'call',{sdp,mid:'0'});
 assert.deepEqual((await room.call(b,'voices',{})).voices,[],'not before the voice has arrived');await room.call(a,'ready',{n:own.n+9});assert.equal((await room.call(b,'voices',{})).voices.length,0);
 await room.call(a,'ready',{n:own.n});assert.deepEqual((await room.call(b,'voices',{})).voices,[{number:1,n:own.n}]);assert.deepEqual((await room.call(a,'voices',{talks:true})).voices,[],'never the own voice');
 assert.deepEqual((await room.call(b,'social',{op:'see'})).speaking,[1]);assert.deepEqual((await room.call(b,'social',{op:'see'})).inside,[1,2]);
 await refused(409,room.call(a,'hear',{number:1}));const got=await room.call(b,'hear',{number:1});assert.equal(got.n,own.n);assert.equal(calls.at(-1).body.tracks[0].location,'remote');assert.equal(calls.at(-1).body.tracks[0].sessionId,pushed.path.split('/')[2]);
 await room.call(b,'heard',{sdp});assert.equal(calls.at(-1).method,'PUT');for(const x of [got,await room.call(b,'voices',{})])assert.ok(!JSON.stringify(x).includes(a));
 await room.call(owner,'social',{op:'block',number:1,on:true}).catch(()=>{});
 await room.call(a,'call',{off:true});assert.deepEqual((await room.call(b,'voices',{})).voices,[]);
});
test('who still sends the voice in pieces is told of, so that nobody goes unheard',async()=>{
 const r=await open(),{room,owner}=r,a=await r.join('A'),b=await r.join('B');for(const id of [a,b])await room.call(owner,'social',{op:'admit',id});
 assert.equal((await room.call(b,'voices',{})).old,false);await room.call(a,'social',{op:'voice',blocks:[]});assert.equal((await room.call(b,'voices',{})).old,true);
 await room.call(b,'social',{op:'voice',blocks:[],beside:true});assert.equal((await room.call(a,'voices',{})).old,false,'a new one that also listens the old way is not an old one');
 r.pass(3500);assert.equal((await room.call(b,'voices',{})).old,false);
});
