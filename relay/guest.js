import {lounge} from './lounge.js';
let chat;
const video=document.querySelector('video'),form=document.querySelector('form'),message=document.querySelector('p'),exit=document.querySelector('#exit');
const mime='video/webm;codecs="vp8,opus"';
let token=location.hash.slice(1),generation=0,seq=0,done=false,buffer,url;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function once(target,event){
 return new Promise((resolve,reject)=>{
  const controller=new AbortController(),opts={signal:controller.signal};
  const finish=fn=>{clearTimeout(timer);controller.abort();fn()};
  const timer=setTimeout(()=>finish(reject),8000);
  target.addEventListener(event,()=>finish(resolve),opts);
  target.addEventListener('error',()=>finish(reject),opts);
 });
}
function send(path,data={}){
 return fetch('/'+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(9000),keepalive:path==='leave'});
}
function close(text){
 if(done)return;
 done=true;chat?.dispose();send('leave').catch(()=>{});video.pause();video.removeAttribute('src');video.load();
 if(url)URL.revokeObjectURL(url);
 video.hidden=exit.hidden=true;message.textContent=text;
}
exit.onclick=()=>close('غادرت الغرفة');
addEventListener('pagehide',()=>{if(form.hidden)close('')});
async function receive(){
 while(!done){
  const res=await send('read',{generation,seq});
  if(done)return;
  if(res.status===204){await wait(450);continue}
  if(!res.ok)return close(res.status===409?'تأخر الاتصال، افتح الدعوة مجددًا':'انتهت الجلسة أو أوقف المضيف المشاركة');
  if(res.headers.get('content-type')==='application/json'){
   generation=(await res.json()).generation;seq=0;
   if(url)URL.revokeObjectURL(url);
   const source=new MediaSource();
   video.src=url=URL.createObjectURL(source);
   await once(source,'sourceopen');
   buffer=source.addSourceBuffer(mime);continue;
  }
  const bytes=await res.arrayBuffer();
  if(done)return;
  buffer.appendBuffer(bytes);await once(buffer,'updateend');
  if(seq++===0){
   video.hidden=false;message.textContent='البث عبر الإنترنت';
   video.play().catch(()=>{message.textContent='اضغط تشغيل لمتابعة العرض'});
  }
  if(buffer.buffered.length){
   const end=buffer.buffered.end(buffer.buffered.length-1);
   if(end-video.currentTime>6)video.currentTime=end-2;
   if(end>35&&buffer.buffered.start(0)<end-35){
    buffer.remove(0,end-25);await once(buffer,'updateend');
   }
  }
 }
}
form.onsubmit=async e=>{
 e.preventDefault();
 if(!window.MediaSource?.isTypeSupported(mime)){message.textContent='هذا المتصفح لا يدعم البث التجريبي. جرّب Chrome على الكمبيوتر أو أندرويد';return}
 const button=form.querySelector('button');button.disabled=true;
 try{
  const res=await send('join',{avatar:Number(form.querySelector('[name=tint]:checked').value),name:form.querySelector('input').value.trim()});
  if(!res.ok){message.textContent=res.status===409?'في طلبات كتير مستنية الموافقة. جرّب كمان شوية':'الدعوة غير متاحة';button.disabled=false;return}
  token=(await res.json()).id;
  form.hidden=true;exit.hidden=false;message.textContent='في انتظار موافقة المضيف';
  chat=lounge(document.querySelector('main'),async data=>{
   const state=await (await send('social',{data})).json();
   if(state.title&&document.querySelector('#film').textContent!==state.title)document.querySelector('#film').textContent=state.title;
   if(state.phase&&video.hidden)document.querySelector('p').textContent=state.phase==='live'?'جارٍ توصيل البث':'أهلًا بك في صالة الانتظار';
   return state;
  },false,true);
  
  await receive();
 }catch{if(form.hidden)close('انقطع الاتصال، افتح الدعوة مجددًا');else{button.disabled=false;message.textContent='تعذّر الاتصال'}}
};
