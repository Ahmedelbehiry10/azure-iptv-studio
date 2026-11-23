import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const { DownloadManager }=require('../desktop/download-manager.cjs');
const DATA=Buffer.alloc(2*1024*1024,0x55);
const source={profileId:'7c9308a9-1200-4409-a1be-e23bcfc71188',type:'movie',id:'500',ext:'mp4',format:'direct'};
async function poll(get,check,timeout=6000) {
  const start=Date.now();
  while(Date.now()-start<timeout){const val=get();if(check(val))return val;await new Promise(resolve=>setTimeout(resolve,25));}
  throw new Error('timed out');
}
test('download queue survives restart without persisting bearer URL and resumes with a renewed grant',async()=>{
  const srv=http.createServer((req,res)=>{
    const match=String(req.headers.range||'').match(/bytes=(\d+)-/);
    const start=match?Number(match[1]):0;
    res.writeHead(match?206:200,{'Content-Type':'video/mp4','Content-Length':DATA.length-start,
      'Accept-Ranges':'bytes',...(match?{'Content-Range':`bytes ${start}-${DATA.length-1}/${DATA.length}`}:{})});
    let cursor=start;
    const tick=()=>{if(res.destroyed)return;if(cursor>=DATA.length){res.end();return;}
      const next=Math.min(cursor+65536,DATA.length);res.write(DATA.subarray(cursor,next));cursor=next;setTimeout(tick,14);
    };tick();
  });
  await new Promise(resolve=>srv.listen(0,'127.0.0.1',resolve));
  const folder=await mkdtemp(path.join(os.tmpdir(),'nova-4-queue-'));
  try {
    const storeFile=path.join(folder,'download-queue.json');
    const target=path.join(folder,'movie.mp4');
    const url=`http://127.0.0.1:${srv.address().port}/token-secret-should-not-persist`;
    const mgr=new DownloadManager({storeFile,renewUrl:async ref=>{assert.deepEqual(ref,source);return url;}});
    const task=mgr.add({url,source,filePath:target,name:'My Movie.mp4',format:'direct'});
    await poll(()=>mgr.list().find(t=>t.id===task.id),x=>x?.received>=65536);
    mgr.action(task.id,'pause');
    await poll(()=>mgr.list().find(t=>t.id===task.id),x=>x?.status==='paused');
    await mgr.flush();
    const json=await readFile(storeFile,'utf8');
    assert.doesNotMatch(json,/token-secret-should-not-persist/);
    assert.doesNotMatch(json,/127\.0\.0\.1/);
    assert.equal(JSON.parse(json).tasks[0].source.id,'500');
    const mgr2=new DownloadManager({storeFile,renewUrl:async ref=>{assert.deepEqual(ref,source);return url;}});
    await mgr2.initialize();
    assert.equal(mgr2.list()[0].status,'paused');
    mgr2.action(task.id,'resume');
    const complete=await poll(()=>mgr2.list().find(t=>t.id===task.id),x=>x?.status==='completed',10000);
    assert.equal(complete.received,DATA.length);
    assert.deepEqual(await readFile(target),DATA);
    assert.equal(mgr2.clearFinished().length,0);
    await mgr2.flush();
    assert.equal(JSON.parse(await readFile(storeFile,'utf8')).tasks.length,0);
  }finally { await new Promise(resolve=>srv.close(resolve));await rm(folder,{recursive:true,force:true}); }
});
test('restored running tasks become paused, invalid metadata is ignored, concurrency is bounded',async()=>{
  const folder=await mkdtemp(path.join(os.tmpdir(),'nova-4-restore-'));
  try{
    const storeFile=path.join(folder,'tasks.json');
    const { writeFile }=await import('node:fs/promises');
    await writeFile(storeFile,JSON.stringify({version:1,concurrency:99,tasks:[
      {id:'8cdfe62c-5b5d-4706-b0b0-c93b6da544b3',source,name:'One',filePath:path.join(folder,'One.mp4'),format:'direct',status:'downloading',received:200,total:1000},
      {id:'8cdfe62c-5b5d-4706-b0b0-c93b6da544b4',source:{...source,profileId:'',ext:'../../'},name:'Invalid',filePath:'C:\\fake',format:'direct',status:'queued'}
    ]}));
    const mgr=new DownloadManager({storeFile});await mgr.initialize();
    assert.equal(mgr.maxConcurrent,2);
    assert.equal(mgr.list().length,1);
    assert.equal(mgr.list()[0].status,'paused');
    assert.throws(()=>mgr.setConcurrency(9));
    assert.equal(mgr.setConcurrency(3),3);
    assert.equal(mgr.action(mgr.list()[0].id,'remove').removed,true);
    await mgr.flush();
    assert.equal(JSON.parse(await readFile(storeFile,'utf8')).concurrency,3);
  }finally {await rm(folder,{recursive:true,force:true});}
});
