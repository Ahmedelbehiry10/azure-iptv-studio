import {lined} from '../public/party/lounge.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {socialRoom} from '../public/party/social.js';
import {ducking} from '../public/party/voice.js';
import {cloudServer} from './fixtures/cloud-server.mjs';
import {createParty} from '../desktop/party.mjs';
const pcm=Buffer.alloc(6400,1).toString('base64');
function room(){
 const a={name:'A'},b={name:'B'},guests=new Map([['a',a],['b',b]]);
 let time=100;
 const s=socialRoom(guests,()=>time);
 s.admit(a);s.admit(b);
 return {a,b,s,guests,advance:ms=>time+=ms};
}
test('delegation is revocable, excludes admission and never hands out host keys',()=>{
 const {a,b,s,guests}=room();
 const pause={op:'break',paused:true};
 assert.equal(s.act(pause,a).paused,false);
 s.act({op:'delegate',number:1});
 assert.equal(s.act(pause,a).paused,true);
 assert.equal(s.act({op:'delegate',number:2},a).moderator,1);
 guests.set('new',{name:'C'});
 s.act({op:'admit',id:'new'},a);
 assert.equal(s.view(guests.get('new')).pending,true);
 s.act({op:'delegate',number:0});
 s.act({op:'break',paused:false});
 assert.equal(s.act(pause,a).paused,false);
 s.act({op:'delegate',number:2});guests.delete('b');
 assert.equal(s.view().moderator,0);
});
test('one vote per person, change choice, prevent stale or closed ballots',()=>{
 const {a,b,s,guests}=room();
 const open={op:'openVote',options:['أ','ب','أ']};
 assert.equal(s.act(open,a).votes,null);
 const id=s.act(open).votes.id;
 const vote={op:'vote',vote:id,choice:1};
 s.act(vote,a);s.act(vote,a);s.act(vote,b);s.act({...vote,choice:0},b);
 assert.deepEqual(s.view().votes.options.map(o=>o.count),[1,1]);
 s.act({op:'closeVote',vote:id});s.act(vote);
 guests.delete('a');assert.equal(s.view().votes.options[1].count,1);
 s.act(open);s.act(vote,a);
 assert.equal(s.view().votes.options[1].count,0);
});
test('voice excludes self, previous history, stale packets, invalid blocks and blocked senders',()=>{
 const {a,b,s,advance,guests}=room();
 const push={op:'voice',blocks:[pcm]},read={op:'voice'};
 assert.equal(s.act(push,a).frames.length,0);
 assert.equal(s.act(read,b).frames[0].pcm,pcm);
 const c={name:'C'};guests.set('c',c);s.admit(c);
 assert.equal(s.act(read,c).frames.length,0);
 s.act({op:'restrict',number:1,blocked:true},b);
 assert.equal(s.view(a).blocked,false);
 s.act({op:'restrict',number:1,blocked:true});
 assert.equal(s.act(push,a).blocked,true);
 assert.equal(s.act(read,b).frames.length,0);
 s.act({op:'restrict',number:1,blocked:false});
 s.act({op:'voice',blocks:['not audio']},a);
 assert.equal(s.act(read,b).frames.length,0);
 s.act(push,a);advance(1300);
 assert.equal(s.act(read,b).frames.length,0);
 assert.ok(!JSON.stringify(s.view()).includes(pcm));
});
test('audio worklet emits one 200 ms packet for a tone and no packets for silence',()=>{
 let Worklet;
 runInNewContext(readFileSync(new URL('../public/party/mic.js',import.meta.url),'utf8'),{
  AudioWorkletProcessor:class{},registerProcessor:(_,c)=>Worklet=c
 });
 const worker=new Worklet(),blocks=[];
 worker.port={postMessage:data=>blocks.push(data.slice())};
 const push=buf=>worker.process([[buf]]);
 push(new Float32Array(3200));assert.equal(blocks.length,0);
 for(let i=0;i<25;i++)push(Float32Array.from({length:128},(_,j)=>0.4*Math.sin(2*Math.PI*500*(i*128+j)/16000)));
 assert.equal(blocks.length,1);
 assert.equal(blocks[0].byteLength,6400);
 assert.ok(Math.abs(blocks[0][8]-13107)<2);
});
test('ducking restores original volume and respects manual changes',()=>{
 const video={volume:0.75},duck=ducking(video);
 duck.lower(500);duck.lower(500);assert.equal(video.volume,0.24);
 duck.restore();assert.equal(video.volume,0.75);
 duck.lower(500);video.volume=0.5;duck.restore();assert.equal(video.volume,0.5);
});
test('voice over the internet gates listeners and senders by approval and removal',async t=>{
 const secret=randomBytes(32).toString('hex'),r=await cloudServer(secret);
 await new Promise(ok=>r.listen(0,'127.0.0.1',ok));
 t.after(()=>r.close());
 const origin='http://127.0.0.1:'+r.address().port;
 const send=(path,token,data={})=>fetch(origin+'/'+path,{method:'POST',headers:{Authorization:'Bearer '+token},body:JSON.stringify(data)});
 const {owner,invite}=await (await send('create',secret)).json();
 const {id}=await (await send('join',invite,{name:'Test'})).json();
 const act=async(token,data)=>(await send('social',token,{data})).json();
 const read={op:'voice'},push={op:'voice',blocks:[pcm,pcm,pcm]};
 assert.deepEqual(await act(id,push),{pending:true});
 await act(owner,{op:'admit',id});
 await act(id,push);
 const out=await act(owner,read);
 assert.deepEqual(out.frames.map(f=>f.pcm),push.blocks);
 assert.equal((await act(owner,{...read,after:out.after})).frames.length,0);
 await act(owner,{op:'restrict',number:1,blocked:true});
 assert.equal((await act(id,push)).blocked,true);
 await send('remove',owner,{id});
 assert.equal((await send('social',id,{data:read})).status,410);
});
test('LAN mode does not transport microphone packets',async t=>{
 const r=await createParty('127.0.0.1');
 t.after(()=>r.handle({token:r.owner,action:'stop'}));
 const {origin,hash}=new URL(r.url);
 const send=body=>fetch(origin+'/signal',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
 const {id}=await (await send({token:hash.slice(1),action:'join'})).json();
 r.handle({token:r.owner,action:'social',data:{op:'admit',id}});
 const data={op:'voice',blocks:[pcm]};
 assert.equal((await send({token:id,action:'social',data})).status,403);
 assert.throws(()=>r.handle({token:r.owner,action:'social',data}),/HTTPS/);
});
test('two parts of the room that lower the film share one memory of its volume',()=>{
 const video={volume:0.8},a=ducking(video),b=ducking(video);
 a.lower(500);b.lower(500,0);assert.equal(video.volume,0);
 b.restore();assert.equal(video.volume,0.8);assert.equal(a.active,false);
});
test('a quiet voice that passed the gate is sent, and only silence is kept back',()=>{
 let Worker;const blocks=[];
 class AudioWorkletProcessor{constructor(){this.port={postMessage(){}}}}
 runInNewContext(readFileSync(new URL('../public/party/mic.js',import.meta.url),'utf8'),{AudioWorkletProcessor,registerProcessor:(_name,value)=>{Worker=value},sampleRate:16000,Int16Array,Math});
 const worker=new Worker();worker.port={postMessage:data=>blocks.push(data.slice())};
 for(let i=0;i<25;i++)worker.process([[Float32Array.from({length:128},(_,j)=>0.006*Math.sin(2*Math.PI*300*(i*128+j)/16000))]]);
 assert.equal(blocks.length,1);
 for(let i=0;i<25;i++)worker.process([[new Float32Array(128)]]);
 assert.equal(blocks.length,1);
});
test('the relayed call outlives a failed answer and plays no piece twice',async t=>{
 const {relayCall}=await import('../public/party/voice.js'),started=[];let asked=0;
 globalThis.AudioContext=class{currentTime=0;destination={};createGain(){return {gain:{},connect:x=>x}}async resume(){}close(){}
  createBuffer(){return {copyToChannel(){}}}createBufferSource(){return {connect(){},start:at=>started.push(at)}}};
 t.after(()=>{delete globalThis.AudioContext});
 const frame=seq=>({seq,number:1,pcm}),call=relayCall(async()=>{asked++;if(asked===2)throw Error('line');return {after:2,frames:asked<4?[frame(1),frame(2)]:[]};});
 let ended=false;await call.start({heard(){},failed(){ended=true}});
 await new Promise(ok=>setTimeout(ok,1100));call.stop();
 assert.ok(asked>=4);assert.equal(ended,false);
 assert.equal(started.length,2);assert.ok(started[0]>=0.2);assert.ok(Math.abs(started[1]-started[0]-0.2)<1e-9);
});
test('the map puts people under their countries, shows all of them, and keeps the signs apart',async()=>{
 const {byCountry,frame,apart}=await import('../public/party/map.js'),{SPOTS,OUTLINES,HEIGHT}=await import('../public/party/world.js');
 for(const c of ['EG','AE','SA','BH','SG','US','FR'])assert.ok(SPOTS[c],c);assert.ok(OUTLINES.EG&&!OUTLINES.AQ);for(const [x,y] of Object.values(SPOTS))assert.ok(x>=0&&x<=1000&&y>=0&&y<=HEIGHT+60);
 const got=byCountry([{number:0,country:'AE'},{number:1,country:'EG'},{number:2,country:'EG'},{number:3,country:''},{number:4,country:'<b'}],SPOTS);assert.deepEqual(got.lands.map(l=>[l.code,l.people.length]),[['EG',2],['AE',1]]);assert.equal(got.unknown.length,2);
 for(const list of [[],['EG'],['EG','AE'],['US','AU','BH']]){const at=list.map(c=>SPOTS[c]),[x,y,w,h]=frame(at,2,HEIGHT);assert.ok(Math.abs(w/h-2)<.01);for(const p of at)assert.ok(p[0]>=x&&p[0]<=x+w&&p[1]>=y&&p[1]<=y+h,list.join());}
 const s=apart([{x:100,y:100,w:90,h:34},{x:110,y:104,w:90,h:34},{x:120,y:96,w:90,h:34}]);for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)assert.ok(Math.abs(s[i].x-s[j].x)>=90||Math.abs(s[i].y-s[j].y)>=34);
});
test('a message crosses the film at the pace of its length, and none runs over another',async()=>{
 const {crossTime,laneFor}=await import('../public/party/lounge.js');assert.ok(crossTime(8,1440)>=6000&&crossTime(8,1440)<=7000);assert.ok(crossTime(120,1440)>crossTime(30,1440));assert.ok(crossTime(5000,1440)<=15000);
 assert.deepEqual(laneFor([],{now:0,last:7000}),{lane:0,wait:0});assert.equal(laneFor([{clear:2000,end:7000}],{now:100,last:7000}).lane,1);
 const full=Array(3).fill({clear:2000,end:12000});assert.deepEqual(laneFor(full,{now:1000,last:7000}),{lane:0,wait:4000});assert.equal(laneFor(full,{now:6000,last:7000}).wait,0);
});
test('two rounds: everybody marks what they like, then the order, and the result is told once',()=>{
 const {a,b,s}=room();
 assert.equal(s.act({op:'openRounds',options:['A','B','C']},a).votes,null);
 const v=s.act({op:'openRounds',options:['A','B','C','A']}).votes;assert.deepEqual([v.many,v.steps,v.options.length],[true,2,3]);
 s.act({op:'vote',vote:v.id,choice:2},a);s.act({op:'vote',vote:v.id,choice:1},a);s.act({op:'vote',vote:v.id,choice:2},b);s.act({op:'vote',vote:v.id,choice:0});s.act({op:'vote',vote:v.id,choice:0});
 assert.deepEqual(s.view().votes.options.map(o=>o.count),[0,1,2]);
 const o=s.act({op:'closeVote',vote:v.id}).order;assert.deepEqual([o.second,o.closed,o.items.map(x=>x.t)],[true,false,['C','B']]);assert.equal(s.view().result,null);
 s.act({op:'order',order:o.id,picks:[1,0,1,9,'x']},a);s.act({op:'order',order:o.id,picks:[1]},b);assert.deepEqual(s.view(a).order.items.map(x=>x.rank),[2,1]);
 assert.equal(s.act({op:'closeOrder',order:o.id},a).order.closed,false);
 const done=s.act({op:'closeOrder',order:o.id});assert.deepEqual(done.result,{id:o.id,items:['B','C']});
 s.act({op:'order',order:o.id,picks:[0]},b);assert.deepEqual(s.view().result.items,['B','C']);
});
test('one round goes straight to the result, and an order can be voted on by itself',()=>{
 const {a,s}=room();const v=s.act({op:'openRounds',options:['A','B'],steps:1}).votes;s.act({op:'vote',vote:v.id,choice:1},a);
 assert.deepEqual(s.act({op:'closeVote',vote:v.id}).result,{id:v.id,items:['B']});
 s.act({op:'queue',items:[{t:'one'},{t:'two'},{t:'three'}]});const o=s.act({op:'openOrder'}).order;assert.equal(s.view().result,null);
 assert.equal(s.act({op:'openRounds',options:['A','B']}).votes.closed,true);
 s.act({op:'order',order:o.id,picks:[2]},a);assert.deepEqual(s.act({op:'closeOrder',order:o.id}).result.items,['three','one','two']);
 const p=s.act({op:'openOrder'}).order;assert.equal(s.act({op:'closeOrder',order:p.id}).result,null);
});
test('the playlist takes the result: voted names first, the rest as it was',()=>{
 const out=lined(['a','b','c'],['c','new','gone'],x=>x,n=>n==='new'?n:null);assert.deepEqual(out,{list:['c','new','a','b'],missing:['gone']});
});
