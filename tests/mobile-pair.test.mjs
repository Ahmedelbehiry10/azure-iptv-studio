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
