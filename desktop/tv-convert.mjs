/** Turns a film the television refused into one that every television plays: H.264, AAC, 1080p at most.
 *  It is made while it is watched, so nothing is stored; moving forward starts it again from that point. */
import {spawn,execFile} from 'node:child_process';
import {dirname,join} from 'node:path';
import {access} from 'node:fs/promises';
import ffmpeg from './ffmpeg.cjs';

function facts(probe,url){
  return new Promise(done=>execFile(probe,['-v','error','-protocol_whitelist','file,http,tcp,crypto','-show_entries','stream=codec_type,codec_name,pix_fmt,height:format=duration','-of','json',url],{windowsHide:true,timeout:15000,maxBuffer:1e6},(error,out)=>{try{const v=error?{}:JSON.parse(out);done({streams:v.streams||[],duration:Number(v.format?.duration)||0});}catch{done({streams:[],duration:0});}}));
}
export function convertArgs({url,position=0,format='mp4',streams=[]}){
  const video=streams.find(s=>s.codec_type==='video'),audio=streams.find(s=>s.codec_type==='audio');
  const copy=video?.codec_name==='h264'&&video.pix_fmt==='yuv420p'&&video.height<=1080;
  return ['-nostdin','-hide_banner','-loglevel','error','-protocol_whitelist','file,http,tcp,crypto',...(position>0?['-ss',String(position)]:[]),'-i',url,'-map','0:v:0','-map','0:a:0?','-sn','-dn',
    ...(copy?['-c:v','copy']:['-c:v','libx264','-preset','superfast','-crf','21','-maxrate','9M','-bufsize','18M','-pix_fmt','yuv420p','-vf',"scale='trunc(min(iw,1920)/2)*2':-2",'-g','60']),
    ...(audio?.codec_name==='aac'&&copy?['-c:a','copy']:['-c:a','aac','-b:a','192k','-ac','2']),
    ...(format==='ts'?['-f','mpegts']:['-movflags','+frag_keyframe+empty_moov+default_base_moof','-frag_duration','1000000','-f','mp4']),'pipe:1'];
}
/** A source like the others, but one that is written by the converter. Only one television reads it. */
export async function convertedSource(source,{position=0,format='mp4',findFfmpeg=ffmpeg.findFfmpeg}={}){
  const binary=await findFfmpeg();if(!binary)throw Error('تعذر العثور على أداة تحويل الفيديو');
  const probe=join(dirname(binary),process.platform==='win32'?'ffprobe.exe':'ffprobe');
  const {streams,duration}=source.facts||(source.facts=await access(probe).then(()=>facts(probe,source.url),()=>({streams:[],duration:0})));
  let child=null;const end=()=>{const c=child;child=null;c?.kill('SIGKILL');};
  return {url:source.url,mime:format==='ts'?'video/mp2t':'video/mp4',live:false,converted:true,offset:position,duration,close(){end();source.close?.();},
    // A television often asks twice, first for a look. The later question is the one that counts.
    open(){end();const c=child=spawn(binary,convertArgs({url:source.url,position,format,streams}),{windowsHide:true,stdio:['ignore','pipe','ignore']});c.on('error',()=>c.stdout.destroy());return {stream:c.stdout,close(){if(child===c)end();else c.kill('SIGKILL');}};}};
}
