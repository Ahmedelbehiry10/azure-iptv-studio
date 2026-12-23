/** The spoken side of the assistant. It lives beside the window, away from the library, so that no search can break a sentence. */
import {liveSession} from './gemini-live.mjs';
import {callStep} from './assistant-chat.mjs';
import {windowsVoice} from './windows-voice.mjs';
export function voiceLine(api,{session=liveSession,reader=windowsVoice()}={}){
  return {
    mode:()=>api.mode(),called:()=>api.called(),
    async start(about,emit){
      const ready=await api.prepare(about);let opened=false;
      return session({...ready,emit:e=>{
        if(e.type==='ready')opened=true;
        if(e.type==='closed')Promise.resolve(api.ended(e.used,e.reason,opened)).catch(()=>{});
        emit(e.type==='tool'?{...e,step:callStep(e.name,e.args)}:e);
      }});
    },
    speak:(text,lang)=>reader.speak(text,lang),close:()=>reader.close()
  };
}
