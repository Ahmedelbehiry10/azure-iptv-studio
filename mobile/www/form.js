/* Every page of the app that is a list of words, keys and lines is written once, for the phone. This reads such a page and lays it out for a television,
 * in the drawing of its settings. A press here is a press there. */
import {T,N,B,I,P,key,wide,lines,poster,write} from './stage.js';
import {say,tongue} from './tongue.js';
import {tint} from './ui.js';
import {TINT} from './ui.js';
const word=e=>(e?.textContent||'').replace(/\s+/g,' ').trim(),shown=e=>!e.hidden&&e.checkVisibility();
/** Where a picture of the page comes from. */
export const source=i=>{if(!i)return '';const s=i.getAttribute?.('src')||'';if(s.startsWith('pic/'))try{return new URL(s,location.href).searchParams.get('u')||'';}catch{return '';}return s;};
const sign=e=>/\bi-([\w-]+)/.exec(e?.querySelector(':scope>svg,:scope>i svg,:scope>b svg')?.getAttribute('class')||'')?.[1]||'';
const label=e=>e.getAttribute('aria-label')||word(e),on=e=>['aria-checked','aria-pressed','aria-current'].some(a=>{const v=e.getAttribute(a);return v&&v!=='false';});
const held=e=>e.onpointerdown?()=>e.onpointerdown(new PointerEvent('pointerdown')):undefined;
export const enter=i=>{i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));const f=i.form;if(f&&[...f.querySelectorAll('input')].filter(shown).length===1)f.requestSubmit();};
/** The words that are written on the television go into the line of the page. */
export function pen(i,after){
 const put=v=>{i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));};
 write({hint:i.placeholder||i.getAttribute('aria-label')||'',v:i.value,kind:{password:'password',url:'url',number:'number',tel:'number'}[i.type]||'',find:i.type==='search'?1:0},put,()=>{enter(i);after?.();});
}
const two=n=>String(n).padStart(2,'0'),stamp=d=>`${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;

/** `w` is the width that it may take, and `f` the ground of its lines. */
export function form(root,{w=1136,f='card',skip=null,last=null,again=()=>{}}={}){
 const items=[],tiles=[],names=new Map();let x=0,y=0,tall=0;
 const id=t=>{t=String(t).slice(0,60)||'x';const n=names.get(t)||0;names.set(t,n+1);return n?t+'~'+n:t;};
 const end=(gap=16)=>{if(tall){y+=tall+gap;x=0;tall=0;}},flow=(i,gap=13)=>{if(x&&x+i.w>w)end(gap);i.x=x;i.y=y;x+=i.w+gap;tall=Math.max(tall,i.h);items.push(i);},full=(i,gap=11)=>{end();i.x=0;i.y=y;items.push(i);y+=i.h+gap;};
 /* A name and what it says stand beside each other on the phone. */const both=e=>{const k=[...e.children].map(word).filter(Boolean);return k.length===2&&k.join('').length>=word(e).length-1?say(k[0])+': '+say(k[1]):word(e);};
 const para=(e,s,b,c,gap=18)=>{const v=both(e);if(!v)return;const n=Math.min(9,lines(say(v),s,b,w-10)),h=Math.ceil(n*s*1.5),X=e.dir==='auto'?N:T;full({no:1,w,h,p:[X(0,0,w,v,s,b,{h,n,c,lh:1.5})]},gap);};
 function rowOf(e,wide_=w){
  const name=e.querySelector('strong,.opt-t'),small=e.querySelector('small,.opt-v'),img=e.querySelector('img'),back=/url\("?(.*?)"?\)/.exec(e.style.backgroundImage||'')?.[1]||'',pic=source(img)||back,ic=sign(e)==='check'?'':sign(e),sw=e.getAttribute('role')==='switch',mark=on(e)&&!sw;
  let v=name?word(name):'',s=word(small);if(!name){const c=e.cloneNode(true);for(const k of c.querySelectorAll('small,.opt-v,svg'))k.remove();v=word(c)||label(e);}if(e.matches('.pass'))s=[s,...[...e.querySelectorAll('.pass-facts>span')].map(k=>`${word(k.querySelector('b'))} ${say(word(k.querySelector('small')))}`)].filter(Boolean).join(tongue.now==='ar'?'، ':', ');
  if(sw)s=e.getAttribute('aria-checked')==='true'?'مفعل':'غير مفعل';
  const X=e.dir==='auto'||name?.dir==='auto'?N:T,art=pic?92:0,start=28+(art?art+22:ic?52:0),room=wide_-start-28-(mark?48:0),both=s&&(e.matches('.way,.found-row,.tv-row,.pass,.night')||wide(say(v),26,700)+wide(say(s),24,500)>room-40),n=both?1:Math.min(2,lines(say(v),26,600,s?room*.7:room)),h=both||art?96:n>1?104:83,bad=e.matches('.is-bad'),c=bad?'hot':mark?'gold':'ink',p=[];
  if(art)p.push(P(20,(h-68)/2,art,68,pic,12),N(20,0,art,Array.from(v)[0]||'',28,700,{h,a:'c',c:'gold',e:1}));else if(ic)p.push(I(28,(h-32)/2,32,ic,{c:bad?'hot':'gold'}));
  if(both)p.push(X(start,14,room,v,26,700,{c,h:36}),T(start,51,room,s,22,500,{c:'soft',h:32}));else{const sw_=s?Math.min(room*.5,Math.ceil(wide(say(s),24,500))+6):0;p.push(X(start,0,room-sw_-(s?16:0),v,26,mark?800:600,{h,n,c}));if(s)p.push(T(wide_-28-(mark?48:0)-sw_,0,sw_,s,24,500,{h,c:'soft',a:'e'}));}
  if(mark)p.push(I(wide_-28-32,(h-32)/2,32,'check',{c:'gold'}));
  return {id:id('r:'+v),w:wide_,h,r:21,f,lit:1,z:1.012,say:[v,s].filter(Boolean).join(', '),go:()=>e.click(),hold:held(e),...(e.disabled?{off:1}:{}),...(mark&&e.getAttribute('role')==='radio'?{sel:1}:{}),...(mark?{on:1}:{}),p};
 }
 function button(e){
  if(e.row&&e.matches('.poster')){const i=poster(e.row,{go:()=>e.click(),hold:held(e)});i.id=id(i.id);return flow(i,22);}
  if(e.matches('.actor')){const s=e.querySelector('strong');return flow({id:id('a:'+word(s)),w:126,h:176,r:20,lit:2,z:1.05,say:word(s),go:()=>e.click(),p:[P(9,6,108,108,source(e.querySelector('img')),54),N(9,6,108,Array.from(word(s))[0]||'',40,700,{h:108,a:'c',c:'gold',e:1}),N(4,120,118,word(s),19,600,{n:2,a:'c',h:52,lh:1.3})]});}
  const k=e.dataset.k,seat=e.closest('.seats,.me-tints');if(seat)return flow({id:id('s'+[...seat.children].indexOf(e)),w:78,h:78,r:39,lit:2,z:1.06,say:label(e),go:()=>{e.click();again();},...(on(e)?{sel:1}:{}),p:[B(9,9,60,60,TINT[[...seat.children].indexOf(e)]||tint(+k),30),...(on(e)?[I(23,23,32,'check',{c:'#171005',s:2.6})]:[])]});
  const ic=sign(e),v=e.matches('.round')?label(e):word(e)||label(e);
  if(e.matches('.main'))return flow(key(id('k:'+v),ic,v,()=>e.click(),{off:e.disabled,f}));
  if(e.matches('.tone')){const i=e.querySelector('i'),c=getComputedStyle(i),v=k=>c.getPropertyValue(k).trim(),W_=(w-39)/4;return flow({id:id('t:'+e.querySelector('i').dataset.tone),w:W_,h:92,r:28,f,lit:2,z:1.03,say:label(e),go:()=>{e.click();again();},...(on(e)?{sel:1}:{}),p:[{k:'g',x:22,y:20,w:52,h:52,r:26,cs:[v('--accent'),v('--two')],way:[8,4,44,50]},T(92,0,W_-92-(on(e)?60:16),label(e),26,on(e)?800:600,{h:92,c:on(e)?'gold':'ink'}),...(on(e)?[I(W_-54,30,32,'check',{c:'gold',s:2.4})]:[])]});}
  if(e.matches('.chip,.round,.me-key,.day')||e.closest('.choice,.me-looks,.mode,.qualities'))return flow(key(id('c:'+v),ic==='check'?'':ic,v,()=>{e.click();again();},{h:58,s:25,sel:on(e),off:e.disabled,f,hold:held(e)}));
  full(rowOf(e));
 }
 /** Leagues and teams to follow: many of one size, beside each other. */
 function tile(e){const on_=on(e),n=word(e.querySelector('strong')),s=word(e.querySelector('small')),t=e.matches('.team-of'),W_=(w-39)/4;tiles.push({id:id('t:'+n+s),w:W_,h:92,r:21,f,lit:1,z:1.03,say:n,go:()=>{e.click();again();},...(on_?{sel:1}:{}),p:[...(t?[P(16,18,56,56,source(e.querySelector('img')),0,{how:2})]:[]),N(t?88:24,s?14:0,W_-(t?88:24)-58,n,24,700,{h:s?36:92,c:on_?'gold':'ink'}),...(s?[N(t?88:24,50,W_-(t?88:24)-58,s,20,500,{h:28,c:'soft'})]:[]),...(on_?[I(W_-50,31,30,'check',{c:'gold',s:2.4})]:[])]});}
 /** A line with keys at its end. */
 function lined(box,first,rest){
  end();const keys=rest.filter(shown).map(e=>key('',sign(e),sign(e)?'':label(e),()=>e.click(),{h:64,off:e.disabled,sel:on(e),f,say:label(e)})),room=keys.reduce((a,k)=>a+k.w+10,0),i=rowOf(first,w-room);i.x=0;i.y=y;items.push(i);let at=w-room+10;
  for(const k of keys){k.id=id(i.id+k.say);k.x=at;k.y=y+(i.h-k.h)/2;at+=k.w+10;items.push(k);}y+=i.h+11;
 }
 function field(i,name){
  const v=i.type==='password'?'•'.repeat(Math.min(12,i.value.length)):i.value,t=name||i.getAttribute('aria-label')||i.placeholder||'',h=83;
  if(i.type==='range'){const min=+i.min||0,max=+i.max||100,put=d=>{i.value=Math.max(min,Math.min(max,+i.value+d*(+i.step>=1&&max-min<=20?+i.step:(max-min)/20)));i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));again();};return full({id:id('g:'+t),w,h,r:21,f,lit:1,own:'se',move:way=>put(way),go:()=>{},say:t,p:[T(28,0,w*.42,t,26,600,{h}),{k:'b',x:w*.48,y:h/2-4,w:w*.52-28,h:8,v:(+i.value-min)/(max-min),c:'gold'}]});}
  if(i.type==='checkbox')return full({id:id('b:'+t),w,h,r:21,f,lit:1,say:t,go:()=>{i.click();again();},p:[T(28,0,w-200,t,26,600,{h}),T(w-228,0,200,i.checked?'مفعل':'غير مفعل',24,500,{h,c:'soft',a:'e'})]});
  if(i.type==='datetime-local'){
   const d=new Date(i.value||Date.now()),turn=(ms,way)=>{const n=new Date(new Date(i.value||Date.now()).getTime()+ms*way);if(n<Date.now()-6e4)return;i.value=stamp(n);again();};
   for(const [t,ms,o] of [['اليوم',864e5,{weekday:'long',day:'numeric',month:'long'}],['الساعة',18e5,{hour:'numeric',minute:'2-digit'}]])full({id:id('d:'+t),w,h,r:21,f,lit:1,own:'se',move:way=>turn(ms,way),go:()=>turn(ms,1),p:[T(28,0,240,t,26,600,{h}),I(w-28-30,(h-30)/2,30,"sort",{c:'soft'}),T(280,0,w-280-76,new Intl.DateTimeFormat(tongue.date,o).format(d),26,700,{h,a:'e',c:'gold'})]});return;
  }
  const lw=name||v?Math.min(w*.45,Math.ceil(wide(say(t),26,600))+8):w-120,g=()=>pen(i,again);
  full({id:id('i:'+t),w,h,r:21,f,lit:1,say:t,go:g,put:(text,done)=>{i.value=text;i.dispatchEvent(new Event('input',{bubbles:true}));if(done)enter(i);again();},field:1,p:[T(28,0,lw,t,26,600,{h,c:v?'soft':'ink'}),...(v?[N(28+lw+20,0,w-lw-48-28-52,v,26,600,{h,a:'e',c:'gold'})]:i.placeholder&&name&&w-lw>360?[T(28+lw+20,0,w-lw-48-28-52,i.placeholder,23,500,{h,a:'e',c:'soft'})]:[]),I(w-28-30,(h-30)/2,30,'keys',{c:'soft'})]});
 }
 let ending=false;const LEAF='button,input,select,img,canvas,h1,h2,h3,p,label,video,[role=radiogroup]';
 function walk(e){
  if(!shown(e)||e===last&&!ending||e.matches('script,style,svg,video,.dock-gap,.mirror,.gap')||skip?.(e))return;
  if(e.matches('.pick-of,.team-of'))return tile(e);if(e.matches('button'))return button(e);if(e.matches('input'))return field(e);
  if(e.matches('label')){const i=e.querySelector('input');if(i)return field(i,[...e.childNodes].filter(n=>n!==i&&!n.contains?.(i)).map(n=>n.textContent).join(' ').trim());return para(e,24,600,'soft');}
  if(e.matches('h1'))return para(e,48,800,'ink',14);if(e.matches('h2,h3')){end();if(items.length)y+=16;return para(e,32,700,'ink',16);}
  if(e.matches('canvas.code,canvas[role=img]')){end();const s=340;let u='';try{u=e.toDataURL('image/png');}catch{}return full({no:1,w:s,h:s,p:[B(0,0,s,s,'white',24),P(10,10,s-20,s-20,u,0,{how:1})]},24);}
  if(e.matches('canvas'))return;if(e.matches('.running,.spin')){end();return full({no:1,w:260,h:8,p:[{k:'b',x:0,y:0,w:260,h:8,v:.35,c:'gold'}]},20);}
  if(e.matches('.pair-code')){end();[...e.children].forEach(d=>flow({no:1,w:112,h:138,r:26,f:'card2',p:[T(0,0,112,word(d),70,800,{h:138,a:'c',c:'gold'})]},16));return end(28);}
  if(e.matches('.choice')){const t=e.querySelector(':scope>span');end();if(t)para(t,24,600,'soft',10);for(const b of e.querySelectorAll('button'))if(shown(b))button(b);return end(22);}
  if(e.matches('.me-words,.state')||!e.querySelector(LEAF)){const v=word(e);if(!v){return;}return para(e,24,500,e.matches('.is-bad')?'hot':e.matches('.is-good')?'gold':'soft');}
  const kids=[...e.children];if(kids.length>1&&kids[0].matches('button.row,button.chan-go,button.ep')&&kids.slice(1).every(k=>k.matches('button:not(.row)')))return lined(e,kids[0],kids.slice(1));
  for(const n of e.childNodes)if(n.nodeType===1)walk(n);else if(n.nodeType===3&&n.data.trim()){const s=document.createElement('span');s.textContent=n.data;const v=n.data.trim(),k=Math.min(9,lines(say(v),24,500,w-10)),h=k*36;full({no:1,w,h,p:[T(0,0,w,v,24,500,{h,n:k,c:'soft',lh:1.5})]});}
  if(e.matches('.acts,.two,.ways,.me-keys,.me-looks,.mode,.tones,.chips,.seats,.faces,.me-tints,.grid,.works,.reel,.scores'))end(20);
 }
 for(const e of root.children)walk(e);end();if(last){ending=true;walk(last);end();}if(tiles.length)return {items,h:y,rows:tiles,tall:92,cols:4,wide:(w-39)/4};
 // A long list of lines is a wall, of which only what is seen is made.
 let k=items.length;while(k>0&&!items[k-1].no&&items[k-1].w===w&&items[k-1].h===items.at(-1)?.h)k--;
 if(items.length-k>=30){const rows=items.splice(k),top=rows[0].y;return {items,h:top,rows,tall:rows[0].h};}
 return {items,h:y,rows:[],tall:0};
}
/** The parts of a page that this makes, in the place that it is given. */
export function laid(got,{id='form',x,y,w,h,to}){
 const out=[],head=got.rows.length?Math.min(got.h,h*.5):h;if(got.items.length)out.push({id,k:'free',x,y,w,h:head,clip:1,pad:16,items:got.items,...(to?{to}:{})});
 if(got.rows.length)out.push({id:id+'-rows',k:'wall',x,y:y+got.h,w,h:h-got.h,cw:got.wide||w,ch:got.tall,gx:13,gy:got.cols?13:11,cols:got.cols||1,keep:got.cols?0:3,clip:1,pad:16,total:got.rows.length,items:got.rows,...(to?{to}:{})});return out;
}
