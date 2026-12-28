/** Lowers the film while somebody speaks and brings it back. One for each player, since two of them would each keep the lowered volume of the other. */
const ducks=new WeakMap();
export function ducking(video){
 if(ducks.has(video))return ducks.get(video);
 let normal,low,timer;const holds=new Map(),moved=()=>Math.abs(video.volume-low)>0.001;
 function restore(){
  clearTimeout(timer);holds.clear();
  if(normal!==undefined&&!moved())video.volume=normal;
  normal=undefined;
 }
 function settle(){
  clearTimeout(timer);const now=performance.now();for(const [part,end] of holds)if(end<=now)holds.delete(part);
  if(!holds.size)return restore();
  low=normal*Math.min(...holds.keys());video.volume=low;timer=setTimeout(()=>moved()?restore():settle(),Math.min(...holds.values())-now+1);
 }
 const duck={restore,get active(){return normal!==undefined},lower(ms,part=0.32){
  if(normal===undefined||moved()){holds.clear();normal=video.volume;}
  holds.set(part,Math.max(holds.get(part)||0,performance.now()+ms));settle();
 }};
 ducks.set(video,duck);return duck;
}
/** The slider of the microphone: at 0 only a loud voice passes, at 100 nearly everything. */
export const floorOf=sensitivity=>10**((-20-0.45*Math.min(100,Math.max(0,sensitivity)))/20);
/** What counts as speaking when nobody set a limit, so an open microphone in a quiet room does not lower the film. */
const TALK=0.012;
/** How loud one piece of the relayed call is, from 0 to 1. */
export function loudOf(pcm){let sum=0;for(const n of pcm)sum+=n*n;return Math.sqrt(sum/(pcm.length||1))/32768;}
/** What leaves the microphone: without the low rumble, and only what is louder than the floor. A floor of 0 lets everything through. */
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
export function relayCall(request,{beside=false,skip=()=>false}={}){
 let audio,master,volume=1,processor,source,timer,serial=0,after=0;const queue=[],people=new Map(),got=new Set();
 function stop(){serial++;clearInterval(timer);queue.length=0;people.clear();got.clear();after=0;if(processor){processor.port.onmessage=null;processor.disconnect();processor=null;}source?.disconnect();source=null;audio?.close();audio=null;}
 function play(frame){
  const pcm=new Int16Array(Uint8Array.from(atob(frame.pcm),c=>c.charCodeAt(0)).buffer),talks=loudOf(pcm)>TALK,buffer=audio.createBuffer(1,3200,16000);
  buffer.copyToChannel(Float32Array.from(pcm,n=>n/32768),0);
  const node=audio.createBufferSource();node.buffer=buffer;node.connect(master);
  // The pieces come unevenly over the internet. Each voice waits a little before it begins, and longer when it ran dry, so no word is cut.
  let p=people.get(frame.number);if(!p)people.set(frame.number,p={next:0,wait:0.24});const now=audio.currentTime;
  if(p.next<now+0.01){if(p.next&&now-p.next<0.15)p.wait=Math.min(0.7,p.wait+0.1);p.next=now+p.wait;}
  if(p.next-now>1.4)return talks;
  node.start(p.next);p.next+=0.2;return talks;
 }
 return {stop,volume(v){volume=v;if(master)master.gain.value=v},async start({stream,heard,failed}){
  stop();const mine=serial;audio=new AudioContext({sampleRate:16000});master=audio.createGain();master.gain.value=volume;master.connect(audio.destination);await audio.resume();
  if(stream){
   await audio.audioWorklet.addModule(new URL('./mic.js',import.meta.url));if(mine!==serial)return;
   processor=new AudioWorkletNode(audio,'party-mic');processor.port.onmessage=({data})=>{queue.push(btoa(String.fromCharCode(...new Uint8Array(data.buffer))));if(queue.length>4)queue.shift();};
   source=audio.createMediaStreamSource(stream);source.connect(processor);const silent=audio.createGain();silent.gain.value=0;processor.connect(silent).connect(audio.destination);
  }
  // A question does not wait for the answer of the one before it, so a slow line makes the voice late and not broken.
  let asked=0,open=0,good=performance.now();
  timer=setInterval(async()=>{
   if(open>=5||!queue.length&&performance.now()-asked<170)return;open++;asked=performance.now();
   try{
    const state=await request({op:'voice',blocks:queue.splice(0,3),after,...(beside?{beside}:{})});if(mine!==serial)return;if(!Array.isArray(state.frames))throw Error();
    good=performance.now();after=Math.max(after,state.after);const fresh=state.frames.filter(f=>!got.has(f.seq)&&!skip(f.number));
    let talks=false;for(const f of fresh){got.add(f.seq);talks=play(f)||talks;}if(got.size>400)for(const s of got){got.delete(s);if(got.size<=200)break;}if(talks)heard();
   }catch{if(mine===serial&&performance.now()-good>12000){stop();failed();}}
   finally{open--;}
  },50);
 }};
}
const MIC='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4"/><path class="off" d="M4 4l16 16"/></svg>',END='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.500c-3.300 0-6.400 1-8.700 2.800-.7.5-.8 1.400-.3 2.100l1.500 2.200c.4.6 1.200.8 1.900.4l2.200-1.200c.5-.3.8-.8.8-1.300v-1.400a11 11 0 0 1 5.200 0v1.400c0 .5.3 1 .8 1.300l2.200 1.200c.7.4 1.500.2 1.900-.4l1.500-2.200c.5-.7.4-1.600-.3-2.100-2.300-1.800-5.400-2.800-8.700-2.800z"/></svg>';
const own=d=>`<svg class="of" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`,TALKING=own('M8.500 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c.4-3.300 2.600-5 5.500-5s5.100 1.700 5.500 5M16.500 7.500a5 5 0 0 1 0 6M19 5a8.500 8.500 0 0 1 0 11'),FILM=own('M5 5h14a1.500 1.500 0 0 1 1.500 1.500v11A1.500 1.500 0 0 1 19 19H5a1.500 1.500 0 0 1-1.500-1.500v-11A1.500 1.500 0 0 1 5 5zM10.300 9v6l4.700-3z'),DUCK=own('M4 10v4h3l4 3.500v-11L7 10zM15 10l2.500 2.500L20 10M17.500 7v5.500'),GATE=own('M4 10v4M8 7v10M12 4v16M16 8v8M20 10.500v3');
/** Joins and leaves the call. Without a limit the microphone is sent as it is; what is measured of it is only for the signs. Once inside, the microphone stays open until the person closes it. `move` opens the secure page, and `ask` brings these controls in sight when the person has to choose. */
export function voiceControls(root,transport,video,{stage,move,ask}={}){
 const el=document.createElement('div');el.className='voiceBar';
 el.innerHTML=`<div class="callIdle"><button type="button" class="callJoin">${MIC}<span>الانضمام إلى المكالمة</span></button><button type="button" class="callHear">الاستماع فقط</button></div>
 <div class="callLive" hidden><button type="button" class="callMic">${MIC}<span></span></button><button type="button" class="callEnd">${END}<span>مغادرة المكالمة</span></button></div>
 <div class="callSound"><label>${TALKING}<span>صوت المحادثة</span><input type="range" min="0" max="100" data-sound="chat"><b></b></label><label>${FILM}<span>صوت الفيديو</span><input type="range" min="0" max="100" data-sound="film"><b></b></label>
 <label class="callDuck">${DUCK}<span>خفض صوت الفيلم أثناء الحديث</span><input type="checkbox" role="switch"></label>
 <label class="callGate">${GATE}<span>تفعيل حساسية الميكروفون</span><input type="checkbox" role="switch"></label><label class="callSense" hidden>${own('M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4')}<span>حساسية الميكروفون</span><input type="range" min="0" max="100" data-sound="mic"><b></b></label><div class="callMeter" hidden aria-hidden="true"><i></i><u></u></div><small hidden>الخط هو الحد: ما تحته، كصوت التنفس، لا يصل إلى أحد. اخفض الحساسية إذا ظل يصل، وارفعها إذا تقطع كلامك.</small></div>
 <div class="callMove" hidden><p>يعمل الميكروفون في المتصفح على رابط آمن فقط. سيظهر تحذير بأن الاتصال ليس خاصا، لأن الرابط صادر من حاسوب صاحب الغرفة لا من موقع. إذا كنت تثق به، فاضغط «خيارات متقدمة» ثم «متابعة».</p><button type="button" class="callGo">فتح الرابط الآمن</button></div><output></output>`;
 root.append(el);
 const find=s=>el.querySelector(s),note=find('output'),mic=find('.callMic'),auto=find('.callDuck input'),duck=ducking(video),film=loudness(video);
 let kept={};try{kept=JSON.parse(localStorage.getItem('infinity.party.sound')||'{}')||{}}catch{}
 const sound={chat:Number.isFinite(kept.chat)?kept.chat:100,mic:Number.isFinite(kept.mic)?kept.mic:55,gate:kept.gate===true,lower:kept.lower===true,film:Math.round(video.volume*100)},slider=k=>find(`[data-sound=${k}]`);
 const pill=stage&&document.createElement('div');if(pill){pill.className='partyCall';pill.innerHTML=`<button type="button" class="callMic">${MIC}<span></span></button><button type="button" class="callEnd" aria-label="مغادرة المكالمة" title="مغادرة المكالمة">${END}</button>`;stage.append(pill);}
 // The limit of the microphone works only for who turned it on. Without it everything is heard.
 const guard=find('.callGate input'),floor=()=>sound.gate?floorOf(sound.mic):0;guard.checked=sound.gate;
 // Nobody's voice touches the film of another person, unless that person asked for it here.
 auto.checked=sound.lower;
 let gate,device,inside=false,stream,open=false,blocked=false,serial=0,disposed=false;
 let lasting=0;
 function level({level,open:through}){
  // The film goes down while this person talks too: what the loudspeakers play is what cuts a voice in the microphone.
  const talks=through&&open&&level>(floor()||TALK);lasting=talks&&level>(floor()||TALK)*1.6?lasting+1:0;if(lasting>2&&auto.checked)duck.lower(700);transport.talking?.(talks);
  const m=find('.callMeter'),db=20*Math.log10(Math.max(level,1e-5));m.querySelector('i').style.width=Math.min(100,Math.max(0,(db+65)/0.45))+'%';m.classList.toggle('is-open',through&&open);pill?.querySelector('.callMic').classList.toggle('is-heard',talks);
 }
 function paint(){
  for(const k of ['chat','film','mic']){const i=slider(k);if(document.activeElement!==i||Number(i.value)!==sound[k])i.value=sound[k];i.style.setProperty('--v',sound[k]+'%');i.nextElementSibling.textContent=sound[k]+'%';}
  find('.callMeter u').style.insetInlineStart=100-sound.mic+'%';
 }
 // Each person sets only what they hear themselves and what leaves their own microphone.
 function set(k,v){
  sound[k]=Math.round(Math.min(100,Math.max(0,v)));
  if(k==='chat')transport.volume(sound.chat/100);else if(k==='mic')gate?.floor(floor());else{duck.restore();if(video.muted&&sound.film)video.muted=false;film.set(sound.film/100);}
  keep();paint();
 }
 function keep(){try{localStorage.setItem('infinity.party.sound',JSON.stringify({chat:sound.chat,mic:sound.mic,gate:sound.gate,lower:sound.lower}))}catch{}}
 for(const i of el.querySelectorAll('[data-sound]'))i.oninput=()=>set(i.dataset.sound,Number(i.value));
 const follow=()=>{if(duck.active)return;const v=Math.round(video.volume*100);if(!video.muted&&v!==sound.film){sound.film=v;paint()}};video.addEventListener('volumechange',follow);
 transport.volume(sound.chat/100);paint();
 function draw(){
  find('.callSense').hidden=!sound.gate;for(const s of ['.callMeter','.callSound small'])find(s).hidden=!stream||!sound.gate;
  find('.callIdle').hidden=inside;find('.callLive').hidden=!inside;if(pill)pill.querySelector('.callEnd').hidden=!inside;
  for(const b of [mic,pill?.querySelector('.callMic')]){if(!b)continue;b.setAttribute('aria-pressed',String(open));b.disabled=blocked;b.querySelector('span').textContent=blocked?'كتم المشرف صوتك':!stream?'تشغيل الميكروفون':open?'الميكروفون يعمل':'الميكروفون متوقف';b.title=b.textContent;b.setAttribute('aria-label',b.title);if(!open)b.classList.remove('is-heard');}
 }
 function toggle(on){open=!!(on&&stream&&!blocked);for(const t of [...stream?.getAudioTracks()||[],...device?.getAudioTracks()||[]])t.enabled=open;draw();}
 function leave(text=''){serial++;transport.stop();gate?.close();gate=null;for(const s of [stream,device])s?.getTracks().forEach(t=>t.stop());stream=device=null;inside=open=false;duck.restore();note.textContent=text;draw();}
 async function join(speak){
  if(disposed)return;const asked=speak&&!blocked;
  if(asked&&!navigator.mediaDevices?.getUserMedia){if(move){find('.callMove').hidden=false;ask?.();}else note.textContent='لا يدعم هذا المتصفح الميكروفون. يمكنك الاستماع فقط';return;}
  leave('جار الانضمام إلى المكالمة…');const mine=serial;let got=null,through=null,text='';
  if(asked)try{await window.novaDesktop?.partyMic?.(true);got=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1},video:false});got.getAudioTracks()[0].contentHint='speech';through=await gated(got,floor(),level).catch(e=>{if(sound.gate)throw e;return null;});}
   catch{got?.getTracks().forEach(t=>t.stop());got=null;text='الميكروفون غير متاح، راجع الإذن. يمكنك سماع المجموعة الآن';}finally{await window.novaDesktop?.partyMic?.(false);}
  if(mine!==serial){through?.close();got?.getTracks().forEach(t=>t.stop());return;}
  gate=through;device=got;stream=sound.gate?through?.stream||null:got;if(device)device.getAudioTracks()[0].onended=()=>{if(mine===serial){stream=null;toggle(false);note.textContent='انفصل الميكروفون';}};
  inside=true;toggle(true);
  try{await transport.start({stream,heard:()=>{if(auto.checked)duck.lower(900);},failed:()=>leave('انقطعت المكالمة. انضم مجددا')});if(mine===serial)note.textContent=text;}
  catch{if(mine===serial)leave('تعذر الانضمام إلى المكالمة. أعد المحاولة');}
 }
 const press=()=>stream?toggle(!open):join(true);
 find('.callJoin').onclick=()=>join(true);find('.callHear').onclick=()=>join(false);find('.callGo').onclick=()=>move?.();
 for(const b of [el,pill])if(b){b.querySelector('.callMic').onclick=press;b.querySelector('.callEnd').onclick=()=>leave();}
 guard.onchange=async()=>{sound.gate=guard.checked;keep();draw();if(!inside||!stream)return;const was=open;await join(true);if(inside)toggle(was);};
 auto.onchange=()=>{sound.lower=auto.checked;keep();if(!auto.checked)duck.restore();};draw();
 return {restrict(value){value=!!value;if(blocked===value)return;blocked=value;toggle(false);},join,get inside(){return inside;},/** '' without a microphone, else whether others hear it. */get mic(){return stream&&!blocked?open?'on':'off':'';},press(){if(stream)toggle(!open);},dispose(){leave();disposed=true;video.removeEventListener('volumechange',follow);film.close();pill?.remove();el.remove();}};
}
