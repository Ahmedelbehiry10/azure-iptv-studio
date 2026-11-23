import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const data=await mkdtemp(path.join(os.tmpdir(),'nova-grants-'));
process.env.NOVA_DATA_DIR=data;
process.env.PORT='45983';
const provider=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://provider.test');
  if(u.pathname==='/movie/user/pass/200.mp4'){res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':'10'});res.end('video12345');return;}
  if(u.pathname==='/movie/user/pass/200.m3u8'){res.writeHead(200,{'Content-Type':'application/vnd.apple.mpegurl'});res.end('#EXTM3U\n#EXTINF:5,\nseg.ts\n');return;}
  res.writeHead(404);res.end();
});
test('desktop persists stream identifiers and reissues scoped local download grants',async()=>{
  await new Promise(resolve=>provider.listen(0,'127.0.0.1',resolve));
  const {startServer,describeDownloadGrant,renewDownloadSource}=await import('../server.mjs');
  const backend=await startServer();
  try {
    const root=await fetch(backend.url+'/');
    const cookie=root.headers.get('set-cookie').split(';')[0];
    const req=async(url,body)=>fetch(backend.url+url,{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});
    const added=await req('/api/profiles',{name:'Demo',kind:'xtream',url:`http://127.0.0.1:${provider.address().port}`,username:'user',password:'pass'});
    assert.equal(added.status,201);
    const profile=(await added.json()).id;
    const d=await req('/api/download-link',{profile,type:'movie',id:'200',ext:'mp4',name:'Film'});
    const first=(await d.json()).url;
    const source=describeDownloadGrant(first,'direct');
    assert.deepEqual(source,{profileId:profile,type:'movie',id:'200',ext:'mp4',format:'direct'});
    assert.doesNotMatch(JSON.stringify(source),/pass|user/);
    const second=await renewDownloadSource(source);
    assert.notEqual(second,first);
    const binary=await fetch(second);
    assert.equal(binary.status,200);
    assert.equal(await binary.text(),'video12345');
    const h=await req('/api/download-link',{profile,type:'movie',id:'200',ext:'m3u8',name:'HLS'});
    const hls=await h.json();
    assert.equal(hls.format,'hls');
    const hs=describeDownloadGrant(hls.url,'hls');
    const hlsResponse=await fetch(await renewDownloadSource(hs));
    assert.equal(hlsResponse.status,200);
    await hlsResponse.arrayBuffer(); // drain the connection before closing the backend
    assert.throws(()=>describeDownloadGrant('https://evil.test/api/download/'+ '0'.repeat(48),'direct'));
    await assert.rejects(renewDownloadSource({...source,id:'injected'}));
  }finally{await backend.close();await backend.close();await new Promise(resolve=>provider.close(resolve));await rm(data,{recursive:true,force:true});}
});
