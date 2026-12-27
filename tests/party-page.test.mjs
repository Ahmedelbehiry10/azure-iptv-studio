import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readStep} from '../desktop/assistant-chat.mjs';
import {cleanPlans,cleanPast,duePlan,moved} from '../public/shared/party-page.js';
import {socialRoom} from '../public/party/social.js';
test('an evening is told once, ten minutes before it',()=>{
 const now=1e12,plans=cleanPlans([{id:'b',at:now+9e6,name:'later'},{id:'a',at:now+5e5,name:'soon',film:{id:7,type:'movie',profile:'p',name:'Dune',url:'http://x/user/pass'}},{id:'',at:now},{at:'x'},null]);
 assert.deepEqual(plans.map(p=>p.id),['a','b']);assert.equal(duePlan(plans,now).id,'a');
 assert.equal('url' in plans[0].film,false,'no playback address is kept');
 plans[0].told=true;assert.equal(duePlan(plans,now),null);assert.equal(duePlan(cleanPlans([{id:'c',at:now-1e6}]),now),null);
 assert.deepEqual(cleanPast([{at:now,minutes:0,guests:['سارة','',4],films:['Dune'],link:'secret'}]),[{at:now,minutes:1,guests:['سارة','4'],films:['Dune']}]);
});
test('the show cannot start before a film, and the guests are told between two films',()=>{
 const guests=new Map(),room=socialRoom(guests),g={name:'A'};room.act({op:'lobby'});guests.set('a',g);room.act({op:'admit',id:'a'});
 room.act({op:'film',on:false});assert.equal(room.act({op:'start'}).phase,'lobby');assert.equal(room.view(g).film,false);
 room.act({op:'film',on:true},g);assert.equal(room.view().film,false,'only the host says it');
 room.act({op:'film',on:true});assert.equal(room.act({op:'start'}).phase,'countdown');
});

test('the line of the evening is put in order, and the assistant may work on it and on the vote',()=>{
  const line=['a','b','c'];assert.deepEqual(moved(line,2,0),['c','a','b']);assert.deepEqual(moved(line,0,1),['b','a','c']);assert.equal(moved(line,0,-1),line);assert.equal(moved(line,3,0),line);assert.deepEqual(line,['a','b','c']);
  for(const action of ['vote_add','vote_remove','vote_start','next_add','next_play','next_vote'])assert.equal(readStep({say:'',do:{tool:'app',action,text:'1,3'}}).action,action);
});
