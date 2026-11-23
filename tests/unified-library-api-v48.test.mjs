import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const repo=fileURLToPath(new URL('..',import.meta.url));
const listen=server=>new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve(server.address().port)));
const close=server=>new Promise(resolve=>server.close(resolve));
test('unified search finds multiple Xtream and M3U sources without exposing playback secrets',async()=>{
 const provider=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/playlist.m3u'){
   res.writeHead(200,{'content-type':'audio/x-mpegurl'});
   res.end('#EXTM3U\n#EXTINF:-1 group-title="Drama",الإِمبراطور\nhttp://127.0.0.1:12345/movie/demo/hiddenpw/205.mp4\n');return;
  }
  if(url.pathname==='/player_api.php'){
   const act=url.searchParams.get('action');
   const reply={get_vod_streams:[{stream_id:200,name:'الامبراطور',category_id:'3',container_extension:'mp4',year:'2024'}],get_series:[],get_live_streams:[]}[act]||[];
   res.setHeader('content-type','application/json');res.end(JSON.stringify(reply));return;
  }
  res.statusCode=404;res.end();
 });
 const port=await listen(provider);
 const base=`http://127.0.0.1:${port}`;
 const dataDir=await mkdtemp(join(tmpdir(),'nova48-'));
 // Use a newly reserved loopback port for isolated service.
 const temp=http.createServer();const appPort=await listen(temp);await close(temp);
 const child=spawn(process.execPath,['server.mjs'],{cwd:repo,env:{...process.env,PORT:String(appPort),NOVA_DATA_DIR:dataDir},stdio:'pipe'});
 let logs='';child.stderr.on('data',chunk=>logs+=chunk.toString());
 try{
  let ready=false;
  for(let i=0;i<100;i++){
   try{const res=await fetch(`http://127.0.0.1:${appPort}/`);if(res.ok){ready=true;break;}}catch{}
   await new Promise(r=>setTimeout(r,60));
  }
  assert.ok(ready,logs);
  const first=await fetch(`http://127.0.0.1:${appPort}/`);
  const cookie=first.headers.get('set-cookie')?.split(';')[0];assert.ok(cookie);
  const api=(path,opts={})=>fetch(`http://127.0.0.1:${appPort}${path}`,{...opts,headers:{cookie,...opts.headers}});
  assert.equal((await fetch(`http://127.0.0.1:${appPort}/api/library/search?q=movie`)).status,403);
  const create=async(data)=>{
   const r=await api('/api/profiles',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
   assert.equal(r.status,201);return (await r.json()).id;
  };
  const x=await create({kind:'xtream',name:'Xtreme 1',url:base,username:'demo',password:'hiddenpw'});
  const m=await create({kind:'m3u',name:'My M3U',url:base+'/playlist.m3u'});
  const search=await api('/api/library/search?q='+encodeURIComponent('الامبراطور')+'&type=movie&limit=10');
  assert.equal(search.status,200);
  const obj=await search.json();
  assert.deepEqual(new Set(obj.results.map(r=>r.profile)),new Set([x,m]));
  assert.equal(obj.sources.length,2);
  const raw=JSON.stringify(obj);
  assert.doesNotMatch(raw,/hiddenpw|\/movie\/demo|playlist\.m3u|"password"|"username"/);
  assert.equal((await api('/api/library/search?q=a')).status,400);
  const only=await api('/api/library/search?q='+encodeURIComponent('الامبراطور')+'&type=movie&profiles='+encodeURIComponent(x));
  assert.deepEqual(new Set((await only.json()).results.map(r=>r.profile)),new Set([x]));
 } finally {
  // On Windows the child holds catalog-v44.sqlite in WAL mode. Its process
  // must exit before attempting to delete the database / -shm files.
  const stopped = new Promise(resolve => {
    if (child.exitCode !== null || child.signalCode !== null) return resolve();
    child.once('close', resolve);
  });
  if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
  await stopped;
  await close(provider);
  await rm(dataDir, {recursive:true,force:true});
 }
});
