import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {DownloadManager}=require('../desktop/download-manager.cjs');
const source={profileId:'7c9308a9-1200-4409-a1be-e23bcfc71188',type:'movie',id:'500',ext:'mp4',format:'direct'};
async function until(fn,timeout=7000){const start=Date.now();while(Date.now()-start<timeout){const v=fn();if(v)return v;await new Promise(r=>setTimeout(r,15));}throw new Error('timeout')}
async function withServer(handler, fn){const s=http.createServer(handler);await new Promise(r=>s.listen(0,'127.0.0.1',r));try{return await fn(`http://127.0.0.1:${s.address().port}/media`);}finally{await new Promise(r=>s.close(r));}}
test('v4.6: bounded automatic retry on temporary HTTP 503 persists successful file and saved settings',async()=>{
  let attempts=0;const bytes=Buffer.from('NOVA recoverable download');
  await withServer((req,res)=>{attempts++;if(attempts===1){res.writeHead(503);res.end('retry');return;}res.writeHead(200,{'Content-Length':bytes.length,'Content-Type':'video/mp4'});res.end(bytes);},async url=>{
    const dir=await mkdtemp(path.join(os.tmpdir(),'nova46-retry-'));
    try{
      const storeFile=path.join(dir,'queue.json');const target=path.join(dir,'film.mp4');
      const mgr=new DownloadManager({storeFile,renewUrl:async()=>url,retryDelayMs:25});
      assert.deepEqual(mgr.setOptions({concurrent:1,speedKBps:512,maxRetries:2,tall:720}),{concurrent:1,speedKBps:512,maxRetries:2,tall:720});
      const task=mgr.add({url,source,filePath:target,name:'film.mp4'});
      await until(()=>mgr.list().find(t=>t.id===task.id)?.status==='completed');
      assert.equal(attempts,2);
      assert.deepEqual(await readFile(target),bytes);
      await mgr.flush();
      const saved=JSON.parse(await readFile(storeFile,'utf8'));
      assert.equal(saved.speedKBps,512);assert.equal(saved.maxRetries,2);
      assert.doesNotMatch(JSON.stringify(saved),/127\.0\.0\.1/);
      const mgr2=new DownloadManager({storeFile});await mgr2.initialize();
      assert.deepEqual(mgr2.options(),{concurrent:1,speedKBps:512,maxRetries:2,tall:720});
    }finally{await rm(dir,{recursive:true,force:true});}
  });
});
test('v4.6: permanent HTTP 403 is not automatically retried',async()=>{
  let attempts=0;
  await withServer((req,res)=>{attempts++;res.writeHead(403);res.end('forbidden');},async url=>{
    const dir=await mkdtemp(path.join(os.tmpdir(),'nova46-permanent-'));
    try{
      const mgr=new DownloadManager({retryDelayMs:10});
      mgr.setOptions({maxRetries:3});
      const task=mgr.add({url,filePath:path.join(dir,'film.mp4'),name:'film.mp4'});
      await until(()=>mgr.list().find(x=>x.id===task.id)?.status==='error');
      assert.equal(attempts,1);
    }finally{await rm(dir,{recursive:true,force:true});}
  });
});
test('v4.6: direct download speed cap is applied per file',async()=>{
  const bytes=Buffer.alloc(192*1024,65);
  await withServer((req,res)=>{res.writeHead(200,{'Content-Length':bytes.length});res.end(bytes);},async url=>{
    const dir=await mkdtemp(path.join(os.tmpdir(),'nova46-rate-'));
    try{
      const mgr=new DownloadManager();mgr.setOptions({speedKBps:256,maxRetries:0});
      const start=Date.now();const task=mgr.add({url,filePath:path.join(dir,'rate.mp4'),name:'rate.mp4'});
      await until(()=>mgr.list().find(x=>x.id===task.id)?.status==='completed',8000);
      const elapsed=Date.now()-start;
      assert.ok(elapsed>=540,`speed cap should throttle 192KB at 256KB/s; actual ${elapsed}ms`);
    }finally{await rm(dir,{recursive:true,force:true});}
  });
});
