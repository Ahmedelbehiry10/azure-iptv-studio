import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

export async function testProvider(folder,ffmpeg){
  const counts={};
  execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=white:size=320x180:rate=12','-t','12','-c:v','libx264','-pix_fmt','yuv420p','-g','12','-threads','1','-f','mpegts','-y',path.join(folder,'video.ts')]);
  execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-i',path.join(folder,'video.ts'),'-c','copy','-f','hls','-hls_time','1','-hls_list_size','0','-hls_segment_filename',path.join(folder,'part%d.ts'),'-y',path.join(folder,'test.m3u8')]);
  execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-f','lavfi','-i','smptebars=size=320x180:rate=12','-t','12','-c:v','libx265','-x265-params','pools=1:frame-threads=1:log-level=error','-threads','1','-pix_fmt','yuv420p','-g','12','-f','hls','-hls_time','1','-hls_list_size','0','-hls_segment_filename',path.join(folder,'hevc%d.ts'),'-y',path.join(folder,'hevc.m3u8')]);
  execFileSync(ffmpeg,['-v','error','-i',path.join(folder,'video.ts'),'-c','copy','-movflags','+faststart','-y',path.join(folder,'fixture.mp4')]);
  execFileSync(ffmpeg,['-v','error','-i',path.join(folder,'video.ts'),'-t','2','-c','copy','-f','mpegts','-y',path.join(folder,'short.ts')]);
  execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=480x270:rate=24','-t','16','-c:v','libx265','-preset','ultrafast','-x265-params','pools=1:frame-threads=1:log-level=error','-threads','1','-pix_fmt','yuv420p','-g','24','-f','hls','-hls_time','1','-hls_list_size','0','-hls_segment_filename',path.join(folder,'moving%d.ts'),'-y',path.join(folder,'moving.m3u8')]);
  const server=http.createServer(async(req,res)=>{
    const u=new URL(req.url,'http://localhost'),action=u.searchParams.get('action')||'';counts[u.pathname]=(counts[u.pathname]||0)+1;
    const send=(value,status=200,type='application/json')=>{res.writeHead(status,{'Content-Type':type});res.end(type==='application/json'?JSON.stringify(value):value);};
    const names={get_live_categories:'Live desk',get_vod_categories:'Film shelf',get_series_categories:'Series shelf'};
    if(u.pathname==='/player_api.php'){
      if(action==='get_live_categories')return send([{category_id:7,category_name:'Live desk'},{category_id:8,category_name:'Arena HQ 4M'},{category_id:9,category_name:'Arena SD 2M'}]);
      if(names[action])return send([{category_id:7,category_name:names[action]}]);
      if(action==='get_live_streams')return send([{stream_id:10,name:'White HLS',category_id:7},{stream_id:11,name:'White transport',category_id:7},{stream_id:12,name:'Forbidden sample',category_id:7},{stream_id:15,name:'Interrupted live',category_id:7},{stream_id:14,name:'QA Sports H265',category_id:7},{stream_id:16,name:'Delayed channel',category_id:7},{stream_id:17,name:'Arena 1 HQ 4M',category_id:8},{stream_id:18,name:'Arena 1 SD 2M',category_id:9},{stream_id:19,name:'Arena 2 H265 HD 2M',category_id:7},{stream_id:20,name:'Arena 2 H265 HQ 1M',category_id:7}]);
      if(action==='get_vod_streams')return send([{stream_id:128,name:'7 Dogs',cast:'ممثل تجريبي',category_id:7,container_extension:'mp4'},{stream_id:118,genre:'Comedy',duration_secs:5400,name:'النوم في العسل',cast:'Adel Emam',plot:'فيلم من بطولة عادل إمام.',year:'1996',category_id:7,container_extension:'mp4'},{stream_id:119,name:'ظلموني الناس',cast:'شادية',plot:'فيلم من إخراج حسن الإمام.',category_id:7,container_extension:'mp4'},{stream_id:120,name:'Trust Game',plot:'A woman tries to control the future.',category_id:7,container_extension:'mp4'},{stream_id:10,name:'فيلم القمر',cast:'Tom Hanks, Ahmed Helmy',plot:'A group of astronauts leaves the dying Earth and searches distant planets for a new home to save humanity.',category_id:7,rating_5based:4.25,container_extension:'mp4'},{stream_id:13,name:'Another Film',plot:'An Italian chef opens a small restaurant and teaches his daughter to make traditional pasta.',category_id:7,rating:7.1}]);
      if(action==='get_series')return send([{series_id:10,name:'Moon Series S01',category_id:7,rating:7.5},{series_id:20,name:'Moon Series | الموسم الثاني',category_id:8}]);
      if(action==='get_series_info'&&u.searchParams.get('series_id')==='20')return send({info:{name:'Moon Series S02'},episodes:{1:[{id:'201',title:'Next Season Episode',episode_num:1,season:1,container_extension:'mp4'}]}});
      if(action==='get_series_info')return send({info:{name:'Moon Series'},episodes:{1:[{id:'101',title:'First Episode',episode_num:1,season:1,container_extension:'mp4',info:{rating:8.3}},{id:'102',title:'Second Episode',episode_num:2,season:1,container_extension:'mp4',info:{}}]}});
      if(action==='get_vod_info')return send({info:{},movie_data:{}});return send({user_info:{auth:1,exp_date:'2032-11-09',active_cons:'0',max_connections:'2',allowed_output_formats:['ts','m3u8']}});
    }
    if(/^\/(movie|series)\/test\/test\/\d+\.mp4$/.test(u.pathname))return send(await readFile(path.join(folder,'fixture.mp4')),200,'video/mp4');
    if(u.pathname.endsWith('/19.m3u8')&&!counts.testCold){
      return send(await readFile(path.join(folder,'moving.m3u8')),200,'application/vnd.apple.mpegurl');
    }
    const moving=u.pathname.match(/[/]moving([0-9]+)[.]ts$/);
    if(moving){
      if(Number(moving[1])>=6)await new Promise(resolve=>setTimeout(resolve,3900));
      if(!res.destroyed)return send(await readFile(path.join(folder,'moving'+moving[1]+'.ts')),200,'video/mp2t');
      return;
    }
    if(u.pathname.endsWith('/19.m3u8')||u.pathname.endsWith('/20.m3u8')){
      const manifest=await readFile(path.join(folder,'hevc.m3u8'),'utf8');
      return send(u.pathname.endsWith('/19.m3u8')?manifest.replaceAll('hevc','slowhevc'):manifest,200,'application/vnd.apple.mpegurl');
    }
    const delayedHevc=u.pathname.match(/[/]slowhevc([0-9]+)[.]ts$/);
    if(delayedHevc){
      await new Promise(resolve=>setTimeout(resolve,4100));
      if(!res.destroyed)return send(await readFile(path.join(folder,'hevc'+delayedHevc[1]+'.ts')),200,'video/mp2t');
      return;
    }
    if(u.pathname.endsWith('/14.m3u8')){const host=req.headers.host;res.writeHead(302,{Location:'http://'+host+':'+host.split(':').pop()+'/cdn/sports?ticket=fixture'});return res.end();}
    if(u.pathname==='/cdn/sports')return send(await readFile(path.join(folder,'hevc.m3u8')),200,'application/vnd.apple.mpegurl');
    if(/^hevc\d+\.ts$/.test(path.basename(u.pathname)))return send(await readFile(path.join(folder,path.basename(u.pathname))),200,'video/mp2t');
    if(u.pathname.endsWith('/12.m3u8')||u.pathname.endsWith('/12.ts'))return send('refused',403,'text/plain');
    if(/[/]16[.](m3u8|ts)$/.test(u.pathname)){
      counts.delayedStarted=(counts.delayedStarted||0)+1;
      const timeout=setTimeout(()=>send('timeout',504,'text/plain'),15000);
      res.once('close',()=>{
        clearTimeout(timeout);
        if(!res.writableFinished)counts.delayedCancelled=(counts.delayedCancelled||0)+1;
      });
      return;
    }
    if(u.pathname.endsWith('/15.m3u8')||u.pathname.endsWith('/15.ts'))return send(await readFile(path.join(folder,counts[u.pathname]===1?'short.ts':'video.ts')),200,'video/mp2t');
    if(counts.simulateSlow&&u.pathname.endsWith('/17.m3u8')){
      const manifest=await readFile(path.join(folder,'test.m3u8'),'utf8');
      return send(manifest.replaceAll('part','slowpart'),200,'application/vnd.apple.mpegurl');
    }
    const slow=u.pathname.match(/[/]slowpart([0-9]+)[.]ts$/);
    if(slow){
      if(Number(slow[1])>=2)await new Promise(resolve=>setTimeout(resolve,3400));
      if(!res.destroyed)return send(await readFile(path.join(folder,'part'+slow[1]+'.ts')),200,'video/mp2t');
      return;
    }
    if(/[/](10|17|18)[.]m3u8$/.test(u.pathname))return send(await readFile(path.join(folder,'test.m3u8')),200,'text/plain');
    if(u.pathname.endsWith('/11.ts'))return send(await readFile(path.join(folder,'video.ts')),200,'application/octet-stream');
    if(/^part\d+\.ts$/.test(path.basename(u.pathname)))return send(await readFile(path.join(folder,path.basename(u.pathname))),200,'video/mp2t');
    send('missing',404,'text/plain');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return {url:'http://127.0.0.1:'+server.address().port,counts,close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();})};
}
