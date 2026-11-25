import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,open,rm,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {driveUploads} from '../desktop/drive-upload.mjs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function terminal(upload,id){for(let i=0;i<220;i++){const s=upload.get(id);if(s.state!=='uploading')return s;await sleep(15);}throw Error('Upload timed out');}
async function setup(t,mode){
  const folder=await mkdtemp(join(tmpdir(),'azure-upload-'));t.after(()=>rm(folder,{recursive:true,force:true}));
  const file=join(folder,'فيلم.mp4'),bytes=Buffer.alloc(8*1024*1024+37,0x55);bytes[bytes.length-1]=0x88;await writeFile(file,bytes);
  const ranges=[],received=[];let exists=mode==='exists',failed=false,writable=true,closed=false;
  const library={async openForUpload(id){assert.equal(id,'unit');const handle=await open(file);return {handle:{stat:()=>handle.stat(),read:(...a)=>handle.read(...a),async close(){closed=true;await handle.close();}},name:'فيلم.mp4',mime:'video/mp4'};}};
  const fetchImpl=async(url,opts)=>{
    assert.equal(opts.headers.Authorization,'Bearer unit-access');const u=new URL(url),q=u.searchParams.get('q');
    if(q?.includes('azureOfflineFolder'))return Response.json({files:[{id:'managedFolder'}]});
    if(q?.includes('azureOfflineVersion'))return Response.json({files:exists?[{id:'reserved',size:bytes.length}]:[]});
    if(u.pathname.endsWith('/generateIds'))return Response.json({ids:['reserved']});
    if(u.pathname.startsWith('/upload/drive/')){assert.equal(JSON.parse(opts.body).name,'فيلم.mp4');assert.deepEqual(JSON.parse(opts.body).parents,['managedFolder']);return new Response('',{headers:{Location:'https://www.googleapis.com/session/test'}});}
    if(u.pathname!=='/session/test')throw Error('Unexpected call '+u.pathname);
    const range=opts.headers['Content-Range'];ranges.push(range);
    if(mode==='cancel')return new Promise((_,reject)=>{opts.signal.addEventListener('abort',()=>reject(Error('cancelled')),{once:true});});
    if(range.startsWith('bytes */'))return new Response(null,{status:308,headers:{Range:'bytes=0-8388607'}});
    received.push(Buffer.from(opts.body));
    if(!failed&&mode==='resume'){failed=true;throw Error('connection lost after accepted chunk');}
    if(range.startsWith('bytes 0-'))return new Response(null,{status:308,headers:{Range:'bytes=0-8388607'}});
    exists=true;return Response.json({id:'reserved',size:mode==='wrong-size'?8:bytes.length});
  };
  const manager=driveUploads({access:async()=>'unit-access',library,fetchImpl,canUpload:async()=>writable});
  return {manager,ranges,received,bytes,file,closed:()=>closed,disable:()=>{writable=false;}};
}
test('Drive resumes at the accepted byte, confirms stored size, deduplicates, original bytes stay intact',async t=>{
  const f=await setup(t,'resume'),start=await f.manager.start('unit');assert.equal((await f.manager.start('unit')).id,start.id);
  const final=await terminal(f.manager,start.id);assert.equal(final.state,'done',final.message);assert.equal(final.bytes,f.bytes.length);assert.ok(f.closed());
  assert.deepEqual(f.ranges,['bytes 0-8388607/8388645','bytes */8388645','bytes 8388608-8388644/8388645']);
  assert.deepEqual(Buffer.concat(f.received),f.bytes);const copy=await terminal(f.manager,(await f.manager.start('unit')).id);assert.equal(copy.existing,true);assert.equal(f.ranges.length,3);assert.deepEqual(await readFile(f.file),f.bytes);
});
test('Drive cancellation closes the local file and the optional upload permission is required',async t=>{
  const f=await setup(t,'cancel'),start=await f.manager.start('unit');for(let i=0;i<100&&!f.ranges.length;i++)await sleep(10);f.manager.cancel(start.id);
  assert.equal((await terminal(f.manager,start.id)).state,'cancelled');assert.ok(f.closed());f.disable();await assert.rejects(f.manager.start('unit'),/Google Drive/);
});
test('Drive never marks an incomplete cloud record as uploaded',async t=>{
  const f=await setup(t,'wrong-size');const result=await terminal(f.manager,(await f.manager.start('unit')).id);assert.equal(result.state,'failed');assert.match(result.message,/حجم/);assert.ok(f.closed());
});
