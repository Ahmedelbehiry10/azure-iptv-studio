import {spawn} from 'node:child_process';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {toolsDirectory} from './semantic-model.mjs';
import ffmpegTools from './ffmpeg.cjs';
export function runAudioTool(exe,args,signal,limit){
  return new Promise((resolve,reject)=>{
    signal?.throwIfAborted();const proc=spawn(exe,args,{stdio:'ignore',windowsHide:true});
    let expired=false;const cancel=()=>proc.kill();const timer=setTimeout(()=>{expired=true;cancel();},limit);
    signal?.addEventListener('abort',cancel,{once:true});
    const finish=err=>{clearTimeout(timer);signal?.removeEventListener('abort',cancel);err?reject(err):resolve();};
    proc.once('error',()=>finish(Error('voice-tool')));
    proc.once('close',code=>finish(code===0&&!signal?.aborted&&!expired?null:Error(signal?.aborted?'voice-cancelled':'voice-tool')));
  });
}
export async function transcribeVoice(bytes,lang,{signal,folder=toolsDirectory(),run=runAudioTool,ffmpeg}={}){
  if(!(bytes instanceof ArrayBuffer||ArrayBuffer.isView(bytes))||bytes.byteLength<44||bytes.byteLength>6*1024*1024)throw Error('voice-audio');
  if(!['ar','en','fr','it','es'].includes(lang))throw Error('voice-language');
  const buf=bytes instanceof ArrayBuffer?Buffer.from(bytes):Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(!(buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WAVE')&&buf.readUInt32BE()!==0x1a45dfa3)throw Error('voice-audio');
  const binary=ffmpeg||await ffmpegTools.findFfmpeg();if(!binary)throw Error('voice-tool');
  const dir=await mkdtemp(join(tmpdir(),'azure-voice-'));
  try{
    const input=join(dir,'recording'),wave=join(dir,'audio.wav'),out=join(dir,'words');
    await writeFile(input,buf,{mode:0o600});await run(binary,['-nostdin','-v','error','-protocol_whitelist','file,pipe','-i',input,'-vn','-t','30','-ac','1','-ar','16000','-c:a','pcm_s16le',wave],signal,18000);
    await run(join(folder,'whisper',process.platform==='win32'?'whisper-cli.exe':'whisper-cli'),['-m',join(folder,'discovery','whisper-small-q5_1.bin'),'-f',wave,'-l',lang,'-bs','5','-bo','5','-t','4','-nt','-np','-otxt','-of',out],signal,160000);
    return (await readFile(out+'.txt','utf8')).replace(/\[[^\]]{1,70}\]|\([^)]{1,70}\)/g,' ').replace(/\s+/g,' ').trim().slice(0,550);
  }finally{await rm(dir,{recursive:true,force:true,maxRetries:2});}
}
