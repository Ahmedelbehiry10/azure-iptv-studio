/* What the chat can carry besides words: pictures, voice messages, and the names of the people in the room. */
/** Pictures and voice messages: what a room takes, and how much of it. */
export const MEDIA={bytes:640000,all:16000000,seconds:61,body:900000,image:['image/webp','image/jpeg','image/png','image/gif'],voice:['audio/webm','audio/mp4']};
const base64=blob=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=no;r.readAsDataURL(blob);});
const drawn=(c,type,q)=>new Promise(ok=>c.toBlob(ok,type,q));
/** Makes a picture small enough for the room. A moving GIF goes as it is, since drawing it would stop it. */
export async function picture(file){
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();const w=img.naturalWidth,h=img.naturalHeight;
  if(file.type==='image/gif'&&file.size<=MEDIA.bytes)return {kind:'image',mime:'image/gif',width:w,height:h,file:await base64(file)};
  for(const [side,q] of [[1600,.84],[1280,.76],[900,.68],[640,.6]]){
   const k=Math.min(1,side/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));const x=c.getContext('2d');
   let blob;x.drawImage(img,0,0,c.width,c.height);blob=await drawn(c,'image/webp',q);
   // Safari cannot write WebP: there a white ground is laid first, since JPEG has nothing to see through.
   if(blob?.type!=='image/webp'){x.globalCompositeOperation='destination-over';x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);blob=await drawn(c,'image/jpeg',q);}
   if(blob&&blob.size<=MEDIA.bytes)return {kind:'image',mime:blob.type,width:c.width,height:c.height,file:await base64(blob)};
  }
  throw Error('size');
 }finally{URL.revokeObjectURL(url);}
}
/** Records one voice message. `tell` hears the seconds and the loudness; `full` runs when the longest time is reached. */
export async function recorder(tell,full,quiet=false){
 // In a quiet room nothing has to be taken out of the voice. Taking a film out of it cuts words.
 let device;
 try{await window.novaDesktop?.partyMic?.(true);device=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:!quiet,noiseSuppression:true,autoGainControl:true},video:false});}finally{await window.novaDesktop?.partyMic?.(false);}
 // AAC is heard by every phone and browser; the other one is for browsers that cannot write it.
 // The page inside an Android app says that it can write AAC and then writes nothing.
 const kinds=['audio/mp4;codecs=mp4a.40.2','audio/webm;codecs=opus','audio/mp4','audio/webm'];if(/Android/i.test(navigator.userAgent))kinds.unshift(kinds[1],kinds[3]);
 const type=kinds.find(t=>MediaRecorder.isTypeSupported(t))||'';
 const audio=new AudioContext(),meter=audio.createAnalyser(),data=new Float32Array(1024);meter.fftSize=1024;audio.createMediaStreamSource(device).connect(meter);audio.resume().catch(()=>{});
 const rec=new MediaRecorder(device,{...(type?{mimeType:type}:{}),audioBitsPerSecond:32000}),parts=[],levels=[],begin=performance.now();const seconds=()=>(performance.now()-begin)/1000;let over=false;let bytes=0;rec.ondataavailable=e=>{if(!e.data.size)return;parts.push(e.data);bytes+=e.data.size;if(bytes>MEDIA.bytes-40000&&!over)full();};
 
 const timer=setInterval(()=>{meter.getFloatTimeDomainData(data);let sum=0;for(const v of data)sum+=v*v;const loud=Math.min(1,Math.sqrt(sum/data.length)*7);levels.push(loud);tell(seconds(),loud);if(seconds()>=MEDIA.seconds-1)full();},100);
 const close=()=>{over=true;clearInterval(timer);device.getTracks().forEach(t=>t.stop());audio.close();};
 // In pieces of a second, so that a long message ends by itself before it is too big for the room.
 rec.start(1000);
 return {cancel(){if(over)return;close();if(rec.state!=='inactive')rec.stop();},
  async finish(){
   if(over)return null;const length=Math.min(MEDIA.seconds,seconds());const done=new Promise(ok=>rec.onstop=ok);rec.stop();close();await done;if(length<.6)return null;
   const top=Math.max(.15,...levels),count=36,wave=Array.from({length:count},(_,i)=>{const a=Math.floor(i*levels.length/count),part=levels.slice(a,Math.max(a+1,Math.floor((i+1)*levels.length/count)));return Math.min(9,Math.round(Math.max(0,...part)/top*9));}).join('');
   const blob=new Blob(parts,{type:rec.mimeType});if(blob.size<200)throw Error('empty');return {kind:'voice',mime:(rec.mimeType||type||'audio/webm').split(';')[0].trim(),length,wave,file:await base64(blob)};
  }};
}
/** Files come once and are kept for this evening. */
export function shelf(request){
 const kept=new Map();
 return {get(id){if(!kept.has(id)){const p=request({op:'get',id}).then(({file})=>{if(!file)throw Error('gone');return URL.createObjectURL(new Blob([Uint8Array.from(atob(file.data),c=>c.charCodeAt(0))],{type:file.mime}));});kept.set(id,p);p.catch(()=>kept.delete(id));}return kept.get(id);},
  close(){for(const p of kept.values())p.then(URL.revokeObjectURL,()=>{});kept.clear();}};
}
/** The part of the message that is being written as a name: "@sa" gives "sa". */
export function calling(text,at=text.length){const m=/(?:^|\s)@([^\s@]{0,32})$/.exec(text.slice(0,at));return m?{word:m[1],from:at-m[1].length-1}:null;}
/** Cuts a message at the names of people in the room, longest name first. */
export function named(text,names){
 const out=[],list=[...new Set(names)].filter(Boolean).sort((a,b)=>b.length-a.length);let rest=text;
 while(rest){let best=null;for(let i=rest.indexOf('@');i>=0&&!best;i=rest.indexOf('@',i+1)){const n=list.find(n=>rest.startsWith(n,i+1)&&!/[\p{L}\p{N}]/u.test(rest[i+1+n.length]||''));if(n)best={i,n};}
  if(!best){out.push({text:rest});break;}if(best.i)out.push({text:rest.slice(0,best.i)});out.push({text:'@'+best.n,name:best.n});rest=rest.slice(best.i+1+best.n.length);}
 return out;
}
export const EMOJI=['😂','🤣','😊','😍','🥰','😘','😎','🤩','😮','😱','😭','😢','😅','🙃','😉','🤔','🙄','😴','🤯','😡','🥹','🫣','🤫','🤭','👏','👍','👎','🙌','🙏','💪','👀','🫶','❤️','💔','🔥','✨','🎉','💯','🍿','🥤','☕','🍕','🎬','⭐','👑','🏆','⚽','👻'];
