// A conversation over an open microphone. With Gemini it listens and speaks at once; without it, the speech is
// recognised on this computer, answered as typed words are, and read aloud by a Windows voice.
import {captureMicrophone,openMicrophone} from './microphone-capture.js';
import {speechScript,bargeIn} from './speech-script.js';
import {waveform} from './voice-search.js';
export const QUIET=120000;
// These do not take the screen away from what is being said, so they need not wait for it.
const AT_ONCE=['find','show','recent','matches','end','player','favorite','setting'];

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

/** A phone holds its loudspeaker beside its microphone, and nothing there takes the one out of the other. While it talks, it sends
 *  silence: its own words would count as an interruption. Somebody who is clearly louder than it is heard, from the first word on. */
export function openEar({send,busy,cut,clock=Date.now}){
  let own=0,over=0,since=0,quietAt=0;const kept=[];
  return (pcm,level)=>{
    const talks=busy(),now=clock();
    if(talks){if(!since){since=now;own=over=0;kept.length=0;}}
    else if(since){since=0;quietAt=now+250;kept.splice(0,kept.length-1);}
    if(!talks&&quietAt<=now){
      // Somebody who answers the moment it falls silent is already speaking: the first word is not lost.
      if(kept.length){const first=kept.splice(0);if(first.at(-1).level>.018)for(const f of first)send(f.pcm);}
      return void send(pcm);
    }
    kept.push({pcm,level});if(kept.length>6)kept.shift();
    const loud=level>Math.max(.03,own*2.2);if(loud&&now-since>500)over++;else{over=0;own=Math.max(own*.97,level);}
    if(talks&&over>=3){for(const f of kept.splice(0))send(f.pcm);over=since=quietAt=0;cut();return;}
    send(new Uint8Array(pcm.byteLength));
  };
}

export function talker({api,language,history,now,answer,run,on}){
  let s=null;
  const state=(name,extra)=>on.state(name,extra);
  function alive(t){t.heardAt=Date.now();}
  /** Plays pieces of sound one after the other, can hold its breath, and can fall silent at once. */
  function speaker(t){
    const ctx=t.voice,playing=new Set(),volume=ctx.createGain();volume.connect(ctx.destination);let at=0,total=0,spare=.16,first=true;
    const loud=(v,secs)=>{const now=ctx.currentTime;volume.gain.cancelScheduledValues(now);volume.gain.setTargetAtTime(v,now,secs);};
    const lead=()=>playing.size?Math.max(0,at-ctx.currentTime):0;
    function add(buffer){const n=ctx.createBufferSource();n.buffer=buffer;n.connect(volume);
      // Sound comes over the network in uneven steps. A little is kept in hand, and more once it has run dry.
      if(at<ctx.currentTime+.01){if(!first)spare=Math.min(.6,spare+.12);first=false;at=ctx.currentTime+spare;}
      n.start(at);at+=buffer.duration;total+=buffer.duration;playing.add(n);n.onended=()=>playing.delete(n);return buffer.duration;}
    return {add,pcm(bytes,rate){const count=bytes.byteLength>>1;if(!count)return 0;const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),b=ctx.createBuffer(1,count,rate),out=b.getChannelData(0);for(let i=0;i<count;i++)out[i]=v.getInt16(i*2,true)/32768;return add(b);},
      /** Quieter while somebody may be speaking; silent, with nothing lost, while that is being made sure of. */
      dip(){loud(.22,.05);},hold(){ctx.suspend().catch(()=>{});},go(){loud(1,.08);ctx.resume().catch(()=>{});},
      stop(){for(const n of playing){n.onended=null;try{n.stop();}catch{}}playing.clear();at=total=0;first=true;loud(1,.01);ctx.resume().catch(()=>{});},
      /** Seconds of sound given so far, and heard so far. */
      get total(){return total;},get played(){return Math.max(0,total-lead());},get busy(){return playing.size>0;}};
  }
  let pace=14;
  /** What the voice has reached is told to the screen, and what waits for it happens then. */
  function follow(t){
    t.due=[];let told=-1;
    t.script=null;t.write=()=>{if(!t.script){t.script=speechScript(pace);told=-1;}return t.script;};
    /** Does something once everything said so far has been heard. When the talk is cut, `drop` is done in its place. */
    t.after=(go,drop=go)=>{if(!t.script||t.out.played>=t.out.total-.05)return void go();t.due.push({at:t.out.total,go,drop});};
    t.heardSoFar=()=>t.script?t.script.text.slice(0,t.script.at(t.out.played)):'';
    t.silence=()=>{const words=t.heardSoFar();t.out.stop();t.script=null;t.held=0;for(const d of t.due.splice(0))d.drop();return words;};
    t.clock=setInterval(()=>{
      if(s!==t)return;
      if(t.held&&Date.now()-t.held>2600){t.held=0;t.out.go();}
      if(!t.script)return;const at=t.script.at(t.out.played);if(at!==told){told=at;on.spoken(t.script.text,at);}
      while(t.due.length&&t.script&&(t.out.played>=t.due[0].at-.05||!t.out.busy))t.due.shift().go();
      if(t.script&&!t.out.busy&&!t.due.length&&t.done()){on.spoken(t.script.text,t.script.text.length);pace=t.script.end();t.script=null;t.out.stop();t.idle();}
    },60);
  }
  function release(t){t.lead?.();clearInterval(t.watch);clearInterval(t.clock);t.stop.abort();t.off?.();t.out?.stop();t.due?.splice(0).forEach(d=>d.drop());t.stream?.getTracks().forEach(x=>x.stop());t.ctx?.close().catch(()=>{});t.voice?.close().catch(()=>{});}
  function end(reason='',detail=''){const t=s;if(!t)return;s=null;release(t);api.talk('stop').catch(()=>{});on.duck(false);state('asleep',{reason,detail});}

  /** `lead` gives the frames that were heard before this microphone opened. */
  async function start(lead=null){
    if(s)return void lead?.();
    if(!api?.talk||!navigator.mediaDevices?.getUserMedia)return void lead?.(),state('asleep',{reason:'desktop'});
    const t=s={lead,stop:new AbortController(),muted:false,heardAt:Date.now(),busy:0};state('opening');if(on.film?.()){t.lowered=Date.now();on.duck(true);}
    try{
      t.ctx=new AudioContext({latencyHint:'interactive'});t.ctx.resume().catch(()=>{});t.voice=new AudioContext({latencyHint:'playback'});t.voice.resume().catch(()=>{});t.out=speaker(t);follow(t);
      const mode=await api.talk('arm');if(s!==t)return;t.mode=mode.mode;t.why=mode.reason||'';
      // The line to Gemini and the microphone open side by side.
      const linked=t.mode==='gemini'?live(t):null;linked?.catch(()=>{});
      const stream=await openMicrophone();
      if(s!==t){stream.getTracks().forEach(x=>x.stop());return;}t.stream=stream;
      // What is said before the line is open is kept, and sent as soon as it is.
      const hold=[],hear=f=>{if(t.lead){hold.push(...t.lead());t.lead=null;}hold.push(f);if(t.feed)for(const x of hold.splice(0))t.feed?.(x);};
      const capture=captureMicrophone(stream,t.ctx,t.stop.signal,f=>{if(s===t&&!t.muted){on.level(f.level);hear(f);}},()=>{if(s===t)end('microphone');});capture.catch(()=>{});
      if(linked&&!await linked){if(s!==t)return;t.mode='local';await api.talk('arm').catch(()=>{});}
      if(s!==t)return;if(t.mode==='local')local(t);
      await capture;
      if(s!==t)return;state('listening',{mode:t.mode,reason:t.why});
      t.watch=setInterval(()=>{if(s!==t)return;if(t.mode==='local')void api.talk('keep');if(t.out.busy||t.busy)alive(t);else if(Date.now()-t.heardAt>QUIET)end('quiet');else if(!t.script&&Date.now()-t.heardAt>6000)on.duck(false);},5000);
    }catch(error){if(s===t)end(error.name==='NotAllowedError'?'permission':'microphone');}
  }

  /** The film goes down at the first sound of a person in it, and comes back when nothing was said after all. */
  function lower(t,voice,film){
    if(film&&voice&&!t.lowered){t.lowered=Date.now();on.duck(true);}
    else if(t.lowered&&!voice&&Date.now()-Math.max(t.lowered,t.heardAt)>5000&&!t.script&&!t.busy){t.lowered=0;on.duck(false);}
  }
  async function live(t){
    let ready,settled=false;const opened=new Promise(ok=>{ready=v=>{if(!settled){settled=true;ok(v);}};});
    // turnDone: the service has nothing more to send. dropping: the rest of an answer that was cut is still on its way.
    let turnDone=true,dropping=false,wasCut=false,cutAt=0,voiceAt=0,sure=false;let falseHolds=0;const cancelled=new Set(),calls=new Set(),barge=bargeIn();
    t.done=()=>turnDone;t.idle=()=>{if(s!==t)return;barge.reset();on.turn();t.lowered=0;on.duck(false);state('listening',{mode:'gemini'});};
    /** The person speaks: silence at once, and nothing of the old answer is heard or done any more. */
    t.cut=(tell=true)=>{const speaking=Boolean(t.script);cutAt=Date.now();dropping=!turnDone;wasCut=true;sure=false;barge.reset();const words=t.silence();if(speaking&&tell)on.cut(words);if(s===t)state('listening',{mode:'gemini'});};
    t.off=api.onTalk(async e=>{
      if(s!==t)return;
      if(e.type==='ready')return ready(true);
      if(e.type==='closed'){t.why=e.reason;if(!settled)return ready(false);
        // The free allowance ended in mid-talk: go on with the voice of this computer.
        t.silence();t.off?.();t.off=null;if(['limit','credit','cap','offline','service'].includes(e.reason)){t.mode='local';t.feed=null;on.duck(false);await api.talk('arm').catch(()=>{});if(s!==t)return;local(t);return state('listening',{mode:'local',reason:e.reason,detail:e.detail});}
        return end(e.reason,e.detail);}
      if(e.type==='audio'){if(dropping)return;if(!t.script)barge.reset();turnDone=false;wasCut=false;alive(t);on.duck(true);state('speaking');t.write().sound(t.out.pcm(e.pcm,e.rate));}
      else if(e.type==='said'){if(!dropping){turnDone=false;wasCut=false;t.write().words(e.text);}}
      else if(e.type==='heard'){
        alive(t);falseHolds=0;
        // The written form of the question may come after the answer has begun. That is no interruption.
        const late=t.script&&!sure&&Date.now()-voiceAt>2500&&t.out.played<2.5;if(t.script&&!late)t.cut();on.duck(true);on.heard(e.text,Boolean(late));
      }
      else if(e.type==='interrupted'){turnDone=true;if(t.script)t.cut();else state('listening',{mode:'gemini'});dropping=false;wasCut=true;cutAt=Date.now();}
      else if(e.type==='turn'){turnDone=true;dropping=false;t.script?.end();if(!t.script&&!wasCut)t.idle();wasCut=false;}
      else if(e.type==='untool')for(const id of e.ids)cancelled.add(id);
      else if(e.type==='tool'){
        // A call that comes again after the line was renewed is not done again.
        if(e.id){if(calls.has(e.id))return;calls.add(e.id);}
        const announced=Boolean(t.script?.text.trim()),asked=Date.now(),step=e.step,not={ok:false,error:'The person spoke before this was done, so it was not done.'};t.busy++;
        const work=async()=>{if(s!==t||cancelled.has(e.id))return null;if(!t.out.busy)state('thinking');try{return await run(step,undefined,fn=>t.after(fn));}catch(error){return {ok:false,error:String(error.message||error).slice(0,200)};}};
        let response=dropping&&!['find','recent','matches'].includes(step.tool)&&!(step.tool==='standings'&&step.view==='read')?not:AT_ONCE.includes(step.tool)||step.tool==='standings'&&step.view==='read'?await work():await new Promise(ok=>t.after(()=>ok(work()),()=>ok(not)));t.busy--;
        // After an interruption the service may take the call back; an answer to it would only make it speak again.
        if(cutAt>=asked)await new Promise(ok=>setTimeout(ok,400));
        if(s!==t||!response||cancelled.has(e.id))return;if(announced&&response.ok&&step.tool!=='show')response={...response,already_said:'What you said before this call has been heard. Do not say it again.'};
        void api.talk('result',{id:e.id,name:e.name,response});
      }
    });
    const r=await api.talk('start',{history:history(),now:now(),...(on.hints?.()||{})}).catch(()=>({ok:false,reason:'service'}));if(s!==t)return false;
    if(!r.ok){t.why=r.reason;t.off();t.off=null;return false;}
    if(!await opened){t.off?.();t.off=null;return false;}
    const near=openEar({send:api.talkAudio,busy:()=>t.out.busy&&!t.held,cut:()=>t.cut()});
    t.feed=({pcm,level,voice,film})=>{
      if(on.beside)return near(pcm,level),lower(t,voice,film);
      api.talkAudio(pcm);lower(t,voice,film);if(!t.script||!t.out.busy&&!t.held)return;
      // It speaks lower at the first sound of a voice, waits when it goes on, and stops when words were heard. If none were, it goes on where it was.
      const now=barge.push(level);if(now)voiceAt=Date.now();
      if(now==='maybe'){t.held=Date.now();t.out.dip();}
      else if(now==='sure'&&falseHolds<2&&(film?voice:!on.film?.())){sure=true;falseHolds++;t.held=Date.now();t.out.hold();}
      else if(now==='over'&&t.held&&!sure){t.held=0;t.out.go();}
      if(!t.held)sure=false;
    };return true;
  }

  function local(t){
    let serial=0,turn=null,chain=Promise.resolve();
    const stopTalking=()=>{serial++;turn?.abort();return t.silence();};t.done=()=>!t.busy;t.cut=(tell=true)=>{const speaking=Boolean(t.script),words=stopTalking();if(speaking&&tell)on.cut(words);t.idle();};
    t.idle=()=>{if(s===t&&!t.busy){t.lowered=0;on.duck(false);state('listening',{mode:'local'});}};
    const cutter=sentences({
      onStart(){alive(t);if(t.script)on.cut(stopTalking());on.duck(true);state('listening',{mode:'local'});},
      onEnd(frames){
        alive(t);if(!frames)return t.idle();const mine=++serial;turn?.abort();const stop=turn=new AbortController();t.busy++;state('thinking');
        chain=chain.catch(()=>{}).then(async()=>{
          if(mine!==serial||s!==t)return;
          // A word or two may be a goodbye: that is heard much sooner when it is expected.
          if(frames.length<=26&&on.goodbye){const word=await api.voiceTranscribe(waveform(frames,frames.length),language(),true,language()==='ar'?'سلام اقفل اسكت':'bye stop').catch(()=>'');if(mine!==serial||s!==t)return;if(on.goodbye(word))return;}
          const text=await api.voiceTranscribe(waveform(frames,frames.length),language(),false);if(!text||mine!==serial||s!==t)return;
          on.heard(text);on.heardAll();await answer(stop.signal,line=>say(line,()=>mine===serial&&s===t));
        }).catch(()=>{if(mine===serial&&s===t)on.failed();}).finally(()=>{t.busy--;if(s===t&&!t.busy&&!t.script)t.idle();});
      }});
    // Sentences are read in the order in which they were written, and the talk counts as busy until the last one starts.
    let reading=Promise.resolve();
    function say(line,current){
      if(!on.aloud()||!line)return Promise.resolve();t.busy++;
      return reading=reading.then(()=>aloud(line,current)).catch(()=>{}).finally(()=>{t.busy--;if(s===t&&!t.busy&&!t.script)t.idle();});
    }
    async function aloud(line,current){
      for(const piece of line.match(/[^.!؟?…]+[.!؟?…]*/g)||[]){
        if(!piece.trim())continue;const wav=await api.talk('speak',{text:piece,lang:/[\u0600-\u06ff]/.test(piece)?'ar':'en'}).catch(()=>null);if(!current())return;if(!wav){on.spoken(line,line.length);return;}
        const b=await t.voice.decodeAudioData(wav.buffer.slice(wav.byteOffset,wav.byteOffset+wav.byteLength));if(!current())return;on.duck(true);state('speaking');const script=t.write();script.piece((script.text&&!/\s$/.test(script.text)?' ':'')+piece,t.out.add(b));
      }
    }
    t.spokenAll=()=>reading;t.say=line=>{const mine=serial;return say(line,()=>mine===serial&&s===t);};
    t.feed=({pcm,level,voice,film})=>{lower(t,voice,film);cutter.push(pcm,level);};t.cutter=cutter;
  }
  return {start,end,get on(){return Boolean(s);},get mode(){return s?.mode||'';},get muted(){return Boolean(s?.muted);},
    mute(v){if(!s)return;s.muted=v;s.cutter?.reset();state(v?'muted':'listening',{mode:s.mode});if(!v)alive(s);},
    /** Typed words join a conversation that Gemini is already in. */
    type(text){if(s?.mode!=='gemini')return false;alive(s);s.cut?.(false);state('thinking');void api.talk('text',text);return true;},
    say:line=>s?.say?.(line),hush(){s?.cut?.();},
    /** Waits until what is being said has been heard. Says no when it was cut short. */
    async heard(signal){await s?.spokenAll?.();const t=s;if(!t||signal?.aborted)return !signal?.aborted;return new Promise(ok=>t.after(()=>ok(!signal?.aborted),()=>ok(false)));}};
}
