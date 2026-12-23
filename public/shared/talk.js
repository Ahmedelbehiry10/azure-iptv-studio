// A conversation over an open microphone. With Gemini it listens and speaks at once; without it, the speech is
// recognised on this computer, answered as typed words are, and read aloud by a Windows voice.
import {captureMicrophone} from './microphone-capture.js';
import {waveform} from './voice-search.js';
export const QUIET=120000;

/** Finds where a sentence starts and ends in 100 ms frames. */
export function sentences({onStart,onEnd,max=260,pause=8}){
  let noise=.004,frames=[],voiced=0,quiet=0,on=false;
  return {get active(){return on;},reset(){frames=[];voiced=quiet=0;on=false;},push(pcm,level){
    const loud=level>Math.max(.007,Math.min(.04,noise*3));frames.push(pcm);
    if(!on){
      if(!loud){noise=.96*noise+.04*level;voiced=0;}else if(++voiced>=2){on=true;quiet=0;onStart?.();}
      if(!on&&frames.length>5)frames.shift();return;
    }
    if(loud){voiced++;quiet=0;}else quiet++;
    if(quiet>=pause||frames.length>=max){const got=frames,enough=voiced>=3;frames=[];voiced=quiet=0;on=false;onEnd(enough?got:null);}
  }};
}

export function talker({api,language,history,now,answer,run,on}){
  let s=null;
  const state=(name,extra)=>on.state(name,extra);
  function alive(t){t.heardAt=Date.now();}
  /** Plays pieces of sound one after the other, and can fall silent at once. */
  function speaker(t){
    const playing=new Set();let at=0;
    function add(buffer){const n=t.ctx.createBufferSource();n.buffer=buffer;n.connect(t.ctx.destination);at=Math.max(t.ctx.currentTime+.04,at);n.start(at);at+=buffer.duration;playing.add(n);n.onended=()=>{playing.delete(n);if(!playing.size)t.idle?.();};}
    return {add,pcm(bytes,rate){const count=bytes.byteLength>>1;if(!count)return;const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),b=t.ctx.createBuffer(1,count,rate),out=b.getChannelData(0);for(let i=0;i<count;i++)out[i]=v.getInt16(i*2,true)/32768;add(b);},
      lead(){return playing.size?Math.max(0,at-t.ctx.currentTime):0;},stop(){for(const n of playing){n.onended=null;try{n.stop();}catch{}}playing.clear();at=0;},get busy(){return playing.size>0;}};
  }
  function release(t){t.lead?.();t.unsay?.();clearInterval(t.watch);t.stop.abort();t.off?.();t.out?.stop();t.stream?.getTracks().forEach(x=>x.stop());t.ctx?.close().catch(()=>{});}
  function end(reason='',detail=''){const t=s;if(!t)return;s=null;release(t);api.talk('stop').catch(()=>{});on.duck(false);state('asleep',{reason,detail});}

  /** `lead` gives the frames that were heard before this microphone opened. */
  async function start(lead=null){
    if(s)return void lead?.();
    if(!api?.talk||!navigator.mediaDevices?.getUserMedia)return void lead?.(),state('asleep',{reason:'desktop'});
    const t=s={lead,stop:new AbortController(),muted:false,heardAt:Date.now(),busy:0};state('opening');
    try{
      t.ctx=new AudioContext({latencyHint:'interactive'});t.ctx.resume().catch(()=>{});t.out=speaker(t);
      const mode=await api.talk('arm');if(s!==t)return;t.mode=mode.mode;t.why=mode.reason||'';
      // The line to Gemini and the microphone open side by side.
      const linked=t.mode==='gemini'?live(t):null;linked?.catch(()=>{});
      const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
      if(s!==t){stream.getTracks().forEach(x=>x.stop());return;}t.stream=stream;
      // What is said before the line is open is kept, and sent as soon as it is.
      const hold=[],hear=f=>{if(t.lead){hold.push(...t.lead());t.lead=null;}hold.push(f);if(t.feed)for(const x of hold.splice(0))t.feed?.(x);};
      const capture=captureMicrophone(stream,t.ctx,t.stop.signal,f=>{if(s===t&&!t.muted){on.level(f.level);hear(f);}},()=>{if(s===t)end('microphone');});capture.catch(()=>{});
      if(linked&&!await linked){if(s!==t)return;t.mode='local';await api.talk('arm').catch(()=>{});}
      if(s!==t)return;if(t.mode==='local')local(t);
      await capture;
      if(s!==t)return;state('listening',{mode:t.mode,reason:t.why});
      t.watch=setInterval(()=>{if(s!==t)return;if(t.mode==='local')void api.talk('keep');if(t.out.busy||t.busy)alive(t);else if(Date.now()-t.heardAt>QUIET)end('quiet');},5000);
    }catch(error){if(s===t)end(error.name==='NotAllowedError'?'permission':'microphone');}
  }

  async function live(t){
    let ready,settled=false;const opened=new Promise(ok=>{ready=v=>{if(!settled){settled=true;ok(v);}};});
    let turnDone=true;t.idle=()=>{if(turnDone&&s===t){on.duck(false);state('listening',{mode:'gemini'});}};
    // The written words come faster than the voice; they are shown when they are heard.
    const cancelled=new Set(),waits=new Set(),later=(fn,early=0)=>{const w=setTimeout(()=>{waits.delete(w);if(s===t)fn();},Math.max(0,t.out.lead()-early)*1000);waits.add(w);};t.unsay=()=>{waits.forEach(clearTimeout);waits.clear();};
    t.off=api.onTalk(async e=>{
      if(s!==t)return;
      if(e.type==='ready')return ready(true);
      if(e.type==='closed'){t.why=e.reason;if(!settled)return ready(false);
        // The free allowance ended in mid-talk: go on with the voice of this computer.
        t.out.stop();t.off?.();t.off=null;if(['limit','credit','cap','offline','service'].includes(e.reason)){t.mode='local';t.feed=null;on.duck(false);await api.talk('arm').catch(()=>{});if(s!==t)return;local(t);return state('listening',{mode:'local',reason:e.reason,detail:e.detail});}
        return end(e.reason,e.detail);}
      if(e.type==='audio'){turnDone=false;alive(t);on.duck(true);state('speaking');t.out.pcm(e.pcm,e.rate);}
      else if(e.type==='heard'){alive(t);on.duck(true);on.heard(e.text);}
      else if(e.type==='said')later(()=>on.said(e.text),.5);
      else if(e.type==='interrupted'){t.out.stop();t.unsay();turnDone=true;on.cut();state('listening',{mode:'gemini'});}
      else if(e.type==='turn'){turnDone=true;later(()=>on.turn());if(!t.out.busy)t.idle();}
      else if(e.type==='untool')for(const id of e.ids)cancelled.add(id);
      else if(e.type==='tool'){t.busy++;state('thinking');let response;try{response=await run(e.step);}catch(error){response={ok:false,error:String(error.message||error).slice(0,200)};}t.busy--;if(s===t&&!cancelled.has(e.id))void api.talk('result',{id:e.id,name:e.name,response});}
    });
    const r=await api.talk('start',{history:history(),now:now()}).catch(()=>({ok:false,reason:'service'}));if(s!==t)return false;
    if(!r.ok){t.why=r.reason;t.off();t.off=null;return false;}
    if(!await opened){t.off?.();t.off=null;return false;}
    t.feed=({pcm})=>api.talkAudio(pcm);return true;
  }

  function local(t){
    let serial=0,turn=null,chain=Promise.resolve();
    const stopTalking=()=>{serial++;turn?.abort();t.out.stop();};
    t.idle=()=>{if(s===t&&!t.busy){on.duck(false);state('listening',{mode:'local'});}};
    const cutter=sentences({
      onStart(){alive(t);if(t.out.busy){stopTalking();on.cut();}on.duck(true);state('listening',{mode:'local'});},
      onEnd(frames){
        alive(t);if(!frames)return t.idle();const mine=++serial;turn?.abort();const stop=turn=new AbortController();t.busy++;state('thinking');
        chain=chain.catch(()=>{}).then(async()=>{
          if(mine!==serial||s!==t)return;
          // A word or two may be a goodbye: that is heard much sooner when it is expected.
          if(frames.length<=26&&on.goodbye){const word=await api.voiceTranscribe(waveform(frames,frames.length),language(),true,language()==='ar'?'سلام اقفل اسكت':'bye stop').catch(()=>'');if(mine!==serial||s!==t)return;if(on.goodbye(word))return;}
          const text=await api.voiceTranscribe(waveform(frames,frames.length),language(),false);if(!text||mine!==serial||s!==t)return;
          on.heard(text);on.heardAll();await answer(stop.signal,line=>say(line,()=>mine===serial&&s===t));
        }).catch(()=>{if(mine===serial&&s===t)on.failed();}).finally(()=>{t.busy--;if(s===t&&!t.busy&&!t.out.busy)t.idle();});
      }});
    // Sentences are read in the order in which they were written, and the talk counts as busy until the last one starts.
    let reading=Promise.resolve();
    function say(line,current){
      if(!on.aloud()||!line)return Promise.resolve();t.busy++;
      return reading=reading.then(()=>aloud(line,current)).catch(()=>{}).finally(()=>{t.busy--;if(s===t&&!t.busy&&!t.out.busy)t.idle();});
    }
    async function aloud(line,current){
      for(const piece of line.match(/[^.!؟?…]+[.!؟?…]*/g)||[]){
        if(!piece.trim())continue;const wav=await api.talk('speak',{text:piece,lang:/[\u0600-\u06ff]/.test(piece)?'ar':'en'}).catch(()=>null);if(!wav||!current())return;
        const b=await t.ctx.decodeAudioData(wav.buffer.slice(wav.byteOffset,wav.byteOffset+wav.byteLength));if(!current())return;on.duck(true);state('speaking');setTimeout(()=>{if(current())on.saying(piece);},t.out.lead()*1000);t.out.add(b);
      }
    }
    t.say=line=>{const mine=serial;return say(line,()=>mine===serial&&s===t);};
    t.feed=({pcm,level})=>cutter.push(pcm,level);t.cutter=cutter;
  }
  return {start,end,get on(){return Boolean(s);},get mode(){return s?.mode||'';},get muted(){return Boolean(s?.muted);},
    mute(v){if(!s)return;s.muted=v;s.cutter?.reset();state(v?'muted':'listening',{mode:s.mode});if(!v)alive(s);},
    /** Typed words join a conversation that Gemini is already in. */
    type(text){if(s?.mode!=='gemini')return false;alive(s);s.out.stop();s.unsay?.();state('thinking');void api.talk('text',text);return true;},
    say:line=>s?.say?.(line),hush(){s?.unsay?.();s?.out.stop();s?.idle?.();}};
}
