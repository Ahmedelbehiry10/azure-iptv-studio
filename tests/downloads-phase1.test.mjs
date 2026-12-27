import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {PassThrough} from 'node:stream';
import {mkdtemp,rm,writeFile,readFile,mkdir,readdir} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import managerModule from '../desktop/download-manager.cjs';
import updateModule from '../desktop/ytdlp-update.cjs';
const {DownloadManager}=managerModule,{YtdlpUpdater}=updateModule;
const source=(id,profileId='p1')=>({profileId,type:'movie',id,ext:'mp4',format:'hls'});
const until=async(fn,label)=>{for(let i=0;i<300;i++){if(fn())return;await new Promise(r=>setTimeout(r,10));}throw Error('timeout: '+label);};
// A stand-in for yt-dlp: records how many connections it was asked for and lets the test script each run.
function fakeTool(script){
  const runs=[];
  const spawnImpl=(file,args,options)=>{
    if(/taskkill/i.test(file)){const killer=new EventEmitter();return killer;}
    const cp=new EventEmitter();cp.stdout=new PassThrough();cp.stderr=new PassThrough();cp.exitCode=null;
    cp.finish=code=>{cp.exitCode=code;setImmediate(()=>cp.emit('close',code));};cp.kill=()=>cp.finish(1);
    const count=Number(args[args.indexOf('--concurrent-fragments')+1]);runs.push(count);
    script({cp,count,run:runs.length,done:async()=>{await writeFile(path.join(options.cwd,'media.mp4'),'video');cp.finish(0);}});
    return cp;
  };
  return {runs,spawnImpl};
}
async function setup(tool,options={}){
  const dir=await mkdtemp(path.join(os.tmpdir(),'azure-dl1-'));
  const m=new DownloadManager({spawnImpl:tool.spawnImpl,resolveYtdlp:()=>'yt-dlp',resolveFfmpeg:()=>'C:/x/ffmpeg.exe',renewUrl:async()=>'http://127.0.0.1/x',retryDelayMs:10,...options});m.lowerDelayMs=1;
  const add=(id,profile)=>m.add({url:'http://127.0.0.1/x',filePath:path.join(dir,id+'.mp4'),name:id,format:'hls',source:source(id,profile)});
  return {m,add,end:async()=>{await m.shutdown();await rm(dir,{recursive:true,force:true});}};
}
test('a refusing provider gets fewer connections each time until the download completes',async()=>{
  const tool=fakeTool(({cp,count,done})=>count>3?(cp.stderr.write('ERROR: HTTP Error 403: Forbidden\n'),setTimeout(()=>cp.finish(1),5)):done());
  const x=await setup(tool);
  try{const t=x.add('1');await until(()=>x.m.tasks.get(t.id).status==='completed','completed');assert.deepEqual(tool.runs,[12,6,3]);
    const again=x.add('2');await until(()=>x.m.tasks.get(again.id).status==='completed','second');assert.equal(tool.runs.at(-1),3,'the next file starts at what worked');
    x.m.learnedForMs=0;const later=x.add('3');await until(()=>x.m.tasks.get(later.id).status==='completed','third');assert.deepEqual(tool.runs.slice(-3),[12,6,3],'an old refusal is forgotten');
  }finally{await x.end();}
});
test('the subscription connection limit bounds parallel files, not the pieces of one file',async()=>{
  // The two start in either order, so each run is told apart by its connection count.
  const hold=[];const tool=fakeTool(({count,done})=>hold.push({count,done}));
  const x=await setup(tool,{connectionLimit:id=>id==='p1'?1:0});
  try{const a=x.add('1');x.add('2');const other=x.add('3','p2');
    await until(()=>hold.length===2,'two started');
    assert.deepEqual(x.m.list().map(t=>t.status),['downloading','queued','downloading']);assert.deepEqual([...tool.runs].sort((a,b)=>a-b),[8,12]);assert.equal(x.m.tasks.get(other.id).status,'downloading');
    hold.find(h=>h.count===8).done();await until(()=>x.m.tasks.get(a.id).status==='completed','first');await until(()=>hold.length===3,'second starts');hold.find(h=>h.count!==8).done();hold[2].done();await until(()=>!x.m.busy(),'idle');
  }finally{await x.end();}
});
test('a missing piece is retried, and a lasting one reports the real reason',async()=>{
  const tool=fakeTool(({cp,run,done})=>run===2?done():(cp.stdout.write('[download] Got error: HTTP Error 458: . Retrying fragment 223 (10/10)...\n'),setTimeout(()=>{cp.stderr.write('ERROR: fragment 223 not found, unable to continue\n');setTimeout(()=>cp.finish(1),5);},10)));
  const x=await setup(tool,{connectionLimit:()=>1});x.m.fragmentsFor=()=>1;
  try{const t=x.add('1');await until(()=>x.m.tasks.get(t.id).status==='completed','completed');assert.equal(tool.runs.length,2);
    x.m.maxRetries=0;const bad=x.add('2');await until(()=>x.m.tasks.get(bad.id).status==='error','error');assert.match(x.m.tasks.get(bad.id).error,/fragment 223 not found.*HTTP Error 458/);
  }finally{await x.end();}
});
test('the chosen quality goes with the file it was chosen for',async()=>{
  const asked=[],tool=fakeTool(({done})=>done()),spawn=tool.spawnImpl;tool.spawnImpl=(file,args,options)=>{const k=args.indexOf('--format-sort');asked.push(k<0?'':args[k+1]);return spawn(file,args,options);};
  const x=await setup(tool);
  try{const free=x.add('1');await until(()=>x.m.tasks.get(free.id).status==='completed','first');x.m.setOptions({tall:720});const t=x.add('2');x.m.setOptions({tall:0});await until(()=>x.m.tasks.get(t.id).status==='completed','second');
    assert.deepEqual(asked,['','res:720']);assert.throws(()=>x.m.setOptions({tall:333}));}finally{await x.end();}
});
test('an HLS download retries after a dropped connection',async()=>{
  const tool=fakeTool(({cp,run,done})=>run===1?(cp.stderr.write('ERROR: Read timed out. Giving up after 10 retries\n'),setTimeout(()=>cp.finish(1),5)):done());
  const x=await setup(tool);
  try{const t=x.add('1');await until(()=>x.m.tasks.get(t.id).status==='retrying','retrying');assert.equal(x.m.busy(),true);await until(()=>x.m.tasks.get(t.id).status==='completed','completed');}finally{await x.end();}
});
test('yt-dlp: a verified newer copy is used, and a broken one never is',async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'azure-ytdlp-')),bundled=path.join(dir,'bundled.exe'),store=path.join(dir,'store');
  await writeFile(bundled,'2026.10.26');await mkdir(store);let offer='2026.12.01',broken=false;
  const run=async(file,args)=>{const text=await readFile(file,'utf8');if(args.includes('--update-to')){if(broken)throw Error('hash mismatch');await writeFile(file,offer);return '';}return text;};
  try{
    const make=()=>new YtdlpUpdater({dir:store,bundled:async()=>bundled,run});
    let u=make();assert.equal(await u.file(),bundled);
    assert.equal((await u.check()).version,'2026.12.01');assert.match(await u.file(),/yt-dlp-2026\.12\.01\.exe$/);
    u=make();assert.match(await u.file(),/2026\.12\.01/,'survives a restart');
    broken=true;const failed=await u.check();assert.equal(failed.status,'error');assert.match(await u.file(),/2026\.12\.01/);
    broken=false;offer='garbage';assert.equal((await u.check()).status,'error');assert.match(await u.file(),/2026\.12\.01/);
    assert.ok(!(await readdir(store)).includes('staging'));
    // A newer package wins over an older downloaded copy.
    await writeFile(bundled,'2027.01.02');u=make();assert.equal(await u.file(),bundled);
  }finally{await rm(dir,{recursive:true,force:true});}
});
