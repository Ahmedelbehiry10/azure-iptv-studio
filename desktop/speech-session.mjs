import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {randomUUID} from 'node:crypto';
import {availableParallelism} from 'node:os';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {toolsDirectory} from './semantic-model.mjs';

export function speechSession({binary,model,threads=Math.max(Math.min(6,availableParallelism()),Math.min(10,availableParallelism()>>1))}={}){
 const tools=toolsDirectory();binary||=join(tools,'whisper',process.platform==='win32'?'whisper-server.exe':'whisper-server');model||=join(tools,'discovery','whisper-small-q5_1.bin');
 let service=null,idle=null;
 function reset(){clearTimeout(idle);idle=setTimeout(close,120000);idle.unref();}
 function close(){clearTimeout(idle);const active=service;service=null;if(active){active.cancel.abort();active.child?.kill();}}
 async function launch(s){
   const socket=createServer();await new Promise((ok,bad)=>{socket.once('error',bad);socket.listen(0,'127.0.0.1',ok);});const port=socket.address().port;await new Promise(done=>socket.close(done));
   s.cancel.signal.throwIfAborted();const prefix='/'+randomUUID(),base='http://127.0.0.1:'+port+prefix;
   const cwd=await mkdtemp(join(tmpdir(),'azure-speech-'));
   try{s.cancel.signal.throwIfAborted();s.child=spawn(binary,['-m',model,'--host','127.0.0.1','--port',String(port),'--request-path',prefix,'--no-context','--max-context','0','-t',String(threads),'-bs','1','-bo','1','-nt'],{cwd,stdio:'ignore',windowsHide:true});}
   catch(e){await rm(cwd,{recursive:true,force:true});throw e;}
   const ended=()=>{s.cancel.abort();if(service===s)service=null;rm(cwd,{recursive:true,force:true}).catch(()=>{});};
   s.child.once('error',ended);s.child.once('close',ended);
   const timeout=AbortSignal.any([s.cancel.signal,AbortSignal.timeout(30000)]);
   while(!timeout.aborted){try{const res=await fetch(base+'/health',{signal:AbortSignal.any([timeout,AbortSignal.timeout(500)])});await res.body?.cancel();if(res.ok)return base;}catch{}await delay(100,undefined,{signal:timeout});}
   throw Error('voice-tool');
 }
 function warm(){reset();if(service)return service.ready;const s={child:null,cancel:new AbortController()};service=s;s.ready=launch(s).catch(e=>{s.child?.kill();if(service===s)service=null;throw e;});return s.ready;}
 async function transcribe(bytes,lang,{signal,partial=false,hint=''}={}){
   if(!['ar','en','fr','it','es'].includes(lang))throw Error('voice-language');
   const b=Buffer.from(bytes);if(b.length<44||b.length>1100000||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WAVE'||b.readUInt16LE(20)!==1||b.readUInt16LE(22)!==1||b.readUInt32LE(24)!==16000||b.readUInt16LE(34)!==16)throw Error('voice-audio');
   const endpoint=await warm();signal?.throwIfAborted();const form=new FormData();
   form.set('file',new Blob([b],{type:'audio/wav'}),'speech.wav');form.set('language',lang);form.set('translate','false');form.set('no_context','true');form.set('max_context','0');form.set('response_format','json');form.set('temperature','0');form.set('temperature_inc','0');form.set('beam_size',partial?'1':'3');
   const seconds=(b.length-44)/32000,reach=(least,spare)=>String(Math.min(1500,Math.max(least,Math.ceil((seconds*50+spare)/32)*32)));
   if(seconds<20)form.set('audio_ctx',reach(1024,256));
   if(lang==='ar')form.set('prompt','أسماء أفلام ومسلسلات وممثلين. بحث باللهجة المصرية.');
   // A short piece that may hold one name: only as much sound as there is gets read, and the name is what is expected.
   if(hint){form.set('prompt',String(hint).replace(/[^\p{L}\p{M} ]/gu,'').slice(0,40)+'.');form.set('max_context','64');form.set('audio_ctx',reach(128,20));form.set('beam_size','1');}
   reset();const r=await fetch(endpoint+'/inference',{method:'POST',body:form,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(90000)]):AbortSignal.timeout(90000)});
   if(!r.ok){await r.body?.cancel();throw Error('voice-tool');}
   return String((await r.json()).text||'').replace(/\[[^\]]{1,70}\]|\([^)]{1,70}\)/g,' ').replace(/\s+/g,' ').trim().slice(0,550);
 }
 return {warm,transcribe,close};
}

