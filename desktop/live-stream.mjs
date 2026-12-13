import {randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import ffmpeg from './ffmpeg.cjs';

const problem=(message,status)=>Object.assign(Error(message),{status});
export function createLivePlayer({fetchSource,rewrite,resolveSource,createDecoderInput,findFfmpeg=ffmpeg.findFfmpeg}){
  const sessions=new Map();
  function close(key){const s=sessions.get(key);if(!s)return;sessions.delete(key);clearTimeout(s.timer);s.cancel.abort();s.child?.kill();s.decoder?.close();s.reader?.cancel().catch(()=>{});}
  function touch(s,ms){clearTimeout(s.timer);s.timer=setTimeout(()=>close(s.key),ms);s.timer.unref?.();}
  async function open(provider,id,ext,compatible=false,openingSignal){
    const formats=provider.kind==='xtream'?[...new Set([ext==='ts'?'ts':'m3u8','ts','m3u8','direct','short'])]:[ext];
    for(const [i,format] of formats.entries()){
      openingSignal?.throwIfAborted();
      const cancel=new AbortController(),timer=setTimeout(()=>cancel.abort(),20000);
      const stop=()=>cancel.abort();
      openingSignal?.addEventListener('abort',stop,{once:true});
      try{
        const remote=await resolveSource(provider,'live',id,format);
        openingSignal?.throwIfAborted();
        const headers={Referer:provider.referer||new URL(provider.url).origin+'/', 'User-Agent':provider.userAgent||'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AzureStudio/5.9'};
        const {response,url}=await fetchSource(provider,remote,{signal:cancel.signal,headers});
        if(!response.ok)throw problem('مزود القناة · HTTP '+response.status,response.status);
        const reader=response.body.getReader(),parts=[];let size=0;
        while(size<376){const {value,done}=await reader.read();if(done)break;parts.push(Buffer.from(value));size+=value.length;
          if(size>=8&&Buffer.concat(parts,size).subarray(0,128).toString().trimStart().startsWith('#EXTM3U'))break;}
        const first=Buffer.concat(parts,size),mime=response.headers.get('content-type')||'';
        const hls=first.subarray(0,256).toString().replace(/^\uFEFF/,'').trimStart().startsWith('#EXTM3U');
        if(!hls&&!(first.length&&(/video\/(mp2t|mpegts)/i.test(mime)||first[0]===0x47||first[4]===0x47||first.toString('ascii',4,8)==='ftyp')))throw problem('لم يرسل المزود قائمة HLS أو بث فيديو صالحًا',415);
        if(!url)throw problem('رابط استجابة المزود غير صالح',502);
        openingSignal?.throwIfAborted();
        const key=randomBytes(18).toString('hex'),s={key,provider,id,cancel,entry:remote,url,headers,reader,first,format:hls?'hls':'video'};
        if(hls){
          while(true){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>4000000)throw problem('قائمة القناة كبيرة جدًا',413);parts.push(Buffer.from(part.value));}
          openingSignal?.throwIfAborted();
          const raw=Buffer.concat(parts,size).toString();s.manifest=rewrite(raw,url,provider);s.reader=null;s.first=null;
          if(createDecoderInput){s.decoder=createDecoderInput(provider,id,url,raw);if(compatible||/CODECS="[^"]*(?:hev1|hvc1|dvhe|dvh1)/i.test(raw))s.format='converted';}
        }
        if(sessions.size>=12)close(sessions.keys().next().value);
        sessions.set(key,s);touch(s,90000);
        return {key,format:s.format,url:'/api/live/'+key+(s.format==='hls'?'/index.m3u8':'/stream.mp4')};
      }catch(err){cancel.abort();openingSignal?.throwIfAborted();if(i+1<formats.length&&[404,405,406,410,415,422,500].includes(err.status))continue;
        if(err.name==='AbortError')throw problem('لم يرسل المزود بيانات القناة في المهلة المحددة',504);throw err;
      }finally{clearTimeout(timer);openingSignal?.removeEventListener('abort',stop);}
    }
  }
  async function serve(key,req,res){
    const s=sessions.get(key);if(!s){res.writeHead(410);res.end();return;}
    if(s.format==='hls'&&!req.url.split('?')[0].endsWith('/stream.mp4')){
      // Master playlists can keep playing through proxied children without returning here.
      touch(s,10*60000);let manifest=s.manifest;s.manifest=null;
      if(!manifest){const {response,url}=await fetchSource(s.provider,s.entry,{headers:s.headers,signal:AbortSignal.any([s.cancel.signal,AbortSignal.timeout(20000)])});
        if(!response.ok){await response.body?.cancel();res.writeHead(response.status);res.end();return;}
        const chunks=[];let total=0;for await(const c of Readable.fromWeb(response.body)){total+=c.length;if(total>4000000)throw problem('قائمة القناة كبيرة جدًا',413);chunks.push(c);}
        manifest=rewrite(Buffer.concat(chunks).toString(),url,s.provider);}
      res.writeHead(200,{'Content-Type':'application/vnd.apple.mpegurl','Cache-Control':'no-store'});res.end(manifest);return;
    }
    if(s.child){res.writeHead(409);res.end();return;}
    const binary=await findFfmpeg();if(!binary){close(key);throw problem('تعذر العثور على FFmpeg لتشغيل بث MPEG-TS',503);}
    const hlsInput=Boolean(s.decoder);
    const child=s.child=spawn(binary,['-nostdin','-hide_banner','-loglevel','error','-probesize','1000000','-analyzeduration','1000000',...(hlsInput?['-protocol_whitelist','http,tcp,crypto','-reconnect','1','-reconnect_on_network_error','1','-reconnect_on_http_error','429,5xx','-reconnect_delay_max','4','-allowed_extensions','ALL','-i',s.decoder.url]:['-i','pipe:0']),'-map','0:v:0?','-map','0:a:0?','-c:v','libx264','-preset','ultrafast','-tune','zerolatency','-pix_fmt','yuv420p','-g','30','-c:a','aac','-movflags','+frag_keyframe+empty_moov+default_base_moof','-frag_duration','500000','-f','mp4','pipe:1'],{windowsHide:true,stdio:['pipe','pipe','ignore']});
    clearTimeout(s.timer);res.on('close',()=>close(key));child.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();close(key);});
    const input=async function*(){yield s.first;s.first=null;while(true){const {value,done}=await s.reader.read();if(done)break;yield value;}};
    res.setHeader('Content-Type','video/mp4');res.setHeader('Cache-Control','no-store');res.setHeader('Accept-Ranges','none');
    if(hlsInput)child.stdin.end();await Promise.allSettled([...(hlsInput?[]:[pipeline(Readable.from(input()),child.stdin)]),pipeline(child.stdout,res)]);close(key);
  }
  return {open,serve,close,sample:key=>sessions.get(key)?.decoder?.sample?.()||{slow:0,ratio:0}};
}
