import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {watchKey,resumeTarget,mayCheckpoint} from '../public/shared/azure-watch-resume.js';
const require=createRequire(import.meta.url);
const {WatchProgressStore}=require('../desktop/watch-progress.cjs');

test('Azure: independent movie/episode/profile progress survives a fresh process and a changing HTTP port',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'azure-watch-'));
  try{
    const file=path.join(dir,'watch.json');
    const first=new WatchProgressStore(file);
    const movie=watchKey('profile-a','movie','111');
    const episode=watchKey('profile-a','series','321');
    const other=watchKey('profile-b','series','321');
    first.save({progress:{[movie]:532,[episode]:813,[other]:27},progressMeta:{
      [movie]:{position:532,duration:5400,updated:100},
      [episode]:{position:813,duration:2400,updated:200},
      [other]:{position:27,duration:2400,updated:300}
    },recent:[{key:'profile-a:movie:111',profile:'profile-a',type:'movie',ts:220,item:{id:'111',name:'The Film',year:'2025',url:'https://invalid.example/account?password=123'}}],seriesProgress:{'profile-a:777':{episodeId:'321',season:'2',episode:'5',title:'Episode Five',ext:'mp4',position:813,duration:2400,updated:200}}});
    // Another app launch at a different localhost port reads the same file.
    const second=new WatchProgressStore(file).load();
    assert.equal(second.progress[movie],532);
    assert.equal(second.progress[episode],813);
    assert.equal(second.progress[other],27);
    assert.equal(second.seriesProgress['profile-a:777'].episodeId,'321');
    assert.equal(second.recent[0].item.name,'The Film');
    assert.equal('url' in second.recent[0].item,false);
    assert.equal(resumeTarget(second.progress[episode],0,2400),813);
    assert.equal(mayCheckpoint({position:1,duration:2400,target:813,resumeApplied:false}),false);
    assert.equal(mayCheckpoint({position:813,duration:2400,target:813,resumeApplied:true}),true);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('Azure: watch history discards credentials and remote media URLs',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'azure-watch-safe-'));
  try{
    const store=new WatchProgressStore(path.join(dir,'watch.json'));
    const saved=store.save({progress:{'profile:movie:88':120},progressMeta:{'profile:movie:88':{position:120,duration:500,updated:100,url:'https://secret.example?password=123'}},seriesProgress:{},token:'SECRET_TOKEN',url:'https://example.org/sensitive'});
    assert.equal(saved.progress['profile:movie:88'],120);
    const bytes=fs.readFileSync(store.filePath,'utf8');
    assert.doesNotMatch(bytes,/SECRET_TOKEN|secret\.example|password|sensitive/);
    assert.equal(new WatchProgressStore(store.filePath).load().progressMeta['profile:movie:88'].position,120);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('Azure: restoring at startup never converts 0 seconds to the saved position',()=>{
 assert.equal(resumeTarget(900,0,4000),900);
 assert.equal(resumeTarget(900,1000,4000),1000);
 assert.equal(resumeTarget(3999,0,4000),0);
 assert.equal(mayCheckpoint({position:0,duration:4000,target:900,resumeApplied:false}),false);
 assert.equal(mayCheckpoint({position:900,duration:4000,target:900,resumeApplied:true}),true);
});

test('Azure: desktop bridge saves and loads watch progress independently of the HTTP port',()=>{
  const main=fs.readFileSync(new URL('../desktop/main.cjs',import.meta.url),'utf8');
  const preload=fs.readFileSync(new URL('../desktop/preload.cjs',import.meta.url),'utf8');
  const ui=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
  assert.match(main,/azure-watch-progress-v1\.json/);
  assert.match(main,/azure:watchProgressRead/);
  assert.match(main,/azure:watchProgressSave/);
  assert.match(main,/watchProgress\.save\(value\)/);
  assert.match(preload,/readWatchProgress/);
  assert.match(preload,/saveWatchProgress/);
  assert.match(ui,/await hydratePlaybackProgress\(\); await refreshProfiles\(\)/);
  assert.match(ui,/persistPlaybackProgress\(\);/);
});

test('Azure: local server persists watch history between browser origins',async()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'azure-watch-browser-'));
  const backendPort=46070; // startServer negotiates the next free port if needed
  const oldDataDir=process.env.NOVA_DATA_DIR;
  const oldPort=process.env.PORT;
  let running;
  try{
    // Run the server in this Node process instead of spawning process.execPath.
    // Some Windows Node launchers/shims report an executable path that cannot be
    // spawned again even though the current test process is valid.  The server
    // already exposes startServer(), so an in-process integration test is both
    // more portable and avoids touching a user's real Azure profile.
    process.env.NOVA_DATA_DIR=root;
    process.env.PORT=String(backendPort);
    const unique=new URL('../server.mjs',import.meta.url);
    unique.searchParams.set('watchResumeTest',String(Date.now()));
    const {startServer}=await import(unique.href);
    running=await startServer();
    const base=running.url;
    const rootResponse=await fetch(base+'/');
    const cookie=rootResponse.headers.get('set-cookie')?.split(';')[0]||'';
    assert.ok(cookie);
    const body={progress:{'a:movie:123':600},progressMeta:{'a:movie:123':{position:600,duration:1800,updated:123}},seriesProgress:{}};
    const written=await fetch(base+'/api/watch-progress',{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});
    assert.equal(written.status,200);
    const read=await fetch(base+'/api/watch-progress',{headers:{cookie}});
    assert.equal((await read.json()).progress['a:movie:123'],600);
    assert.equal(new WatchProgressStore(path.join(root,'watch-progress-v1.json')).load().progress['a:movie:123'],600);
    const rejected=await fetch(base+'/api/watch-progress',{method:'POST',headers:{cookie,'Content-Type':'text/plain'},body:'{}'});
    assert.equal(rejected.status,415);
  } finally {
    await running?.close().catch(()=>{});
    if(oldDataDir===undefined) delete process.env.NOVA_DATA_DIR; else process.env.NOVA_DATA_DIR=oldDataDir;
    if(oldPort===undefined) delete process.env.PORT; else process.env.PORT=oldPort;
    fs.rmSync(root,{force:true,recursive:true});
  }
});
