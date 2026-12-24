import {matrix} from './qr.js';

export function safeTitle(value){
 const text=String(value||'').trim();
 if(!text||/[:/\\?#=&@]|password|username|token|www\.|[\u0000-\u001f\u202a-\u202e]/i.test(text))return 'سهرة خاصة';
 return Array.from(text).slice(0,55).join('');
}
export function drawCode(ctx,url,left,top,size){
 const rows=matrix(url);
 const unit=Math.floor(size/(rows.length+8));
 if(unit<2)throw Error('رمز الدعوة كبير جدًا');
 const pad=Math.floor((size-rows.length*unit)/2);
 ctx.fillStyle='#fff';ctx.fillRect(left,top,size,size);
 ctx.fillStyle='#071326';
 rows.forEach((row,y)=>row.forEach((dark,x)=>{
  if(dark)ctx.fillRect(left+pad+x*unit,top+pad+y*unit,unit,unit);
 }));
}
export function ticket(root,url,title,source,online){
 const section=document.createElement('details');
 section.className='partyTicket';section.open=true;
 section.innerHTML=`<summary>بطاقة الدعوة ورمز الانضمام</summary>
 <canvas width="1200" height="630" aria-label="دعوة مشاهدة خاصة"></canvas>
 <input type="text" maxlength="55" aria-label="عنوان السهرة">
 <input type="file" hidden accept="image/jpeg,image/webp,image/png">
 <button type="button">اختيار بوستر</button><button type="button">حفظ البطاقة PNG</button>
 <small></small>`;
 root.prepend(section);
 const canvas=section.querySelector('canvas'),ctx=canvas.getContext('2d'),field=section.querySelector('[type=text]'),file=section.querySelector('[type=file]');
 const [choose,save]=section.querySelectorAll('button'),note=section.querySelector('small');
 field.value=safeTitle(title);
 let image,revision=0;
 function paint(){
  const gradient=ctx.createLinearGradient(0,0,1200,630);
  gradient.addColorStop(0,'#192947');gradient.addColorStop(.67,'#102038');gradient.addColorStop(1,'#087772');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,1200,630);
  if(image){
   const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height;
   const scale=Math.max(425/w,630/h);
   ctx.save();ctx.beginPath();ctx.rect(775,0,425,630);ctx.clip();
   ctx.drawImage(image,775+(425-w*scale)/2,(630-h*scale)/2,w*scale,h*scale);ctx.restore();
  }else{
   ctx.fillStyle='#42c9bb';ctx.beginPath();ctx.arc(990,315,138,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#102038';ctx.beginPath();ctx.moveTo(948,246);ctx.lineTo(1064,315);ctx.lineTo(948,384);ctx.fill();
  }
  ctx.fillStyle='#75e8d9';ctx.font='bold 28px sans-serif';ctx.textAlign='left';ctx.direction='ltr';
  ctx.fillText('INFINITY   /   WATCH PARTY',52,76);
  ctx.direction='rtl';ctx.textAlign='right';ctx.fillStyle='white';ctx.font='bold 52px sans-serif';
  ctx.fillText(safeTitle(field.value),725,176,665);
  ctx.font='bold 36px sans-serif';ctx.fillText('مستنيينك في السهرة',725,337,335);
  ctx.fillStyle='#9beadd';ctx.font='28px sans-serif';ctx.fillText('امسح الرمز للانضمام',725,406,320);
  ctx.fillStyle='#d2dfef';ctx.font='24px sans-serif';ctx.fillText(online?'دعوة خاصة عبر الإنترنت':'على نفس الشبكة المحلية',725,507,325);
  drawCode(ctx,url,52,250,330);
 }
 async function poster(input){
  const seq=++revision;
  let next;
  try{
   if(typeof input==='string'){
    const u=new URL(input);
    if(u.username||u.password||(u.protocol!=='https:'&&u.origin!==location.origin))throw Error();
    next=new Image();next.crossOrigin='anonymous';next.referrerPolicy='no-referrer';next.src=u.href;await next.decode();
   }else{
    if(input.size>8*1024*1024||!['image/png','image/webp','image/jpeg'].includes(input.type))throw Error();
    next=await createImageBitmap(input);
   }
   if(seq!==revision){next.close?.();return}
   image?.close?.();image=next;note.textContent='';paint();
  }catch{if(seq===revision)note.textContent='تعذّر استخدام البوستر. اختر صورة محلية حتى ٨ ميجابايت.'}
 }
 field.oninput=paint;choose.onclick=()=>file.click();
 file.onchange=()=>{if(file.files[0])poster(file.files[0])};
 save.onclick=()=>{
  const a=document.createElement('a');a.download='Infinity-Watch-Party.png';a.href=canvas.toDataURL('image/png');a.click();
 };
 paint();if(source)poster(source);
 return ()=>{revision++;image?.close?.();canvas.width=0;section.remove()};
}
