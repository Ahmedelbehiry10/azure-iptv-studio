import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp,readFile,rm,stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { DownloadManager } = require('../desktop/download-manager.cjs');
const DATA=Buffer.alloc(256*1024,0x41);
async function waitFor(manager, id, status, timeout=4000) {
  const at=Date.now();
  while (Date.now()-at<timeout) {
    const item=manager.list().find(t=>t.id===id);
    if(item?.status===status)return item;
    if(item?.status==='error' && status!=='error')throw new Error(item.error);
    await new Promise(r=>setTimeout(r,20));
  }
  throw new Error('timeout waiting for '+status);
}
test('desktop download writes playable bytes atomically and supports concurrent queue',async()=>{
  const httpServer=http.createServer((req,res)=>{
    const match=(req.headers.range||'').match(/bytes=(\d+)-/);
    const start=match?Number(match[1]):0;
    res.writeHead(match?206:200,{ 'Content-Type':'video/mp4','Content-Length':DATA.length-start,'Accept-Ranges':'bytes',...(match?{'Content-Range':`bytes ${start}-${DATA.length-1}/${DATA.length}`}:{}) });
    res.end(DATA.subarray(start));
  });
  await new Promise(done=>httpServer.listen(0,'127.0.0.1',done));
  const folder=await mkdtemp(path.join(os.tmpdir(),'nova-download-test-'));
  try {
    const mgr=new DownloadManager({maxConcurrent:2});
    const url=`http://127.0.0.1:${httpServer.address().port}/video.mp4`;
    const first=mgr.add({url,filePath:path.join(folder,'a.mp4'),name:'a.mp4'});
    const second=mgr.add({url,filePath:path.join(folder,'b.mp4'),name:'b.mp4'});
    await waitFor(mgr,first.id,'completed'); await waitFor(mgr,second.id,'completed');
    assert.deepEqual(await readFile(path.join(folder,'a.mp4')),DATA);
    assert.deepEqual(await readFile(path.join(folder,'b.mp4')),DATA);
    await assert.rejects(stat(path.join(folder,'a.mp4.nova-part')));
  } finally {await new Promise(done=>httpServer.close(done));await rm(folder,{recursive:true,force:true});}
});
test('download manager rejects server range mismatch without corrupting final file',async()=>{
  const httpServer=http.createServer((_req,res)=>{res.writeHead(206,{'Content-Range':'bytes 25-29/30'});res.end('bytes');});
  await new Promise(done=>httpServer.listen(0,'127.0.0.1',done));
  const folder=await mkdtemp(path.join(os.tmpdir(),'nova-download-range-'));
  try {
    const mgr=new DownloadManager(); const filePath=path.join(folder,'broken.mp4');
    const task=mgr.add({url:`http://127.0.0.1:${httpServer.address().port}/movie`,filePath,name:'broken.mp4'});
    const result=await waitFor(mgr,task.id,'error');
    assert.match(result.error,/نطاقًا غير متوقع/);
    await assert.rejects(stat(filePath));
  } finally {await new Promise(done=>httpServer.close(done));await rm(folder,{recursive:true,force:true});}
});
