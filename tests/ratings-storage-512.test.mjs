import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('TMDb and OMDb keys survive serial and simultaneous saves, restart and explicit removal',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'azure-keys-'));process.env.NOVA_DATA_DIR=dir;process.env.NOVA_NO_BROWSER='1';process.env.PORT='4955';
 let back,cookie;
 t.after(async()=>{await back?.close();await rm(dir,{recursive:true,force:true,maxRetries:3});});
 async function boot(path){back=await (await import(path)).startServer();cookie=(await fetch(back.url+'/')).headers.get('set-cookie').split(';')[0];}
 const call=async value=>{const res=await fetch(back.url+'/api/ratings/config',{method:value?'POST':'GET',headers:{cookie,'Content-Type':'application/json'},...(value?{body:JSON.stringify(value)}:{})});assert.equal(res.status,200);return res.json();};
 await boot('../server.mjs?boot=1');await call({tmdbKey:'fixture-tmdb',omdbKey:''});await call({tmdbKey:'',omdbKey:'fixture-omdb'});assert.deepEqual(await call(),{tmdbConfigured:true,omdbConfigured:true});
 await Promise.all([call({tmdbKey:'updated-fixture'}),call({omdbKey:'new-fixture'})]);assert.doesNotMatch(await readFile(join(dir,'ratings.enc.json'),'utf8'),/fixture/);
 await back.close();await boot('../server.mjs?boot=2');assert.deepEqual(await call(),{tmdbConfigured:true,omdbConfigured:true});
 await call({remove:'omdbKey'});assert.deepEqual(await call(),{tmdbConfigured:true,omdbConfigured:false});
});

