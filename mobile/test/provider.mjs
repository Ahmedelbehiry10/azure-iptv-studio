// A seller of subscriptions on this computer, with films, a show and channels that are made here. Needs ffmpeg.
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {createReadStream,existsSync,mkdirSync,readFileSync,readdirSync,statSync,writeFileSync} from 'node:fs';
import path from 'node:path';
const ff=(...a)=>execFileSync(process.env.FFMPEG||'ffmpeg',['-hide_banner','-loglevel','error','-y',...a],{stdio:['ignore','inherit','inherit'],timeout:110000});
const NAMES=['ليل المدينة','The Last Harbor','رسالة من الصحراء','Glass Mountain','حكاية شارع','Northern Lights','البيت القديم','Paper Boats','ظل القمر','The Quiet Signal','آخر قطار','Salt and Honey','على باب البحر','Red Orchard','نجمة الجنوب','Wintering','سر الجزيرة','The Long Way Down','مفتاح الذاكرة','Blue Hour','عطر المطر','Second Sunrise','صوت الجبل','Falling Slowly'].map((n,k)=>process.env.LONG&&k%2?n+(k%4===1?' وإفتتاح مهرجان البحر الأحمر السينمائي الدولي الكامل':' The Extraordinary Unabridged Directors Edition'):n);
export function makeMedia(folder,art='',long=90){
 mkdirSync(folder,{recursive:true});const at=n=>path.join(folder,n),own=art?readdirSync(art).filter(f=>/\.jpe?g$/i.test(f)).map(f=>path.join(art,f)):[];
 if(!own.length&&!existsSync(at('p23.jpg')))ff('-f','lavfi','-i','gradients=s=400x600:c0=0x1b1030:c1=0xe08a3c:c2=0x2a6f8f:n=3:speed=0.4:rate=1:d=24','-frames:v','24','-start_number','0',at('p%d.jpg'));
 if(!existsSync(at('film.mkv'))){
  writeFileSync(at('ar.srt'),Array.from({length:20},(_,k)=>`${k+1}\n00:00:${String(k*3).padStart(2,'0')},000 --> 00:00:${String(k*3+2).padStart(2,'0')},800\nدي ترجمة السطر رقم ${k+1}\n`).join('\n'));
  ff('-f','lavfi','-i','testsrc2=s=854x480:r=24:d='+long,'-f','lavfi','-i','sine=f=220:d='+long,'-f','lavfi','-i','sine=f=330:d='+long,'-i',at('ar.srt'),'-map','0','-map','1','-map','2','-map','3','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p','-g','48','-c:a:0','aac','-c:a:1','ac3','-c:s','srt','-metadata:s:a:0','language=ara','-metadata:s:a:1','language=eng','-metadata:s:s:0','language=ara',at('film.mkv'));
  ff('-i',at('film.mkv'),'-map','0:v','-map','0:a:0','-c','copy','-movflags','+faststart',at('film.mp4'));
  ff('-i',at('film.mp4'),'-c','copy','-f','mpegts',at('live.ts'));ff('-i',at('film.mp4'),'-c','copy','-f','hls','-hls_time','4','-hls_list_size','0','-hls_segment_filename',at('s%d.ts'),at('live.m3u8'));
 }
 if(!existsSync(at('cut.m3u8'))){
  // A film in locked pieces, with two voices of their own beside the picture.
  writeFileSync(at('cut.key'),Buffer.from('0123456789abcdef'));writeFileSync(at('cut.txt'),`cut.key\n${at('cut.key')}\n`);
  ff('-i',at('film.mkv'),'-map','0:v','-map','0:a:0','-map','0:a:1','-c:v','copy','-c:a','aac','-f','hls','-hls_time','4','-hls_list_size','0','-hls_playlist_type','vod','-hls_key_info_file',at('cut.txt'),'-master_pl_name','cut.m3u8','-var_stream_map','v:0,agroup:voice a:0,agroup:voice,language:ar,default:yes a:1,agroup:voice,language:en','-hls_segment_filename',at('cut%v-%d.ts'),at('cut%v.m3u8'));
  // A smaller picture of the same film, open and with its sound inside.
  ff('-i',at('film.mp4'),'-t','40','-vf','scale=640:360','-c:v','libx264','-preset','ultrafast','-b:v','500k','-g','48','-c:a','aac','-f','hls','-hls_time','4','-hls_list_size','0','-hls_playlist_type','vod','-hls_segment_filename',at('cutlow-%d.ts'),at('cutlow.m3u8'));
  writeFileSync(at('cut.m3u8'),readFileSync(at('cut.m3u8'),'utf8').trimEnd()+'\n#EXT-X-STREAM-INF:BANDWIDTH=700000,RESOLUTION=640x360,CODECS="avc1.42c01e,mp4a.40.2"\ncutlow.m3u8\n');
 }
 return n=>own.length?own[n%own.length]:at(`p${n%24}.jpg`);
}
export async function provider({folder,art='',host='127.0.0.1',many=0,known={},one=false}){
 let lines=0,freed=0;
 // Titles that the internet knows, with nothing told about them, and a show that gets one more episode.
 let more=0;const told=(list,at)=>(list||[]).map((name,k)=>[at+k,name]),bare=id=>id>=700&&id<900;
 const poster=makeMedia(folder,art,one?300:90);let base='';const seen={},b64=s=>Buffer.from(s).toString('base64'),pic=n=>`${base}/art/${n}.jpg`,now=Math.floor(Date.now()/1000);
 const films=()=>[...told(known.movie,700).map(([id,name])=>({stream_id:id,name,stream_icon:pic(id),added:String(now+id),category_id:'1',container_extension:'mp4'})),...NAMES.map((n,k)=>({stream_id:100+k,name:k===1?`EN - ${n} (2024) [4K]`:k%5===0?`AR | ${n} (2025) FHD`:`${n} (${2015+k%10})`,stream_icon:k===7?'':pic(k),rating:String((5.8+(k*7%35)/10).toFixed(1)),added:String(now-k*86400),category_id:String(1+k%3),container_extension:k%4===2?'mp4':'mkv'})),{stream_id:190,name:'The Last Harbor (2024) 1080p',stream_icon:pic(1),rating:'7',added:String(now-900000),category_id:'2',container_extension:'mp4'},...Array.from({length:many},(_,k)=>({stream_id:10000+k,name:`Extra film number ${k} (${1980+k%45})`,stream_icon:pic(k),rating:'5',added:String(now-1e7-k),category_id:'3',container_extension:'mp4'}))];
 const eps=s=>Array.from({length:s===1?8:6},(_,k)=>({id:String(s*1000+k),title:`حكاية شارع - S0${s}E0${k+1} - ${['البداية','الجار الجديد','رسالة','ليلة طويلة','المفتاح','وش تاني','الرجوع','الحقيقة'][k]}`,episode_num:k+1,season:s,container_extension:'mp4',info:{duration_secs:2700,movie_image:pic(k+3)}}));
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://x'),a=u.searchParams.get('action')||'';seen[a||u.pathname]=(seen[a||u.pathname]||0)+1;const send=(v,s=200)=>{res.writeHead(s,{'Content-Type':'application/json'});res.end(JSON.stringify(v));};
  const file=(name,type)=>{
   // A subscription of one line: a film that is open already is refused, also for a moment after it was shut.
   if(one&&/film\.\w+$/.test(name)){if(lines||Date.now()-freed<900){res.writeHead(458);return res.end();}lines++;res.on('close',()=>{lines--;freed=Date.now();});}
   const size=statSync(name).size,r=/bytes=(\d+)-(\d*)/.exec(req.headers.range||''),from=r?+r[1]:0,to=r&&r[2]?+r[2]:size-1;res.writeHead(r?206:200,{'Content-Type':type,'Content-Length':to-from+1,'Accept-Ranges':'bytes',...(r?{'Content-Range':`bytes ${from}-${to}/${size}`}:{})});const s=createReadStream(name,{start:from,end:to});s.on('error',()=>res.destroy());res.on('close',()=>s.destroy());s.pipe(res);};
  if(u.pathname==='/player_api.php'){
   if(u.searchParams.get('username')!=='test'||u.searchParams.get('password')!=='test')return send({user_info:{auth:0}});
   const cats=n=>n.map((x,k)=>({category_id:String(k+1),category_name:x,parent_id:0}));
   if(a==='get_vod_categories')return send(cats(['أفلام عربي 2025','English Movies','كلاسيك']));if(a==='get_series_categories')return send(cats(['مسلسلات عربي','Series EN']));if(a==='get_live_categories')return send(cats(['قنوات عامة','رياضة','News']));
   if(a==='get_vod_streams')return send(films());
   if(a==='get_series')return send([...told(known.series,800).map(([id,name])=>({series_id:id,name,cover:pic(id),last_modified:String(now+id),category_id:'1'})),...NAMES.slice(4,20).map((n,k)=>({series_id:500+k,name:n+' (2023)',cover:pic(k+5),rating:String(6.5+k%3),last_modified:String(now-k*5000),category_id:String(1+k%2)}))]);
   if(a==='get_live_streams')return send(['الأولى','النيل','ماسبيرو زمان','Sport One HD','Sport Two HD','World News','Cinema Gold','أفلام زمان','أطفال','وثائقي','Music Box','الطبخ','AR: beIN SPORTS 1 HD','AR: beIN SPORTS 1 FHD','|AR| beIN SPORTS 2 HD','beIN SPORTS 3 HD','ON SPORT 1 HD','ON SPORT MAX HD'].map((n,k)=>({stream_id:900+k,name:n,stream_icon:k%4===3?'':pic(k+9),category_id:String(1+k%3),tv_archive:0})));
   if(a==='get_vod_info'&&bare(+u.searchParams.get('vod_id')))return send({info:[],movie_data:{container_extension:'mp4'}});if(a==='get_series_info'&&bare(+u.searchParams.get('series_id')))return send({info:{},episodes:{1:eps(1).slice(0,5+more)}});
   if(a==='get_vod_info')return send({info:{plot:'بعد غياب عشرين سنة، بحّار قديم يرجع لمدينته الساحلية ويلاقي إن الميناء اللي سابه مش هو الميناء اللي رجعله، وإن كل واحد فيها مخبّي حكاية عنه.',cast:'سلمى نور, كريم فؤاد, ليلى حسن',director:'مروان سعيد',genre:'Drama, Mystery',duration_secs:6900,releasedate:'2024-05-01',rating:'7.6'},movie_data:{container_extension:{190:'mp4',122:'mkv'}[u.searchParams.get('vod_id')]}});
   if(a==='get_series_info')return send({info:{plot:'شارع واحد، وعشر بيوت، وسر واحد بيجمعهم.',cast:'هنا شريف, عمر زكي',genre:'Drama'},episodes:{1:eps(1),2:eps(2)}});
   if(a==='get_short_epg')return send({epg_listings:[{title:b64('نشرة المساء'),description:b64(''),start_timestamp:String(now-1500),stop_timestamp:String(now+2100)},{title:b64('سهرة الفيلم العربي'),description:b64(''),start_timestamp:String(now+2100),stop_timestamp:String(now+9000)}]});
   return send({user_info:{auth:1,status:'Active',exp_date:String(now+200*86400),max_connections:'2',allowed_output_formats:['m3u8','ts']}});
  }
  if(u.pathname==='/list.m3u'){res.writeHead(200);return res.end('#EXTM3U\n'+NAMES.slice(0,6).map((n,k)=>`#EXTINF:-1 tvg-logo="${pic(k)}" group-title="أفلام",${n}\n${base}/movie/test/test/${100+k}.mp4\n`).join('')+[1,2,3].map(k=>`#EXTINF:-1 group-title="مسلسلات",شارع النور S01E0${k}\n${base}/series/test/test/100${k}.mp4\n`).join('')+`#EXTINF:-1 group-title="قنوات",النيل\n${base}/live/test/test/900.m3u8\n`);}
  let m=/^\/art\/(\d+)\.jpg$/.exec(u.pathname);if(m)return file(poster(+m[1]),'image/jpeg');
  // The film stands behind an address whose port is written twice, as some servers send it.
  // One film has another ending than the list says, one is refused, and the line of one breaks in the middle.
  if(/^\/movie\/test\/test\/(122\.mp4|123\.\w+)$/.test(u.pathname)){res.writeHead(u.pathname.includes('/123.')?403:404);return res.end();}
  if(/^\/movie\/test\/test\/121\./.test(u.pathname)&&!req.headers.range&&seen[u.pathname]===1){const name=path.join(folder,'film'+path.extname(u.pathname)),size=statSync(name).size;res.writeHead(200,{'Content-Length':size});const s=createReadStream(name,{end:Math.floor(size/2)});s.on('data',d=>res.write(d));s.on('end',()=>setTimeout(()=>res.destroy(),1500));return;}
  // Some servers have no whole file, whatever ending is asked for: one film is a list of lists, and one episode a plain list.
  if(/^\/movie\/test\/test\/119\./.test(u.pathname)){res.writeHead(302,{Location:base+'/files/cut.m3u8?token=1'});return res.end();}if(/^\/series\/test\/test\/1001\./.test(u.pathname)){res.writeHead(302,{Location:base+'/live/test/test/902.m3u8'});return res.end();}
  m=/^\/files\/(cut[\w-]*\.(?:m3u8|ts|key))$/.exec(u.pathname);if(m&&existsSync(path.join(folder,m[1])))return file(path.join(folder,m[1]),m[1].endsWith('m3u8')?'application/vnd.apple.mpegurl':'video/mp2t');
  m=/^\/(movie|series)\/test\/test\/\d+\.(mkv|mp4)$/.exec(u.pathname);if(m){if(m[1]==='movie'&&!process.env.PLAIN){res.writeHead(302,{Location:`${base}:${base.split(':').pop()}/files/film.${m[2]}`});return res.end();}return file(path.join(folder,'film.'+m[2]),'video/'+m[2]);}
  m=/^\/files\/film\.(mkv|mp4)$/.exec(u.pathname);if(m)return file(path.join(folder,'film.'+m[1]),'video/'+m[1]);
  // The first channel refuses the list and gives the stream, the others the other way round.
  m=/^\/live\/test\/test\/(\d+)\.(m3u8|ts|mp4)$/.exec(u.pathname);if(m){if(m[2]==='mp4')return file(path.join(folder,'film.mp4'),'video/mp4');if((m[1]==='900')===(m[2]==='m3u8')){res.writeHead(404);return res.end();}return file(path.join(folder,'live.'+m[2]),m[2]==='ts'?'video/mp2t':'application/vnd.apple.mpegurl');}
  m=/^\/live\/test\/test\/(s\d+\.ts)$/.exec(u.pathname);if(m&&existsSync(path.join(folder,m[1])))return file(path.join(folder,m[1]),'video/mp2t');
  res.writeHead(404);res.end();
 });
 await new Promise(ok=>server.listen(0,host,ok));base=`http://${host}:${server.address().port}`;return {grow:()=>more++,url:base,seen,close:()=>{server.closeAllConnections();server.close();}};
}
