export function ducking(video){
 let normal,low,timer;
 function restore(){
  clearTimeout(timer);
  if(normal!==undefined&&Math.abs(video.volume-low)<0.001)video.volume=normal;
  normal=undefined;
 }
 return {restore,get active(){return normal!==undefined},lower(ms){
  if(normal===undefined||Math.abs(video.volume-low)>0.001){
   normal=video.volume;low=normal*0.32;video.volume=low;
  }
  clearTimeout(timer);timer=setTimeout(restore,ms);
 }};
}
/** The slider of the microphone: at 0 only a loud voice passes, at 100 nearly everything. */
export const floorOf=sensitivity=>10**((-20-0.45*Math.min(100,Math.max(0,sensitivity)))/20);
/** What leaves the microphone: without the low rumble, and only what is louder than the floor. */
async function gated(device,floor,level){
 const audio=new AudioContext();
 try{
  await audio.resume();await audio.audioWorklet.addModule(new URL('./gate.js',import.meta.url));
  const low=audio.createBiquadFilter(),gate=new AudioWorkletNode(audio,'party-gate',{outputChannelCount:[1]}),out=audio.createMediaStreamDestination();
  low.type='highpass';low.frequency.value=110;gate.port.postMessage(floor);gate.port.onmessage=({data})=>level(data);
  audio.createMediaStreamSource(device).connect(low).connect(gate).connect(out);
  return {stream:out.stream,floor:v=>gate.port.postMessage(v),close:()=>{gate.port.onmessage=null;audio.close()}};
 }catch(err){audio.close();throw err}
}
/** Volume of a player. Phones by Apple ignore the volume of a page, so there the sound goes through a mixer. */
export function loudness(el){
 let audio,gain,stream;
 return {set(v){
  el.volume=v;if(Math.abs(el.volume-v)<0.01||!el.srcObject)return;
  if(stream!==el.srcObject){audio??=new AudioContext();audio.resume();gain?.disconnect();gain=audio.createGain();stream=el.srcObject;audio.createMediaStreamSource(stream).connect(gain).connect(audio.destination);el.muted=true}
  gain.gain.value=v;
 },close(){if(audio){audio.close();audio=null;el.muted=false}}};
}
/** The call through the relay, for guests who are not on this network. */
export function relayCall(request){
 let audio,master,volume=1,processor,source,timer,serial=0,after=0;const queue=[],times=new Map();
 function stop(){serial++;clearTimeout(timer);queue.length=0;times.clear();if(processor){processor.port.onmessage=null;processor.disconnect();processor=null;}source?.disconnect();source=null;audio?.close();audio=null;}
 function play(frame){
  const pcm=new Int16Array(Uint8Array.from(atob(frame.pcm),c=>c.charCodeAt(0)).buffer),buffer=audio.createBuffer(1,3200,16000);
  buffer.copyToChannel(Float32Array.from(pcm,n=>n/32768),0);
  const node=audio.createBufferSource();node.buffer=buffer;node.connect(master);
  const at=Math.max(times.get(frame.number)||0,audio.currentTime+0.03);if(at-audio.currentTime>0.8)return;
  node.start(at);times.set(frame.number,at+0.2);
 }
 return {stop,volume(v){volume=v;if(master)master.gain.value=v},async start({stream,heard,failed}){
  stop();const mine=serial;audio=new AudioContext({sampleRate:16000});master=audio.createGain();master.gain.value=volume;master.connect(audio.destination);await audio.resume();
  if(stream){
   await audio.audioWorklet.addModule(new URL('./mic.js',import.meta.url));if(mine!==serial)return;
   processor=new AudioWorkletNode(audio,'party-mic');processor.port.onmessage=({data})=>{queue.push(btoa(String.fromCharCode(...new Uint8Array(data.buffer))));if(queue.length>3)queue.shift();};
   source=audio.createMediaStreamSource(stream);source.connect(processor);const silent=audio.createGain();silent.gain.value=0;processor.connect(silent).connect(audio.destination);
  }
  const loop=async()=>{
   try{const state=await request({op:'voice',blocks:queue.splice(0,3),after});if(mine!==serial)return;if(!Array.isArray(state.frames))throw Error();after=state.after;for(const f of state.frames)play(f);if(state.frames.length)heard();}
   catch{if(mine===serial){stop();failed();}return;}
   timer=setTimeout(loop,150);
  };void loop();
 }};
}
const MIC='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4"/><path class="off" d="M4 4l16 16"/></svg>',END='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15c5-5 11-5 16 0l-3 2-2.5-2.5h-5L7 17z"/></svg>';
/** Joins and leaves the call. Once inside, the microphone stays open until the person closes it. `move` opens the secure page. */
export function voiceControls(root,transport,video,{stage,move}={}){
 const el=document.createElement('div');el.className='voiceBar';
 el.innerHTML=`<div class="callIdle"><button type="button" class="callJoin">${MIC}<span>ادخل المكالمة</span></button><button type="button" class="callHear">اسمع بس</button></div>
 <div class="callLive" hidden><button type="button" class="callMic">${MIC}<span></span></button><button type="button" class="callEnd">${END}<span>اخرج من المكالمة</span></button><label><input type="checkbox" checked> وطّي صوت الفيلم وقت الكلام</label></div>
 <div class="callSound"><label><span>صوت الشات</span><input type="range" min="0" max="100" data-sound="chat"><b></b></label><label><span>صوت الفيديو</span><input type="range" min="0" max="100" data-sound="film"><b></b></label>
 <label class="callSense" hidden><span>حساسية المايك</span><input type="range" min="0" max="100" data-sound="mic"><b></b></label><div class="callMeter" hidden aria-hidden="true"><i></i><u></u></div><small hidden>الخط هو الحد: اللي تحته زي النَفَس مش بيوصل لحد. قلّل الحساسية لو لسه بيوصل، وزوّدها لو كلامك بيتقطع.</small></div>
 <div class="callMove" hidden><p>المتصفح بيفتح المايك على رابط مؤمّن بس. هيظهرلك تحذير إن الاتصال مش خاص، عشان الرابط طالع من كمبيوتر صاحب الغرفة مش من موقع. لو واثق فيه، دوس «خيارات متقدمة» وبعدها «متابعة».</p><button type="button" class="callGo">افتح الرابط المؤمّن</button></div><output></output>`;
 root.append(el);
 const find=s=>el.querySelector(s),note=find('output'),mic=find('.callMic'),auto=find('.callLive input'),duck=ducking(video),film=loudness(video);
 let kept={};try{kept=JSON.parse(localStorage.getItem('infinity.party.sound')||'{}')||{}}catch{}
 const sound={chat:Number.isFinite(kept.chat)?kept.chat:100,mic:Number.isFinite(kept.mic)?kept.mic:55,film:Math.round(video.volume*100)},slider=k=>find(`[data-sound=${k}]`);
 const pill=stage&&document.createElement('div');if(pill){pill.className='partyCall';pill.innerHTML=`<button type="button" class="callMic">${MIC}<span></span></button><button type="button" class="callEnd" aria-label="اخرج من المكالمة" title="اخرج من المكالمة">${END}</button>`;stage.append(pill);}
 let gate,device,inside=false,stream,open=false,blocked=false,serial=0,disposed=false;
 function level({level,open:through}){
  const m=find('.callMeter'),db=20*Math.log10(Math.max(level,1e-5));m.querySelector('i').style.width=Math.min(100,Math.max(0,(db+65)/0.45))+'%';m.classList.toggle('is-open',through&&open);pill?.querySelector('.callMic').classList.toggle('is-heard',through&&open);
 }
 function paint(){
  for(const k of ['chat','film','mic']){const i=slider(k);if(document.activeElement!==i||Number(i.value)!==sound[k])i.value=sound[k];i.nextElementSibling.textContent=sound[k]+'%';}
  find('.callMeter u').style.insetInlineStart=100-sound.mic+'%';
 }
 // Each person sets only what they hear themselves and what leaves their own microphone.
 function set(k,v){
  sound[k]=Math.round(Math.min(100,Math.max(0,v)));
  if(k==='chat')transport.volume(sound.chat/100);else if(k==='mic')gate?.floor(floorOf(sound.mic));else{duck.restore();if(video.muted&&sound.film)video.muted=false;film.set(sound.film/100);}
  try{localStorage.setItem('infinity.party.sound',JSON.stringify({chat:sound.chat,mic:sound.mic}))}catch{}paint();
 }
 for(const i of el.querySelectorAll('[data-sound]'))i.oninput=()=>set(i.dataset.sound,Number(i.value));
 const follow=()=>{if(duck.active)return;const v=Math.round(video.volume*100);if(!video.muted&&v!==sound.film){sound.film=v;paint()}};video.addEventListener('volumechange',follow);
 transport.volume(sound.chat/100);paint();
 function draw(){
  for(const s of ['.callSense','.callMeter','.callSound small'])find(s).hidden=!stream;
  find('.callIdle').hidden=inside;find('.callLive').hidden=!inside;if(pill)pill.querySelector('.callEnd').hidden=!inside;
  for(const b of [mic,pill?.querySelector('.callMic')]){if(!b)continue;b.setAttribute('aria-pressed',String(open));b.disabled=blocked;b.querySelector('span').textContent=blocked?'المشرف كتمك':!stream?'افتح المايك':open?'المايك مفتوح':'المايك مقفول';b.title=b.textContent;b.setAttribute('aria-label',b.title);if(!open)b.classList.remove('is-heard');}
 }
 function toggle(on){open=!!(on&&stream&&!blocked);for(const t of [...stream?.getAudioTracks()||[],...device?.getAudioTracks()||[]])t.enabled=open;draw();}
 function leave(text=''){serial++;transport.stop();gate?.close();gate=null;for(const s of [stream,device])s?.getTracks().forEach(t=>t.stop());stream=device=null;inside=open=false;duck.restore();note.textContent=text;draw();}
 async function join(speak){
  if(disposed)return;const asked=speak&&!blocked;
  if(asked&&!navigator.mediaDevices?.getUserMedia){if(move)find('.callMove').hidden=false;else note.textContent='المتصفح ده ما بيفتحش المايك. تقدر تسمع بس';return;}
  leave('بيدخل المكالمة…');const mine=serial;let got=null,through=null,text='';
  if(asked)try{await window.novaDesktop?.partyMic?.(true);got=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});through=await gated(got,floorOf(sound.mic),level);}
   catch{got?.getTracks().forEach(t=>t.stop());got=null;text='المايك مش متاح، راجع الإذن. إنت سامع المجموعة دلوقتي';}finally{await window.novaDesktop?.partyMic?.(false);}
  if(mine!==serial){through?.close();got?.getTracks().forEach(t=>t.stop());return;}
  gate=through;device=got;stream=through?.stream||null;if(device)device.getAudioTracks()[0].onended=()=>{if(mine===serial){stream=null;toggle(false);note.textContent='المايك اتفصل';}};
  inside=true;toggle(true);
  try{await transport.start({stream,heard:()=>{if(auto.checked)duck.lower(900);},failed:()=>leave('المكالمة اتقطعت. ادخل تاني')});if(mine===serial)note.textContent=text;}
  catch{if(mine===serial)leave('ما قدرناش ندخل المكالمة. جرّب تاني');}
 }
 const press=()=>stream?toggle(!open):join(true);
 find('.callJoin').onclick=()=>join(true);find('.callHear').onclick=()=>join(false);find('.callGo').onclick=()=>move?.();
 for(const b of [el,pill])if(b){b.querySelector('.callMic').onclick=press;b.querySelector('.callEnd').onclick=()=>leave();}
 auto.onchange=()=>{if(!auto.checked)duck.restore();};draw();
 return {restrict(value){value=!!value;if(blocked===value)return;blocked=value;toggle(false);},join,get inside(){return inside;},/** '' without a microphone, else whether others hear it. */get mic(){return stream&&!blocked?open?'on':'off':'';},press(){if(stream)toggle(!open);},dispose(){leave();disposed=true;video.removeEventListener('volumechange',follow);film.close();pill?.remove();el.remove();}};
}
