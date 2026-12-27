import {test} from 'node:test';
import assert from 'node:assert/strict';
import {socialRoom} from '../public/party/social.js';
import {createParty} from '../desktop/party.mjs';
import {cloudServer} from './fixtures/cloud-server.mjs';
import {randomBytes} from 'node:crypto';

test('lobby readiness, host-only countdown, cancellation and server clock',()=>{
 let time=10;
 const group=new Map(),room=socialRoom(group,()=>time);
 room.act({op:'lobby'});
 const a={name:'A'},b={name:'B'};
 group.set('a',a);group.set('b',b);
 room.act({op:'admit',id:'a'});
 room.act({op:'admit',id:'b'},a);
 assert.deepEqual(room.view(b),{pending:true});
 room.act({op:'admit',id:'b'});
 room.act({op:'ready',ready:true},a);
 assert.equal(room.act({op:'start'},b).phase,'lobby');
 // The host does not wait for everybody to press ready: b never did.
 assert.equal(room.view().people.find(p=>p.name==='B').ready,false);
 assert.equal(room.act({op:'start'}).remaining,5000);
 time+=2000;
 assert.equal(room.act({op:'cancel'},a).remaining,3000);
 assert.equal(room.act({op:'cancel'}).phase,'lobby');
 room.act({op:'start'});time+=4999;
 assert.equal(room.live(),false);
 time++;
 assert.equal(room.live(),true);
});

test('chat limit, throttling, reactions and no history before admission',()=>{
 let time=10;
 const a={name:'مضيف مزيف'},b={name:'إضافة'};
 const room=socialRoom(new Map([['a',a],['b',b]]),()=>time);
 room.admit(a);
 room.act({op:'chat',text:'early'});
 room.admit(b);
 assert.deepEqual(room.view(b).messages,[]);
 assert.ok(room.act({op:'react',text:'other'},a).error);
 assert.ok(room.act({op:'chat',text:'x'.repeat(241)},a).error);
 room.act({op:'react',text:'😂'},a);
 assert.ok(room.act({op:'chat',text:'spam'},a).error);
 assert.equal(room.view(b).messages[0].number,1);
 for(let i=0;i<45;i++){time+=1000;room.act({op:'chat',text:String(i)},a)}
 const recent=room.view(b).messages;
 assert.equal(recent.length,40);
 assert.equal(recent[0].text,'5');
 assert.equal(recent.at(-1).text,'44');
});

for(const mode of ['LAN','cloud'])test(mode+' guest isolation, membership, readiness and media gate over HTTP',async t=>{
 const local=mode==='LAN',secret=randomBytes(32).toString('hex');
 let host,origin,invite,owner,base;
 if(local){
  const r=await createParty('127.0.0.1');
  t.after(()=>r.handle({token:r.owner,action:'stop'}));
  base=new URL(r.url);origin=base.origin;invite=base.hash.slice(1);owner=r.owner;
  host=async(action,args={})=>r.handle({action,token:owner,...args});
 }else{
  const s=await cloudServer(secret);
  await new Promise(ok=>s.listen(0,'127.0.0.1',ok));t.after(()=>s.close());
  origin='http://127.0.0.1:'+s.address().port;
  ({owner,invite}=await (await send('create',secret)).json());
  host=async(action,args={})=>(await send(action,owner,args)).json();
 }
 function send(action,token,args={}){
  const path=local?'signal':action;
  return fetch(origin+'/'+path,{method:'POST',headers:{origin,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action,token,...args})});
 }
 if(local)for(const path of ['/app/room.css','/app/web.js']){
  const res=await fetch(origin+path);assert.equal(res.status,200);
  assert.match(res.headers.get('content-type'),path.endsWith('css')?/css/:/javascript/);
 }
 const admin=data=>host('social',{data});
 const client=async(token,data)=>(await send('social',token,{data})).json();
 await admin({op:'lobby'});
 const join=async name=>(await (await send('join',invite,{name})).json()).id;
 const a=await join('A'),b=await join('B');
 await admin({op:'admit',id:a});
 await client(a,{op:'chat',text:'first'});
 assert.deepEqual(await client(b,{op:'view'}),{pending:true});
 assert.deepEqual(await client(b,{op:'chat',text:'blocked'}),{pending:true});
 assert.equal((await host('poll')).social.messages.length,1);
 const state=await client(a,{op:'view'});
 assert.equal(state.people.length,1);
 for(const privateKey of [a,b,owner,invite])assert.ok(!JSON.stringify(state).includes(privateKey));
 await admin({op:'admit',id:b});
 assert.equal((await client(b,{op:'view'})).messages.length,0);
 await client(b,{op:'react',text:'❤️'});
 assert.equal((await client(a,{op:'view'})).messages.at(-1).text,'❤️');
 await client(a,{op:'ready',ready:true});
 await client(b,{op:'ready',ready:true});
 assert.equal((await admin({op:'start'})).phase,'countdown');
 if(local){
  await host('offer',{id:a,sdp:'early'});
  assert.deepEqual(await (await send('poll',a)).json(),{});
 }else assert.equal((await send('watch',a)).status,409);
 await host('remove',{id:b});
 assert.equal((await send('social',b,{data:{op:'view'}})).status,local?403:410);
 assert.equal((await client(a,{op:'view'})).people.length,1);
 await host('remove',{id:a});
 assert.equal((await host('poll')).social.phase,'lobby');
});

test('the clock of the film, a friend who fell behind, asking and the look of the room',()=>{
 let time=0;
 const group=new Map(),room=socialRoom(group,()=>time),a={name:'A'},b={name:'B'};
 group.set('a',a);group.set('b',b);
 room.act({op:'admit',id:'a'});room.act({op:'admit',id:'b'});
 room.act({op:'film',on:true});room.act({op:'clock',t:100,length:6000,playing:true});
 const seen=(g,moving)=>room.act({op:'view',moving,here:moving},g),of=n=>room.view().people.find(p=>p.name===n);
 seen(a,true);seen(b,true);
 for(let i=0;i<20;i++){time+=1000;seen(a,true);seen(b,false);}
 assert.equal(of('A').late,null);
 assert.equal(of('B').late.away,true);assert.ok(of('B').late.by>=15&&of('B').late.by<=20);
 assert.equal(of('B').here,false);seen(b,true);assert.equal(of('B').here,true);
 // Going back to where the friend stopped forgets the delay.
 room.act({op:'forget',number:of('B').number});assert.equal(of('B').late,null);
 // A message remembers the minute of the film.
 room.act({op:'chat',text:'hello'},a);assert.equal(room.view().messages.at(-1).at,120);
 // Only the host steers until the room is shared.
 room.act({op:'ask',act:'pause'},a);assert.equal(room.view().asks.length,0);
 room.act({op:'share',all:true});room.act({op:'ask',act:'pause'},a);assert.equal(room.view().asks.at(-1).act,'pause');
 room.act({op:'look',look:'gate'},a);assert.equal(room.look,'gold');
 room.act({op:'look',look:'nonsense'});assert.equal(room.look,'gold');
 room.act({op:'look',look:'gate'});assert.equal(room.look,'gate');
});

test('pictures, voice messages, deleting and the limits of the room',()=>{
 let time=0;const group=new Map(),room=socialRoom(group,()=>time+=2000),a={name:'A'},b={name:'B'},out={name:'C'};
 group.set('a',a);group.set('b',b);group.set('c',out);room.act({op:'admit',id:'a'});room.act({op:'admit',id:'b'});
 const file='QUJD'.repeat(40),last=()=>room.view().messages.at(-1);
 assert.equal(room.act({op:'send',kind:'image',mime:'image/webp',width:800,height:450,file},a).error,undefined);
 const id=last().media.id;assert.equal(last().media.width,800);assert.ok(!JSON.stringify(room.view()).includes(file));
 assert.deepEqual(room.act({op:'get',id},b).file,{mime:'image/webp',data:file});
 assert.equal(room.act({op:'get',id},out).file,undefined);
 for(const bad of [{kind:'image',mime:'image/svg+xml',file},{kind:'voice',mime:'text/html',length:3,file},{kind:'image',mime:'image/png',file:'<b>'},{kind:'image',mime:'image/png',file:'A'.repeat(900000)},{kind:'voice',mime:'audio/mp4',length:500,file}])assert.ok(room.act({op:'send',...bad},a).error,bad.mime);
 room.act({op:'send',kind:'voice',mime:'audio/mp4',length:4.23,wave:'0123456789',file},a);assert.equal(last().media.length,4.2);assert.equal(last().media.wave,'0123456789');
 // Only the one who sent it, or who runs the room, deletes it.
 const seq=last().seq,voice=last().media.id;room.act({op:'erase',seq},b);assert.equal(last().seq,seq);
 room.act({op:'erase',seq},a);assert.notEqual(last()?.seq,seq);assert.deepEqual(room.view().erased,[seq]);assert.equal(room.act({op:'get',id:voice},b).file,null);
 room.act({op:'restrict',number:1,blocked:true});assert.ok(room.act({op:'send',kind:'voice',mime:'audio/mp4',length:2,file},a).error);
 // A room that fills up lets go of the oldest files.
 const large='A'.repeat(840000);for(let i=0;i<34;i++)room.act({op:'send',kind:'image',mime:'image/webp',width:9,height:9,file:large},b);
 assert.equal(room.act({op:'get',id},b).file,null);assert.ok(room.act({op:'get',id:last().media.id},a).file);
});

test('names in a message',async()=>{
 const {calling,named}=await import('../public/party/media.js');
 assert.deepEqual(calling('hi @sa'),{word:'sa',from:3});assert.equal(calling('mail@sa'),null);
 assert.deepEqual(named('@سارة علي تعالي',['سارة','سارة علي']),[{text:'@سارة علي',name:'سارة علي'},{text:' تعالي'}]);
 assert.deepEqual(named('@Sam2 hi',['Sam']),[{text:'@Sam2 hi'}]);
});
test('a guest wishes for a film or a vote, one wish each, until the host has seen to it',()=>{
 let time=0;const group=new Map(),room=socialRoom(group,()=>time),a={name:'A'},b={name:'B'};group.set('a',a);group.set('b',b);
 room.act({op:'admit',id:'a'});assert.equal(room.act({op:'wish',text:'Heat'},b).wishes,undefined);room.act({op:'admit',id:'b'});time+=5000;
 assert.deepEqual(room.act({op:'wish',text:' Heat '},a).wishes.map(w=>[w.name,w.text]),[['A','Heat']]);assert.ok(room.act({op:'wish',text:'Dark'},a).error);
 time+=5000;room.act({op:'wish',text:''},a);room.act({op:'wish',text:'x'.repeat(200)},b);const all=room.view().wishes;assert.deepEqual(all.map(w=>[w.name,w.text.length]),[['A',0],['B',80]]);
 room.act({op:'granted',wish:all[0].id},b);assert.equal(room.view().wishes.length,2);room.act({op:'granted',wish:all[0].id});assert.deepEqual(room.view().wishes.map(w=>w.name),['B']);
});
