import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {lastFour,dailyUsage,testKey} from '../desktop/rating-keys.mjs';
const reply=(status,body)=>async()=>new Response(JSON.stringify(body),{status});
test('only the end of a long key is ever shown',()=>{
  assert.equal(lastFour('abcdefgh12345678'),'5678');assert.equal(lastFour('k3y12345'),'','half of a short key would give it away');assert.equal(lastFour(''),'');
});
test('a key test tells a wrong key, a finished quota and a lost connection apart',async()=>{
  assert.deepEqual(await testKey('tmdb','x'.repeat(40),reply(200,{success:true})),{ok:true});
  assert.deepEqual(await testKey('tmdb','x',reply(401,{success:false})),{ok:false,reason:'invalid'});
  assert.deepEqual(await testKey('omdb','x',reply(200,{Response:'True'})),{ok:true});
  assert.deepEqual(await testKey('omdb','x',reply(401,{Response:'False',Error:'Request limit reached!'})),{ok:false,reason:'limit'});
  assert.deepEqual(await testKey('omdb','x',reply(401,{Response:'False',Error:'Invalid API key!'})),{ok:false,reason:'invalid'});
  assert.deepEqual(await testKey('omdb','x',async()=>{throw Error('offline')}),{ok:false,reason:'offline'});
  assert.deepEqual(await testKey('omdb','x',reply(503,null)),{ok:false,reason:'service'});assert.deepEqual(await testKey('omdb',''),{ok:false,reason:'missing'});
});
test('daily use counts OMDb only, survives a restart and starts again the next day',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'azure-usage-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  let now=new Date(2026,0,5,12).getTime();const make=()=>dailyUsage({file:join(dir,'u.json'),clock:()=>now});
  let u=make();await u.read();u.note('https://www.omdbapi.com/?i=1');u.note('https://api.themoviedb.org/3/x');u.note('https://omdbapi.com.evil.test/');u.note('https://www.omdbapi.com/?i=2');
  assert.deepEqual(await u.read(),{omdb:2});await u.save();u=make();assert.deepEqual(await u.read(),{omdb:2});
  now+=86400000;assert.deepEqual(await u.read(),{omdb:0});
});
