export function ducking(video){
 let normal,low,timer;
 function restore(){
  clearTimeout(timer);
  if(normal!==undefined&&Math.abs(video.volume-low)<0.001)video.volume=normal;
  normal=undefined;
 }
 return {restore,lower(ms){
  if(normal===undefined||Math.abs(video.volume-low)>0.001){
   normal=video.volume;low=normal*0.32;video.volume=low;
  }
  clearTimeout(timer);timer=setTimeout(restore,ms);
 }};
}
export function voiceControls(root,request,video){
 const el=document.createElement('div');el.className='voiceBar';
 el.innerHTML='<button type="button">سماع المجموعة</button><button type="button">فتح الميكروفون</button><label><input type="checkbox" checked> خفض صوت العرض أثناء الكلام</label><output></output>';
 root.append(el);
 const [listen,mic]=el.querySelectorAll('button'),auto=el.querySelector('input'),note=el.querySelector('output');
 const duck=ducking(video),queue=[],times=new Map();
 let audio,stream,processor,timer,disposed=false,blocked=false,after=0,epoch=0,muted=true,opening=false;
 function silence(){
  epoch++;opening=false;queue.length=0;
  if(processor){processor.port.onmessage=null;processor.disconnect();processor=null}
  stream?.getTracks().forEach(t=>t.stop());stream=null;
  mic.textContent=blocked?'الكلام محظور':'فتح الميكروفون';
  mic.setAttribute('aria-pressed','false');note.textContent='الميكروفون مغلق';
 }
 function restrict(value){
  if(blocked===value)return;
  blocked=value;mic.disabled=blocked;silence();
  note.textContent=blocked?'المشرف كتم الميكروفون':'تقدر تفتح الميكروفون بنفسك';
 }
 function play(frame){
  const bytes=atob(frame.pcm),pcm=new Int16Array(Uint8Array.from(bytes,c=>c.charCodeAt(0)).buffer);
  const buffer=audio.createBuffer(1,3200,16000);
  buffer.copyToChannel(Float32Array.from(pcm,n=>n/32768),0);
  const node=audio.createBufferSource();node.buffer=buffer;node.connect(audio.destination);
  const at=Math.max(times.get(frame.number)||0,audio.currentTime+0.03);
  if(at-audio.currentTime>0.8)return;
  node.start(at);times.set(frame.number,at+0.2);
  if(auto.checked)duck.lower(550+1000*(at-audio.currentTime));
 }
 async function loop(){
  if(disposed||!audio)return;
  try{
   const state=await request({op:'voice',blocks:queue.splice(0,3),after});
   if(disposed)return;
   if(!Array.isArray(state.frames))throw Error();
   after=state.after;restrict(state.blocked);
   if(!muted)for(const frame of state.frames)play(frame);
  }catch{silence();note.textContent='انقطع صوت الغرفة. الميكروفون مغلق'}
  if(!disposed)timer=setTimeout(loop,170);
 }
 async function enable(){
  if(!audio){
   audio=new AudioContext({sampleRate:16000});loop();
  }
  await audio.resume();
 }
 listen.onclick=async()=>{
  try{
   await enable();muted=!muted;
   listen.textContent=muted?'سماع المجموعة':'كتم سماعة المجموعة';
   if(muted)duck.restore();
  }catch{note.textContent='تعذر تشغيل الصوت'}
 };
 mic.onclick=async()=>{
  if(stream||opening){silence();note.textContent='الميكروفون مغلق';return}
  if(disposed||blocked)return;
  const token=++epoch;
  opening=true;mic.textContent='إلغاء الطلب';
  let device;
  try{
   await enable();
   if(!audio.audioWorklet||!navigator.mediaDevices?.getUserMedia)throw Error();
   if(!el.loaded){await audio.audioWorklet.addModule(new URL('./mic.js',import.meta.url));el.loaded=true}
   if(disposed||token!==epoch)return;
   await window.novaDesktop?.partyMic?.(true);
   try{
    if(token!==epoch)return;
    device=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
   }finally{await window.novaDesktop?.partyMic?.(false)}
   if(disposed||token!==epoch){device.getTracks().forEach(t=>t.stop());return}
   stream=device;opening=false;
   processor=new AudioWorkletNode(audio,'party-mic');
   processor.port.onmessage=({data})=>{
    if(token!==epoch)return;
    queue.push(btoa(String.fromCharCode(...new Uint8Array(data.buffer))));
    if(queue.length>3)queue.shift();
   };
   audio.createMediaStreamSource(stream).connect(processor);
   const silent=audio.createGain();silent.gain.value=0;processor.connect(silent).connect(audio.destination);
   stream.getAudioTracks()[0].onended=()=>{if(epoch===token)silence()};
   mic.textContent='إغلاق الميكروفون';mic.setAttribute('aria-pressed','true');note.textContent='الميكروفون مفتوح للمجموعة';
  }catch{
   device?.getTracks().forEach(t=>t.stop());
   if(token===epoch){silence();note.textContent='تعذّر فتح الميكروفون. راجع الإذن ودعم المتصفح'}
  }
 };
 auto.onchange=()=>{if(!auto.checked)duck.restore()};
 const hide=()=>{if(document.hidden){silence();note.textContent='الميكروفون مغلق'}};
 document.addEventListener('visibilitychange',hide);
 return {restrict,silence,quiet(){
  silence();muted=true;listen.textContent='سماع المجموعة';duck.restore();
 },dispose(){
  disposed=true;silence();clearTimeout(timer);duck.restore();audio?.close();
  document.removeEventListener('visibilitychange',hide);
 }};
}
