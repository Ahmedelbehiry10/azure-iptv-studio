/* What is watched one after the other: the playlists that are kept on this phone, and the line of the evening in the room.
 * An entry is a film, a channel, a whole show or one episode of it. */
import {lib,pic} from './library.js';
import {el,button,round,sheet,closeSheet,note,icon} from './ui.js';
import {finder} from './ballot.js';
const LISTS=60,ROWS=500,KIND={movie:'فيلم',series:'مسلسل',live:'قناة'};
const slim=({t,i,l,y,k,e,u,ua,rf,acc})=>({t,i,l,y,k,e,u,ua,rf,acc:acc||lib.now?.id}),part=({i,s,e,x,u,m})=>({i,s,e,x,u,m});
export const entry=(r,ep)=>({row:slim(r),...(ep?{ep:part(ep)}:{})}),titleOf=x=>x.ep?`${x.row.t} · ${x.ep.s}×${x.ep.e}`:x.row.t;
const same=(a,b)=>a.row.k===b.row.k&&String(a.row.i)===String(b.row.i)&&a.row.acc===b.row.acc&&String(a.ep?.i??'')===String(b.ep?.i??''),fits=x=>!!x?.row&&typeof x.row.t==='string'&&x.row.i!=null&&!!KIND[x.row.k];
/** What was kept, without what cannot be understood. */
export const clean=v=>(Array.isArray(v)?v:[]).filter(p=>p&&p.id&&typeof p.name==='string').slice(0,LISTS).map(p=>({id:String(p.id),name:p.name.slice(0,60),rows:(Array.isArray(p.rows)?p.rows:[]).filter(fits).slice(0,ROWS)}));
let all=[],app=null;try{all=clean(JSON.parse(localStorage.getItem('infinity.lists')||'[]'));}catch{}
const keep=()=>{try{localStorage.setItem('infinity.lists',JSON.stringify(all));return true;}catch{note('مساحة الحفظ خلصت. امسح قايمة قديمة');return false;}};
/** Whole shows become their episodes. What belongs to another subscription is left out. */
export async function spread(rows){
 const out=[];for(const x of rows){if(x.row.acc&&x.row.acc!==lib.now?.id)continue;if(x.row.k!=='series'||x.ep){out.push(x);continue;}const a=await lib.about(x.row).catch(()=>null);for(const e of (a?.seasons||[]).flatMap(s=>s.list))out.push({row:x.row,ep:e});}return out;
}
export const lists={
 get all(){return all;},get:id=>all.find(p=>p.id===id),named:text=>{const w=String(text||'').trim().toLowerCase();return all.find(p=>p.name.toLowerCase()===w)||all.find(p=>w&&p.name.toLowerCase().includes(w));},
 make(name,rows=[]){name=String(name||'').replace(/\s+/g,' ').trim().slice(0,60);if(!name||all.length>=LISTS)return null;const p={id:Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36),name,rows:rows.slice(0,ROWS)};all=[p,...all];return keep()?p:null;},
 add(id,x){const p=lists.get(id);if(!p||p.rows.length>=ROWS)return false;if(p.rows.some(y=>same(x,y)))return true;p.rows.push(x);return keep();},
 move(id,n,to){const p=lists.get(id);if(!p||to<0||to>=p.rows.length)return;p.rows.splice(to,0,...p.rows.splice(n,1));keep();},
 drop(id,n){const p=lists.get(id);if(p){p.rows.splice(n,1);keep();}},name(id,name){const p=lists.get(id);name=name.trim().slice(0,60);if(p&&name){p.name=name;keep();}},
 remove(id){all=all.filter(p=>p.id!==id);keep();},
 async play(id,n=0){const p=lists.get(id);if(!p?.rows.length)return {ok:false,error:'This playlist is empty.'};const rest=p.rows.slice(n);if(app.hosting){app.line.put(rest);app.go('room');return {ok:true,put_in_the_line_of_the_room:rest.length};}note('بنجهّز القايمة');const run=await spread(rest);if(!run.length){note('اللي في القايمة مش من الاشتراك الشغال');return {ok:false,error:'Its titles belong to another subscription.'};}app.run(run);return {ok:true,playing:titleOf(run[0]),titles:run.length};}
};
const art=x=>{const a=el('span','thumb'),src=pic(x.ep?.l||x.row.l,160);a.append(el('b','',Array.from(x.row.t)[0]||''));if(src){const i=new Image();i.alt='';i.loading='lazy';i.onerror=()=>i.remove();i.src=src;a.append(i);}return a;};
const many=n=>n===1?'عنوان واحد':n===2?'عنوانين':n<11?`${n} عناوين`:`${n} عنوان`;
/** One line of an order that a finger may change. */
export function ordered(x,n,count,{go,move,drop,mark=''}){
 const w=el('div','order-row'),b=el('button','row found-row'),t=el('span'),h=el('strong','',titleOf(x));b.type='button';h.dir='auto';t.append(h,el('small','',mark||KIND[x.row.k]));b.append(art(x),t);b.onclick=go;
 const up=round('up','قدّمه خطوة',()=>move(n,n-1),''),down=round('down','أخّره خطوة',()=>move(n,n+1),'');up.disabled=!n;down.disabled=n>=count-1;w.append(b,up,down,round('close','شيله من القايمة',()=>drop(n),''));return w;
}
/** Asks for a name, and gives it. */
export function naming(title,now,go){sheet(title,box=>{const f=el('form','ask-link'),i=el('input'),b=button('main','احفظ','',()=>{});b.type='submit';i.maxLength=60;i.value=now;i.placeholder='مثال: أفلام الخميس';i.setAttribute('aria-label','اسم القايمة');f.noValidate=true;f.append(i,b);f.onsubmit=e=>{e.preventDefault();const v=i.value.trim();if(!v)return i.focus();closeSheet();go(v);};box.append(f);setTimeout(()=>i.focus(),380);});}
/** The key beside a title: into which list? */
export function putAway(r,ep=null,give=null){
 const x=entry(r,ep),done=name=>{closeSheet();note(`بقى في «${name}»`);};
 sheet('ضيفه على قايمة',box=>{
  if(app.hosting&&r.k!=='live')box.append(button('main','قايمة السهرة','',()=>{closeSheet();app.line.put([x]);}));
  const make=el('button','row');make.type='button';make.innerHTML=icon('plus');make.append(el('span','','قايمة جديدة'));make.onclick=()=>naming('قايمة جديدة','',v=>{const p=lists.make(v,[x]);if(p)done(p.name);});box.append(make);
  for(const p of all){const b=el('button','row'),t=el('span'),n=el('strong','',p.name),had=p.rows.some(y=>same(x,y));b.type='button';n.dir='auto';t.append(n,el('small','',had?'موجود فيها':many(p.rows.length)));b.append(t);b.onclick=()=>{if(lists.add(p.id,x))done(p.name);else note('القايمة دي اتملت');};box.append(b);}
  if(give)box.append(button('row','ابعت لينك الحلقة','',()=>{closeSheet();give();}));
 });
}
/** The search, where a press adds or takes away. `has` and `toggle` speak of rows of the library. */
export function gather(title,{has,toggle,room=()=>null,end='تمام'}){
 const b=sheet(title,body=>{const f=finder(body,{room,has,pick:r=>{toggle(r);f.mark();},free:false});body.append(button('main',end,'',()=>closeSheet()));f.look();});b.classList.add('is-ballot','is-gather');
}
/** Which of the kept lists? */
export function whichList(go){
 if(!all.length)return note('لسه ما عملتش قوايم. افتح أي فيلم ودوس على زرار القايمة');
 sheet('هات قايمة محفوظة',box=>{for(const p of all.filter(p=>p.rows.length)){const b=el('button','row'),t=el('span'),n=el('strong','',p.name);b.type='button';n.dir='auto';t.append(n,el('small','',many(p.rows.length)));b.append(t);b.onclick=()=>{closeSheet();go(p);};box.append(b);}});
}

/* ---- the page ---- */
let open='';
export function paintLists(){
 const s=app.S.lists,p=lists.get(open),scroll=el('div','scroll'),again=paintLists;if(!p)open='';
 const bar=(name,...ends)=>{const h=el('h2','',name);if(p)h.dir='auto';const e=el('span','ends');e.append(...ends);return app.bar(round('home','رجوع',()=>app.back()),h,e);};
 if(p){
  const top=el('div','list-top'),rows=el('div','order');top.append(button('main','شغّل القايمة','',()=>lists.play(p.id)));top.firstChild.disabled=!p.rows.length;top.append(round('plus','ضيف أفلام ومسلسلات',()=>gather('ضيف للقايمة',{has:r=>p.rows.some(y=>same(entry(r),y)),toggle:r=>{const x=entry(r),n=p.rows.findIndex(y=>same(x,y));if(n>=0)lists.drop(p.id,n);else lists.add(p.id,x);again();}})),
   round('gear','اسم القايمة ومسحها',()=>sheet(p.name,box=>box.append(button('row','غيّر الاسم','',()=>naming('اسم القايمة',p.name,v=>{lists.name(p.id,v);again();})),button('row is-bad','امسح القايمة','',()=>sheet('تمسح القايمة؟',b=>b.append(el('p','soft','الأفلام نفسها هتفضل في مكتبتك'),button('row is-bad','أيوه، امسحها','',()=>{closeSheet();lists.remove(p.id);open='';again();}),button('row','لأ، سيبها','',()=>closeSheet()))))))));
  p.rows.forEach((x,n)=>rows.append(ordered(x,n,p.rows.length,{go:()=>lists.play(p.id,n),move:(a,b)=>{const y=scroll.scrollTop;lists.move(p.id,a,b);again();s.querySelector('.scroll').scrollTop=y;},drop:k=>{const y=scroll.scrollTop;lists.drop(p.id,k);again();s.querySelector('.scroll').scrollTop=y;},mark:x.row.acc!==lib.now?.id?'من اشتراك تاني':''})));
  if(!p.rows.length)rows.append(el('p','soft','القايمة فاضية. دوس + وضيف اللي نفسك فيه'));scroll.append(top,rows,el('div','dock-gap'));s.replaceChildren(bar(p.name),scroll);return;
 }
 const box=el('div','shelf');for(const x of all){const b=el('button','list-card'),fan=el('span','fan'),n=el('strong','',x.name);b.type='button';n.dir='auto';fan.append(...x.rows.slice(0,3).map(art));if(!x.rows.length)fan.innerHTML=icon('list');b.append(fan,n,el('small','',x.rows.length?many(x.rows.length):'فاضية لسه'));b.onclick=()=>{open=x.id;again();s.querySelector('.scroll').scrollTop=0;};box.append(b);}
 if(!all.length)box.append(el('p','soft','اعمل قايمة لأفلامك أو لحلقات ورا بعض، وشغّلها كلها بدوسة، لوحدك أو في السهرة'));
 scroll.append(box,el('div','dock-gap'));s.replaceChildren(bar('قوائم التشغيل',round('plus','قايمة جديدة',()=>naming('قايمة جديدة','',v=>{const p=lists.make(v);if(p){open=p.id;again();}}))),scroll);
}
/** One step back inside the page. */
export const listsBack=()=>{if(!open)return false;open='';paintLists();return true;};
export function listsPages(x){app=x;}
