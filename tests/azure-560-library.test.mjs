import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {browseWorks,clearUnified} from '../desktop/unified-catalog.mjs';
import {cleanTitle,titleYear,familyKey,workIdentity,advertisedHeight} from '../public/shared/media-identity.js';
import {matchingSources} from '../public/shared/playback-sources.js';

test('catalog pages all providers and groups quality variants before pagination',async()=>{
  const p=[{id:'source_a',name:'A',kind:'xtream'},{id:'source_b',name:'B',kind:'xtream'}];
  const demo={name:'The Vault HD (2024)',year:'2024',genre:'Crime',plot:'An ambitious bank heist',id:'5'};
  const data=async(provider)=>provider===p[0]?[...Array.from({length:65},(_,i)=>({id:String(i+100),name:'Title '+i})),demo]:[{...demo,id:'8',name:'The Vault 4K (2024)'},{...demo,id:'9',year:'2010',name:'The Vault'}];
  clearUnified();
  const first=await browseWorks(p,new URLSearchParams({type:'movie',limit:'48'}),data);
  assert.equal(first.rawTotal,68);assert.equal(first.total,67);assert.equal(first.next,48);
  const second=await browseWorks(p,new URLSearchParams({type:'movie',limit:'48',offset:'48'}),data);
  assert.equal(second.groups.length,19);assert.equal(second.next,null);assert.equal(new Set([...first.groups,...second.groups].map(g=>g.key)).size,67);
  const found=await browseWorks(p,new URLSearchParams({type:'movie',q:'عاوز فيلم عن سرقة'}),data);
  assert.equal(found.total,2);assert.equal(found.groups[0].sources.length,2);assert.equal(found.groups[0].sources[0].profile,'source_b');
  const exact=await browseWorks(p,new URLSearchParams({type:'movie',exact:'The Vault 1080p'}),data);assert.equal(exact.total,2);
  assert.equal(workIdentity(demo,'movie'),workIdentity({...demo,name:'The Vault 4K'},'movie'));
  assert.equal(workIdentity({name:'Unknown'},'movie'),'');assert.equal(titleYear({name:'Movie (1988) HD'}),'1988');
  assert.match(cleanTitle('Cars Part 2 4K'),/part 2/);assert.equal(familyKey({type:'movie',name:'Film Part 2'}),'film');assert.equal(familyKey({type:'series',name:'مسلسل الموسم ٢'}),'مسلسل');
  assert.equal(matchingSources(found.groups[0].sources,found.groups[0].sources[0]).length,2);
  assert.equal(advertisedHeight('Film FHD'),1080);clearUnified();
});

test('source probe reads the first video data and HLS master resolution; large imports keep scoped links live',async()=>{
  const temp=await mkdtemp(path.join(os.tmpdir(),'azure-works-'));process.env.NOVA_DATA_DIR=temp;process.env.PORT='45749';
  const provider=http.createServer((req,res)=>{
    if(req.url.startsWith('/movie/')){res.writeHead(200,{'Content-Type':'application/vnd.apple.mpegurl'});res.end('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=500,RESOLUTION=1920x1080\nvariant.m3u8\n');return;}
    res.writeHead(200,{'Content-Type':'application/vnd.apple.mpegurl'});res.end('#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6,\nseg.ts\n');
  });
  await new Promise(ok=>provider.listen(0,'127.0.0.1',ok));
  const root='http://127.0.0.1:'+provider.address().port;
  const {startServer,describeDownloadGrant}=await import('../server.mjs');const back=await startServer();
  try{
    const cookie=(await fetch(back.url+'/')).headers.get('set-cookie').split(';')[0];
    const post=async(p,data)=>{const r=await fetch(back.url+p,{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(data)});const result=await r.json();assert.ok(r.ok,JSON.stringify(result));return result;};
    const p=await post('/api/profiles',{name:'Test',kind:'xtream',url:root,username:'demo',password:'example'});
    const timing=await post('/api/library/probe',{profile:p.id,type:'movie',id:'23',ext:'m3u8'});assert.equal(timing.ok,true);assert.ok(timing.ms>0);assert.equal(timing.height,1080);
    const batch=await post('/api/download-import',{url:root+'/list.m3u',text:Array.from({length:240},(_,i)=>root+'/clip-'+i+'.m3u8').join('\n')});
    assert.equal(batch.links.length,240);for(const row of batch.links)assert.equal(describeDownloadGrant(row.url,'hls').profileId,'imported');
    const forbidden=await fetch(batch.links[0].url+'/stream.m3u8');assert.equal(forbidden.status,422);
  }finally{await back.close();provider.closeAllConnections();await new Promise(ok=>provider.close(ok));await rm(temp,{recursive:true,force:true});}
});
