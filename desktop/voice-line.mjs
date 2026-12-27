/** The spoken side of the assistant. It lives beside the window, away from the library, so that no search can break a sentence. */
import {liveSession} from './gemini-live.mjs';
import {callStep} from './assistant-chat.mjs';
import {windowsVoice} from './windows-voice.mjs';
export const HELLOS={ar:['أيوه، سامعك.','أيوه، معاك.','اتفضل.','نعم.'],en:['Yes?','I am here.','Go ahead.']};
export function voiceLine(api,{session=liveSession,reader=windowsVoice(),shelf=null}={}){
  /** Short greetings in the assistant's own voice, asked for once and kept on this computer: calling its name is then answered at once. */
  let making=null;const kept=new Map();
  async function record(ready,words){
    const got=[];let line=null,n=0,sound=[];
    await new Promise(done=>{
      const stop=setTimeout(done,45000),end=()=>{clearTimeout(stop);done();},next=()=>{sound=[];if(n>=words.length)return end();line.text('«'+words[n]+'»');};
      line=session({...ready,tools:[],rules:'You record short answers of an assistant to its name. Say only the words between « and », once, in a calm, warm and natural voice, never acted; Arabic words in Egyptian Arabic. Never add a word.',emit:e=>{
        if(e.type==='ready')next();else if(e.type==='audio')sound.push(Buffer.from(e.pcm));
        else if(e.type==='turn'){const pcm=Buffer.concat(sound);if(pcm.length>9000&&pcm.length<24000*2*3.2)got.push({text:words[n],pcm});n++;next();}
        else if(e.type==='closed'){Promise.resolve(api.ended(e.used,e.reason,true)).catch(()=>{});end();}
      }});
    });
    line?.close();return got;
  }
  async function hello(lang='ar'){
    const mode=await api.mode();
    if(mode.mode!=='gemini'){const key='windows-'+(mode.speaker||'')+lang;if(!kept.has(key)){const rows=[];for(const text of HELLOS[lang==='ar'?'ar':'en'].slice(0,3)){const wav=await reader.speak(text,lang==='ar'?'ar':'en',mode.speaker).catch(()=>null);if(wav)rows.push({text,pcm:new Uint8Array(wav),wav:true});}if(rows.length)kept.set(key,rows);}return kept.get(key)||[];}
    if(!shelf)return [];
    const words=HELLOS[lang==='ar'?'ar':'en'],key=mode.speaker+'-calm-'+(lang==='ar'?'ar':'en');if(!kept.has(key)){const old=await shelf.read(key);if(old?.length)kept.set(key,old);}
    if(!kept.has(key)&&!making)making=(async()=>{const got=await record(await api.prepare({}),words);if(got.length>=2){kept.set(key,got);await shelf.write(key,got);}})().catch(()=>{}).finally(()=>{setTimeout(()=>{making=null;},600000).unref?.();});
    return (kept.get(key)||[]).map(x=>({text:x.text,pcm:new Uint8Array(x.pcm)}));
  }
  return {hello,
    mode:()=>api.mode(),called:()=>api.called(),
    async start(about,emit){
      const ready=await api.prepare(about);let opened=false;
      return session({...ready,emit:e=>{
        if(e.type==='ready')opened=true;
        if(e.type==='closed')Promise.resolve(api.ended(e.used,e.reason,opened)).catch(()=>{});
        emit(e.type==='tool'?{...e,step:callStep(e.name,e.args)}:e);
      }});
    },
    speak:async(text,lang)=>reader.speak(text,lang,(await api.mode().catch(()=>null))?.speaker),close:()=>reader.close()
  };
}
