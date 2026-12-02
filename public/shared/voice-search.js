import {conversation} from './conversation.js';
function waveform(frames,end){
 const count=end*1600,out=new ArrayBuffer(44+2*count),v=new DataView(out);
 const tag=(off,s)=>[...s].forEach((c,i)=>v.setUint8(off+i,c.charCodeAt(0)));
 tag(0,'RIFF');v.setUint32(4,out.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,2*count,true);
 const samples=new Int16Array(out,44);for(let i=0;i<end;i++)samples.set(frames[i],i*1600);
 return out;
}
export function installVoiceSearch({input,button,selector,status,label,language,search}){
 const api=window.novaDesktop,key='azure.voiceLanguage.v1',options=[...selector.options].map(o=>o.value);
 const saved=localStorage.getItem(key);selector.value=options.includes(saved)?saved:options.includes(language())?language():'ar';
 selector.addEventListener('change',()=>localStorage.setItem(key,selector.value));
 let session=null,noteTimer=null;
 function note(s){clearTimeout(noteTimer);status.textContent=s?label(s):'';status.hidden=!s;}
 function state(s){selector.disabled=!!s;button.setAttribute('aria-pressed',String(!!s));button.ariaLabel=button.title=label(s==='listen'?'إنهاء التسجيل والبحث':s?'إلغاء تحويل الصوت':'بحث بالصوت');}
 function release(s){clearTimeout(s.timer);s.chat?.close();s.node?.disconnect();if(s.node)s.node.port.onmessage=null;s.stream?.getTracks().forEach(t=>t.stop());s.ctx?.close().catch(()=>{});}
 function cancel(){const s=session;session=null;if(s)release(s);api?.voiceCancel?.().catch(()=>{});state('');note('');}
 function finish(s,message){if(session!==s)return;session=null;release(s);state('');note(message);api?.voiceCancel?.().catch(()=>{});if(message)noteTimer=setTimeout(()=>note(''),6500);}
 function words(s,text){if(!text||s!==session)return;input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));}
 async function request(s,end,partial){
   const text=await api.voiceTranscribe(waveform(s.frames,end),s.lang,partial);
   if(s===session&&text){s.result={end,text};words(s,text);}
 }
 async function stop(s){
   if(s.done)return;s.done=true;release(s);state('busy');note('جاري البحث…');
   try{await s.busy?.catch(()=>{});if(session!==s)return;
     if(!s.last){finish(s,'لم أسمع كلامًا واضحًا. حاول مرة أخرى.');return;}
     const end=Math.min(s.frames.length,s.last+4);
     if(!s.result||s.result.end<s.last||s.lang==='ar')await request(s,end,false);
     if(session!==s)return;const heard=s.result?.text;finish(s,heard?'':'لم أسمع كلامًا واضحًا. حاول مرة أخرى.');input.focus();
   }catch(err){finish(s,/speech-cloud-key/.test(err.message)?'راجع اسم مورد Microsoft Speech والمفتاح':/speech-cloud-network/.test(err.message)?'تعذر الاتصال بخدمة الصوت':'تعذر تحويل الصوت إلى كتابة');}
 }
 button.addEventListener('click',async()=>{
   if(session){if(session.node&&!session.done)stop(session);else cancel();return;}
   if(!api?.voiceArm||!navigator.mediaDevices?.getUserMedia||!window.AudioContext){note('البحث الصوتي متاح في تطبيق ويندوز');return;}
   const s={lang:selector.value,frames:[],last:0,lastSent:0,noise:.003};session=s;state('opening');note('جاري فتح الميكروفون…');
   try{
     const armed=await api.voiceArm();if(s!==session)return;
     const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
     if(session!==s){stream.getTracks().forEach(t=>t.stop());return;}
     s.stream=stream;
     if(armed?.mode==='realtime'){state('listen');s.chat=conversation(stream,{offer:sdp=>api.voiceOffer(sdp,s.lang),search,note,end:msg=>finish(s,msg)});await s.chat.start();return;}
     s.ctx=new AudioContext();await s.ctx.audioWorklet.addModule('/shared/speech-pcm.js');if(session!==s)return;
     s.node=new AudioWorkletNode(s.ctx,'azure-speech-pcm',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});
     const src=s.ctx.createMediaStreamSource(stream),mute=s.ctx.createGain();mute.gain.value=0;src.connect(s.node).connect(mute).connect(s.ctx.destination);await s.ctx.resume();
     if(session!==s)return;state('listen');note('اتكلم، واضغط الميكروفون لإنهاء التسجيل');
     s.node.port.onmessage=({data})=>{
       if(s.done||session!==s)return;s.frames.push(data.pcm);const n=s.frames.length;
       if(data.level>Math.max(.004,Math.min(.025,s.noise*2.8)))s.last=n;else s.noise=.98*s.noise+.02*data.level;
       if(s.last&&n-s.last>=7||n>=280){stop(s);return;}
       if(!s.busy&&s.last>=7&&s.last-s.lastSent>=7&&(n-s.last>=3||s.last-s.lastSent>=18)){
         const end=Math.min(n,s.last+3);s.lastSent=s.last;s.busy=request(s,end,true).catch(()=>{}).finally(()=>{s.busy=null;});
       }
     };
     s.timer=setTimeout(()=>stop(s),28500);
   }catch(e){finish(s,s.chat?String(e.message||'تعذر الاتصال بخدمة المحادثة الصوتية').split('Error: ').at(-1):e.name==='NotAllowedError'?'اسمح للتطبيق باستخدام الميكروفون من إعدادات ويندوز':'تعذر تشغيل الميكروفون');}
 });
 input.addEventListener('input',ev=>{if(ev.isTrusted&&session)cancel();});
 document.addEventListener('keydown',ev=>{if(session&&ev.key==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();cancel();}},true);document.addEventListener('visibilitychange',()=>{if(document.hidden&&session)cancel();});window.addEventListener('azure:play',cancel);window.addEventListener('pagehide',cancel);state('');
}
