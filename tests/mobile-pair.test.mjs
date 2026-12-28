import test from 'node:test';
import assert from 'node:assert/strict';
import {own,step} from '../mobile/www/pair.js';
import {socialRoom} from '../public/party/social.js';
test('A friend who is near the room catches up softly, and jumps only from far',()=>{
 assert.deepEqual(step(100,100.05),{jump:false,rate:1});assert.equal(step(100,110).jump,true);assert.equal(step(110,100).jump,true);
 assert.ok(step(100,100.6).rate>1&&step(100,100.6).rate<=1.08);assert.ok(step(100.6,100).rate<1&&step(100.6,100).rate>=.92);
});
const lib=(rows,near=false,list=[])=>({now:{id:'a'},seek:async()=>({rows,near}),about:async()=>({seasons:[{list}]})});
test('The film of the room is found in the own subscription, and only that one',async()=>{
 const dune={k:'movie',t:'Dune',y:'2021',i:1},old={k:'movie',t:'Dune',y:'1984',i:2};
 assert.equal((await own(lib([old,dune]),{title:'Dune',sub:'2021'})).row,dune);assert.equal(await own(lib([old]),{title:'Dune',sub:'2021'}),null);
 assert.equal(await own(lib([{k:'movie',t:'Dunes',i:3}],true),{title:'Dune',sub:''}),null);assert.equal(await own({now:null},{title:'Dune',sub:''}),null);
 const show={k:'series',t:'شارع',i:9},ep={i:'x',s:2,e:3},got=await own(lib([show],false,[{i:'y',s:1,e:3},ep]),{title:'شارع',sub:'الموسم 2، الحلقة 3'});assert.equal(got.ep,ep);
 assert.equal(await own(lib([show],false,[]),{title:'شارع',sub:'الموسم 2، الحلقة 3'}),null);
});
test('The host is told who plays the film from their own subscription',()=>{
 const guests=new Map([['g',{name:'ليلى'}]]),room=socialRoom(guests);room.act({op:'admit',id:'g'});const g=guests.get('g');
 room.act({op:'view',moving:true,here:true,own:true},g);assert.equal(room.view().people[0].own,true);room.act({op:'view',moving:true,here:true},g);assert.equal(room.view().people[0].own,false);
});
test('The video of the room speaks for the player of the app, and is itself again afterwards',async()=>{
 class Video extends EventTarget{volume=.8;muted=false;}const {under}=await import('../mobile/www/under.js'),did=[],heard=[],v=new Video(),classes={toggle(){},remove(){}};globalThis.document={body:{classList:classes}};globalThis.innerWidth=400;globalThis.innerHeight=800;
 const shell={play:async x=>{did.push(['play',x.room]);token=x.token;},film:(cmd,x)=>did.push([cmd,x]),stop:()=>did.push(['stop']),place(){},shareStop(){}};let token='';const u=under(v,shell);for(const e of ['loadedmetadata','playing','pause','play','seeked','error','ended'])v.addEventListener(e,()=>heard.push(e));
 try{
  await u.open({i:1},{at:30});assert.equal(v.readyState,0);assert.equal(v.paused,false);const n={token,t:30,d:5400,playing:true,want:true,wait:false,started:true,w:1920,h:1080,error:'',ended:false};
  u.hear({...n,token:'1'});assert.equal(v.readyState,0);u.hear(n);assert.equal(v.duration,5400);assert.equal(v.videoWidth,1920);assert.deepEqual(heard,['loadedmetadata','playing']);
  v.volume=.3;assert.deepEqual(did.at(-1),['loud',{v:.3}]);v.pause();assert.equal(v.paused,true);await null;assert.equal(heard.at(-1),'pause');v.currentTime=600;assert.equal(v.currentTime,600);assert.equal(v.seeking,true);u.hear({...n,t:600,playing:false,want:false});assert.equal(v.seeking,false);
  u.hear({...n,error:'format'});assert.equal(v.error.code,4);assert.equal(u.why,'format');u.close();assert.equal(did.at(-1)[0],'stop');assert.equal(v.volume,.3);assert.equal(v.paused,undefined);assert.equal(u.on,false);
 }finally{u.close();delete globalThis.document;}
});
