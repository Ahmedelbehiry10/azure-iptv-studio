import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createParty} from '../desktop/party.mjs';
test('private invitations, isolation, any number of guests, removal and shutdown',async t=>{
 const r=await createParty('127.0.0.1');
 const host=(action,id,sdp)=>r.handle({token:r.owner,action,id,sdp});
 t.after(()=>{if(!r.closed)host('stop')});
 const {origin,hash}=new URL(r.url);
 const send=(token,action='join',from=origin)=>fetch(origin+'/signal',{method:'POST',headers:{origin:from,'content-type':'application/json'},body:JSON.stringify({token,action,name:'إضافة'})});
 assert.equal((await fetch(origin+'/api/profiles')).status,403);
 assert.equal((await send(r.owner)).status,403);
 assert.equal((await send(hash.slice(1),'join','https://invalid.example')).status,403);
 const join=()=>send(hash.slice(1));
 const {id}=await (await join()).json();
 assert.throws(()=>r.handle({token:id,action:'stop'}));
 assert.deepEqual(await (await send(id,'poll')).json(),{});
 host('offer',id,'test');
 assert.equal((await (await send(id,'poll')).json()).offer,'test');
 // Guests are admitted one by one (as the host would); there is no limit on them.
 host('offer',id,'test');
 for(let i=0;i<60;i++){const res=await join();assert.equal(res.status,200);host('offer',(await res.json()).id,'test')}
 assert.equal(host('poll').members.length,61);
 host('remove',id);
 assert.equal((await send(id,'poll')).status,403);
 host('stop');assert.equal(r.closed,true);
 await assert.rejects(join());
});

test('one device cannot hold the seats with unadmitted requests',async t=>{
 const r=await createParty('127.0.0.1');
 t.after(()=>{if(!r.closed)r.handle({token:r.owner,action:'stop'})});
 const {origin,hash}=new URL(r.url);
 const join=()=>fetch(origin+'/signal',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({token:hash.slice(1),action:'join',name:'x'})});
 assert.equal((await join()).status,200);
 assert.equal((await join()).status,200);
 assert.equal((await join()).status,429);
});
