import {conversation} from './conversation.js';
import {captureMicrophone} from './microphone-capture.js';
export function waveform(frames,end){
 const count=end*1600,out=new ArrayBuffer(44+2*count),v=new DataView(out);
 const tag=(off,s)=>[...s].forEach((c,i)=>v.setUint8(off+i,c.charCodeAt(0)));
 tag(0,'RIFF');v.setUint32(4,out.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,2*count,true);
 const samples=new Int16Array(out,44);for(let i=0;i<end;i++)samples.set(frames[i],i*1600);
 return out;
}
export function followUp(previous,spoken){
 const value=spoken.trim().replace(/[.؟!?]+$/,'');if(!previous)return {query:value,more:false};
 if(/^(?:غيرهم|غيرها|اقتراحات تاني[هة]|هات (?:غيرهم|كمان)|كمان|more(?: like (?:those|these))?|other (?:options|suggestions))$/iu.test(value))return {query:previous,more:true};
 const replacement=/^(?:قصدي|أقصد|اقصد|i mean|actually i meant)\s+(.+)/iu.exec(value);if(replacement)return {query:replacement[1],more:false};
 if(/^(?:ويكون|وتكون|بس يكون|بس تكون|بلاش|من التسعين|قبل سنة|بعد سنة|مش عا[يو]ز|but |only |without |after |before )/iu.test(value))return {query:(previous+' '+value).slice(0,480),more:false};
 return {query:value,more:false};
}
export function installVoiceSearch({input,button,selector,status,label,language,search}){
 const api=window.novaDesktop,key='azure.voiceLanguage.v1',options=[...selector.options].map(o=>o.value);
 const saved=localStorage.getItem(key);selector.value=options.includes(saved)?saved:options.includes(language())?language():'ar';
 selector.addEventListener('change',()=>localStorage.setItem(key,selector.value));
 let session=null,noteTimer=null;
 function note(s){clearTimeout(noteTimer);status.textContent=s?label(s):'';status.hidden=!s;}
 function state(s){button.dataset.voiceState=s||'idle';selector.disabled=!!s;button.setAttribute('aria-pressed',String(!!s));button.ariaLabel=button.title=label(s==='listen'?'إنهاء التسجيل والبحث':s?'إلغاء تحويل الصوت':'بحث بالصوت');}
 function release(s){clearTimeout(s.timer);s.chat?.close();s.captureAbort.abort();s.stream?.getTracks().forEach(t=>t.stop());s.ctx?.close().catch(()=>{});}
 function cancel(){const s=session;session=null;if(s)release(s);api?.voiceCancel?.().catch(()=>{});state('');note('');}
 function finish(s,message){if(session!==s)return;session=null;release(s);state('');note(message);api?.voiceCancel?.().catch(()=>{});if(message)noteTimer=setTimeout(()=>note(''),6500);}
 function submit(s,turn,text,final){
   if(session!==s||!text||turn.seq<s.displayed)return;s.displayed=turn.seq;
   const next=followUp(s.lastQuery||'',text),gap=turn.began-(s.lastEnd??-1000);
   if(s.lastQuery&&gap>=0&&gap<=25&&next.query===text.trim().replace(/[.؟!?]+$/,'')&&!/^(?:هات|رشح|عاي[زس]|عاوز|وريني|ابحث|قصدي|اقصد|أقصد|find |show |suggest |search |recommend |i mean |actually )/iu.test(text.trim()))next.query=(s.lastQuery+' '+next.query).slice(0,480);
   if(final&&next.more&&search){const excluded=[...document.querySelectorAll('#globalResults .discovery-card strong')].map(n=>n.textContent);search(next.query,excluded).catch(()=>{});}
   else if(next.query!==input.value){input.value=next.query;input.dispatchEvent(new Event('input',{bubbles:true}));}
   if(final){s.lastQuery=next.query;s.lastEnd=turn.ended;}
 }
 function nextTurn(s){return {seq:++s.sequence,frames:[],last:0,sent:0};}
 function decode(s,turn,end,partial){
   if(!end||s.pending>=3&&partial)return;s.pending++;const bytes=waveform(turn.frames,end);
   s.chain=s.chain.catch(()=>{}).then(async()=>{
     if(session!==s||partial&&turn.finished)return;const text=await api.voiceTranscribe(bytes,s.lang,partial);
     if(text){turn.result={end,text};submit(s,turn,text,!partial);}
   }).catch(err=>{if(!partial&&session===s){s.failure=/speech-cloud-key/.test(err.message)?'راجع اسم مورد Microsoft Speech والمفتاح':'تعذر التعرف على الكلام';note(s.failure);}}).finally(()=>s.pending--);
 }
 function completeTurn(s){const turn=s.turn;if(!turn||turn.finished)return;turn.finished=true;
   if(turn.last>=2){const end=Math.min(turn.frames.length,turn.last+4);
     if(!turn.result||turn.result.end<turn.last||s.lang==='ar')decode(s,turn,end,false);else submit(s,turn,turn.result.text,true);
   }s.turn=nextTurn(s);
 }
 async function stop(s){if(s.done)return;s.done=true;release(s);state('busy');completeTurn(s);await s.chain;
   if(session===s){finish(s,s.lastQuery?'':s.failure||'لم أسمع كلامًا واضحًا. حاول مرة أخرى.');input.focus();}
 }
 button.addEventListener('click',async()=>{
   if(session){if(session.capturing&&!session.done)stop(session);else cancel();return;}
   if(!api?.voiceArm||!navigator.mediaDevices?.getUserMedia||!window.AudioContext){note('البحث الصوتي متاح في تطبيق ويندوز');return;}
   const s={captureAbort:new AbortController(),lang:selector.value,sequence:0,clock:0,displayed:0,lastQuery:'',chain:Promise.resolve(),pending:0,noise:.003};s.turn=nextTurn(s);session=s;state('opening');note('جاري فتح الميكروفون…');
   try{
     // Start a silent context during the click so a slow permission prompt does not consume the user gesture.
     try{s.ctx=new AudioContext({sinkId:{type:'none'},latencyHint:'interactive'});}
     catch{s.ctx=new AudioContext({latencyHint:'interactive'});}
     s.ctx.resume().catch(()=>{});
     const armed=await api.voiceArm();if(s!==session)return;
     const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
     if(session!==s){stream.getTracks().forEach(t=>t.stop());return;}
     s.stream=stream;
     if(armed?.mode==='realtime'){state('listen');note('جاري الاتصال بالمحادثة الصوتية المباشرة…');s.chat=conversation(stream,{offer:sdp=>api.voiceOffer(sdp,s.lang),search,note,end:msg=>finish(s,msg)});
       try{await s.chat.start();return;}catch(err){if(session!==s)return;s.chat.close();s.chat=null;s.fallback=String(err.message||'تعذر الاتصال').split('Error: ').at(-1);}
     }
     let silent=0;
     await captureMicrophone(stream,s.ctx,s.captureAbort.signal,data=>{
       if(s.done||session!==s)return;const turn=s.turn;s.clock++;turn.frames.push(data.pcm);
       const active=data.level>Math.max(.004,Math.min(.025,s.noise*2.8));if(active){turn.began??=s.clock;turn.ended=s.clock;turn.last=turn.frames.length;silent=0;}else{s.noise=.98*s.noise+.02*data.level;silent++;if(!turn.last&&turn.frames.length>4)turn.frames.shift();}
       const n=turn.frames.length;if(silent>=150){stop(s);return;}
       if(turn.last&&(n-turn.last>=7||n>=265)){completeTurn(s);return;}
       if(!s.pending&&turn.last>=7&&turn.last-turn.sent>=7&&(n-turn.last>=3||turn.last-turn.sent>=18)){turn.sent=turn.last;decode(s,turn,Math.min(n,turn.last+3),true);}
     },()=>{if(session===s)finish(s,'انقطع اتصال الميكروفون');});
     if(session!==s)return;
     s.capturing=true;state('listen');note(s.fallback?s.fallback+' · التعرّف المحلي شغّال':'اتكلم، وتقدر تكمل طلبك لحد ما تضغط الميكروفون تاني');
     s.timer=setTimeout(()=>stop(s),120000);
   }catch(e){finish(s,s.chat?String(e.message||'تعذر الاتصال بخدمة المحادثة الصوتية').split('Error: ').at(-1):e.name==='NotAllowedError'?'اسمح للتطبيق باستخدام الميكروفون من إعدادات ويندوز':'تعذر تشغيل الميكروفون');}
 });
 input.addEventListener('input',ev=>{if(ev.isTrusted&&session)cancel();});
 document.addEventListener('keydown',ev=>{if(session&&ev.key==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();cancel();}},true);document.addEventListener('visibilitychange',()=>{if(document.hidden&&session)cancel();});window.addEventListener('azure:play',cancel);window.addEventListener('pagehide',cancel);state('');
}
