import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {mkdtemp,readFile,rm,stat} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {parseDownloadPlaylist} from '../desktop/playlist-import.mjs';
import managerModule from '../desktop/download-manager.cjs';
import toolModule from '../desktop/studio-download.cjs';

test('imports Arabic playlist names, quoted commas, per-title Referer and relative addresses',()=>{
 const rows=parseDownloadPlaylist('#EXTM3U\n#EXTINF:-1 group-title="A, B",الفيلم، ج ٢\n#EXTVLCOPT:http-referrer=https://view.example/\nvideo/part2.m3u8\n','https://content.example/playlist/list.m3u');
 assert.equal(rows[0].url,'https://content.example/playlist/video/part2.m3u8');
 assert.equal(rows[0].title,'الفيلم، ج ٢');
 assert.equal(rows[0].referer,'https://view.example/');
 assert.equal(parseDownloadPlaylist('#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6,\n1.ts','https://tv.example/show.m3u8')[0].live,true);
});

test('real mixed HLS/direct download, interrupted fragments, restored disk queue, independent ffprobe', {timeout:90000}, async(t)=>{
 const ytdlp=process.env.AZURE_TEST_YTDLP||await toolModule.locateTool('yt-dlp');
 const ffmpeg=await toolModule.locateTool('ffmpeg'),ffprobe=await toolModule.locateTool('ffprobe');
 if(!ytdlp||!ffmpeg||!ffprobe){t.skip('The external media executables are required.');return;}
 const dir=await mkdtemp(path.join(os.tmpdir(),'azure-56-media-'));
 process.env.NOVA_DATA_DIR=dir;process.env.PORT='45789';process.env.NOVA_NO_OPEN='1';
 const {startServer,describeDownloadGrant,renewDownloadSource}=await import('../server.mjs');
 const requests=new Map();let backend,m,base,cookie,upstream,slow=true;
 const ref='https://watch.example/fixture';
 const payload=Buffer.from('direct-file-fixture');
 const deadline=async(fn,label,limit=30000)=>{const until=Date.now()+limit;while(Date.now()<until){if(await fn())return;await wait(40);}throw Error(label+': '+JSON.stringify(m?.list()));};
 try{
   execFileSync(ffmpeg,['-v','error','-f','lavfi','-i','color=c=blue:s=96x64:r=10','-f','lavfi','-i','sine=frequency=400:sample_rate=44100','-t','12','-c:v','libx264','-threads','1','-g','10','-sc_threshold','0','-c:a','aac','-f','hls','-hls_time','1','-hls_list_size','0','-hls_segment_filename',path.join(dir,'seg%02d.ts'),path.join(dir,'variant.m3u8')]);
   upstream=http.createServer(async(req,res)=>{
     const name=new URL(req.url,'http://local.test').pathname.slice(1);
     if(req.headers.referer!==ref){res.writeHead(403);return res.end('Missing referrer');}
     requests.set(name,(requests.get(name)||0)+1);
     const send=(type,data)=>{if(!res.destroyed){res.writeHead(200,{'Content-Type':type,'Content-Length':Buffer.byteLength(data)});res.end(data);}};
     if(name==='list.m3u')return send('audio/x-mpegurl','#EXTM3U\n#EXTINF:-1,اختبار HLS\nmaster.m3u8\n#EXTINF:-1,مباشر الملف\nsample.mp4\n#EXTINF:-1,قناة\n/live/one.m3u8\n#EXTINF:-1,مكرر\nsample.mp4');
     if(name==='master.m3u8')return send('application/vnd.apple.mpegurl','#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=120000,RESOLUTION=96x64\nvariant.m3u8\n');
     if(name==='sample.mp4')return send('video/mp4',payload);
     if(name==='variant.m3u8')return send('application/vnd.apple.mpegurl',await readFile(path.join(dir,name)));
     if(/^seg\d{2}\.ts$/.test(name)){if(slow&&Number(name.slice(3,5))>=4)await wait(1000);return send('video/mp2t',await readFile(path.join(dir,name)).catch(()=>Buffer.alloc(0)));}
     res.writeHead(404);res.end();
   });
   await new Promise(ok=>upstream.listen(0,'127.0.0.1',ok));base='http://127.0.0.1:'+upstream.address().port;
   backend=await startServer();cookie=(await fetch(backend.url+'/')).headers.get('set-cookie').split(';')[0];
   const req=async(url,body,method='POST')=>{const res=await fetch(backend.url+url,{method,headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await res.json();assert.ok(res.ok,JSON.stringify(data));return data;};
   const profile=await req('/api/profiles',{kind:'xtream',name:'Original',url:base,username:'fixture-user',password:'fixture-pass'});
   const changed=await req('/api/profiles/'+profile.id,{kind:'xtream',name:'Updated'},'PUT');assert.equal(changed.id,profile.id);assert.equal(changed.name,'Updated');assert.equal(changed.password,undefined);
   const batch=await req('/api/download-import',{url:base+'/list.m3u',referer:ref});assert.equal(batch.skipped,2);assert.deepEqual(batch.links.map(x=>x.format),['hls','direct']);
   assert.equal(batch.links[0].name,'اختبار HLS.mp4');assert.ok(!JSON.stringify(batch).includes(base));
   const make=()=>new managerModule.DownloadManager({storeFile:path.join(dir,'queue.json'),maxConcurrent:2,resolveYtdlp:()=>ytdlp,resolveFfmpeg:()=>ffmpeg,renewUrl:renewDownloadSource});
   m=make();const rows=batch.links.map((x,i)=>m.add({...x,source:describeDownloadGrant(x.url,x.format),filePath:path.join(dir,i===0?'out.mp4':'direct.mp4')}));
   const hls=rows[0];const stage=path.join(dir,'out.mp4.azure-'+hls.id);
   await deadline(async()=>{const meta=await readFile(path.join(stage,'media.mp4.ytdl'),'utf8').catch(()=>null); return meta && Number(JSON.parse(meta).downloader.current_fragment.index)>=2;},'partial HLS checkpoint');
   m.action(hls.id,'pause');await deadline(()=>m.tasks.get(hls.id).status==='paused','pause');
   assert.ok(await stat(path.join(stage,'media.mp4.part')));
   await m.shutdown();await backend.close();backend=await startServer();
   const firstSegmentCount=requests.get('seg00.ts');
   slow=false;m=make();await m.initialize();assert.equal(m.tasks.get(hls.id).status,'paused');
   m.action(hls.id,'resume');await deadline(()=>['completed','error'].includes(m.tasks.get(hls.id).status),'final HLS');
   assert.equal(m.tasks.get(hls.id).status,'completed',m.tasks.get(hls.id).error);
   assert.equal(requests.get('seg00.ts'),firstSegmentCount,'first completed fragment must not be fetched on resume');
   assert.deepEqual(await readFile(path.join(dir,'direct.mp4')),payload);
   const out=JSON.parse(execFileSync(ffprobe,['-v','error','-show_entries','format=duration:stream=codec_name','-of','json',path.join(dir,'out.mp4')],{encoding:'utf8'}));
   assert.ok(Number(out.format.duration)>=11.9&&Number(out.format.duration)<12.5);assert.deepEqual(out.streams.map(x=>x.codec_name).sort(),['aac','h264']);
   t.diagnostic('ffprobe '+out.format.duration+' s; H.264 + AAC; first fragment HTTP requests across restart: '+firstSegmentCount);
   assert.ok(!(await readFile(path.join(dir,'studio-downloads.enc.json'),'utf8')).includes(ref));
 }finally{await m?.shutdown();await backend?.close();if(upstream){upstream.closeAllConnections();await new Promise(ok=>upstream.close(ok));}await rm(dir,{recursive:true,force:true});}
});
