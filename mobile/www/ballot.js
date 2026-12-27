/* The choices of a vote in the room. The person looks for them, or the assistant brings them, and they wait here until the vote starts. */
import {lib,pic} from './library.js';
import {el,button,icon,sheet,closeSheet,note} from './ui.js';
import {joined} from './tongue.js';
export const MOST=12;
const KIND={movie:'فيلم',series:'مسلسل'},nameOf=x=>String(typeof x==='string'?x:x?.t||'').replace(/\s+/g,' ').trim().slice(0,80);
/** The search of the library in a sheet: chips of the kinds, the posters, and the rest when it is asked for. */
export function finder(body,{room,has,pick,free=true,helper=null}){
 const find=el('div','find-line'),input=el('input','seek'),kinds=el('div','kinds'),out=el('div','finds');let kind='',turn=0,wait;
 input.type='search';input.placeholder='ابحث عن فيلم أو مسلسل';input.setAttribute('aria-label','ابحث عن فيلم أو مسلسل');input.enterKeyHint='search';input.autocomplete='off';input.onkeydown=e=>{if(e.key==='Enter')input.blur();};
 find.append(input);if(helper)find.append(button('round g','اختر مع المساعد','spark',()=>{closeSheet();helper();}));
 for(const [k,t] of [['','الكل'],['movie','أفلام'],['series','مسلسلات']]){const x=button('chip',t,'',()=>{kind=k;for(const c of kinds.children)c.setAttribute('aria-pressed',String(c===x));look();});x.setAttribute('aria-pressed',String(!k));kinds.append(x);}
 const mark=()=>{for(const x of out.querySelectorAll('.found-row'))x.setAttribute('aria-checked',String(has(x.row)));};
 const line=r=>{
  const x=el('button','row found-row'),art=el('span','thumb'),src=pic(r.l,160),t=el('span'),n=el('strong','',r.t);x.type='button';n.dir='auto';art.append(el('b','',Array.from(r.t)[0]||''));if(src){const i=new Image();i.alt='';i.loading='lazy';i.onerror=()=>i.remove();i.src=src;art.append(i);}
  t.append(n);const facts=joined([KIND[r.k],r.y,r.r?'★ '+r.r.toFixed(1):'']);if(facts)t.append(el('small','',facts));x.append(art,t);x.setAttribute('role','checkbox');x.row=r.k?r:r.t;x.onclick=()=>pick(x.row);return x;
 };
 const look=async()=>{
  const mine=++turn,q=input.value.trim();let rows=[],more=null;
  if(q.length<2){
   const f=lib.now?await lib.front().catch(()=>null):null,seen=new Set(),all=[...(free?(room()?.state?.wishes||[]).filter(w=>w.text).map(w=>({t:w.text})):[]),...(lib.now?[...lib.loved('movie'),...lib.loved('series')]:[]),...(f?.lead||[]),...(f?.shelves||[]).flatMap(x=>x.rows)];
   rows=all.filter(r=>{const t=nameOf(r);return t&&r.k!=='live'&&(!kind||!r.k||r.k===kind)&&!seen.has(t)&&seen.add(t);}).slice(0,40);
  }else{
   const r=lib.now?await lib.find(q).catch(()=>null):null;if(r)for(const k of kind?[kind]:['movie','series'])rows.push(...r[k].rows);
   if(r&&kind&&r[kind].total>r[kind].rows.length)more=()=>lib.list(kind,{text:q,from:r[kind].rows.length,n:200});
  }
  if(mine!==turn)return;out.replaceChildren(...rows.map(line));out.scrollTop=0;
  // A name that the library does not have can be voted for as well.
  if(free&&q.length>1&&!rows.some(r=>nameOf(r)===nameOf(q))){const x=button('row as-is','','',()=>{if(pick(q)!==false){input.value='';look();}}),n=el('strong','',nameOf(q)),t=el('span');n.dir='auto';t.append(n,el('small','','إضافة بهذا الاسم'));x.append(t);out.append(x);}
  if(more)out.append(button('row','عرض الباقي','',e=>{e.target.remove();more().then(m=>{if(mine===turn){out.append(...m.rows.map(line));mark();}}).catch(()=>{});}));
  if(!out.childElementCount)out.append(el('p','soft',free?'اكتب اسم ما تريد التصويت عليه':'اكتب اسم ما تبحث عنه'));mark();
 };
 input.oninput=()=>{clearTimeout(wait);wait=setTimeout(look,160);};body.append(find,kinds,out);return {look,mark};
}
/** `room` gives the state of the room and its line, or null when this person may not open a vote. */
export function ballot({room,helper}){
 const picked=new Map(),asked=new Map(),rounds=()=>'order' in (room()?.state||{}),most=()=>rounds()?MOST:5;let paint=null;
 const box={
  get list(){return [...picked.keys()];},has:x=>picked.has(nameOf(x)),get can(){return !!room()?.state?.manager;},get most(){return most();},get rounds(){return rounds();},get open(){const s=room()?.state;return !!(s?.votes&&!s.votes.closed||s?.order&&!s.order.closed);},
  /** The title in the library behind a choice that was voted for. */
  row:text=>asked.get(text)||null,
  add(x){const t=nameOf(x);if(!t)return false;if(picked.has(t)){if(typeof x!=='string')picked.set(t,x);return true;}if(picked.size>=most())return false;picked.set(t,typeof x==='string'?null:x);paint?.();return true;},
  drop(x){const had=picked.delete(nameOf(x));if(had)paint?.();return had;},
  toggle(x){if(box.has(x)){box.drop(x);return true;}if(box.add(x))return true;note(rounds()?'الحد الأقصى للتصويت 12 خيارا':'الحد الأقصى للتصويت خمسة خيارات');return false;},
  clear(){picked.clear();paint?.();},
  async start(steps=2){
   const r=room();if(!box.can)return {ok:false,error:'No watch party is open here, or this person may not open a vote.'};if(box.open){note('يوجد تصويت مفتوح. أغلقه أولا');return {ok:false,error:'A vote is already open. It has to be closed first.'};}if(picked.size<2)return {ok:false,error:'A vote needs at least two choices.'};
   const options=box.list;for(const [t,row] of picked)if(row)asked.set(t,row);
   try{const s=await r.line.social(rounds()?{op:'openRounds',options,steps}:{op:'openVote',options});if(s?.error){note(s.error);return {ok:false,error:s.error};}}catch{note('تعذر الإرسال. أعد المحاولة');return {ok:false,error:'The room did not answer.'};}
   picked.clear();closeSheet();note('بدأ التصويت');return {ok:true,started:options};
  },
  /** A vote on the order of the playlist that is there. */
  async order(){const r=room();if((r.state.queue||[]).length<2)return {ok:false,error:'Fewer than two titles wait after this film.'};try{await r.line.social({op:'openOrder'});return {ok:true,voting_on:r.state.queue.map(x=>x.t)};}catch{return {ok:false,error:'The room did not answer.'};}},
  show(){
   if(!box.can)return;if(box.open)return note('يوجد تصويت مفتوح. أغلقه أولا');
   const b=sheet('ماذا نشاهد بعده؟',body=>{
    const chosen=el('div','chosen'),go=button('main','بدء التصويت','',()=>box.start(2)),once=button('row','مرحلة واحدة، وينفذ الأعلى مباشرة','',()=>box.start(1));once.hidden=!rounds();body.append(chosen);
    const f=finder(body,{room,helper,has:x=>box.has(x),pick:x=>typeof x==='string'&&box.has(x)?false:box.toggle(x)});body.append(go,once);
    paint=()=>{
     if(!body.isConnected&&chosen.childElementCount){paint=null;return;}
     chosen.replaceChildren(...[...picked].map(([t,r])=>{const x=el('button','pick-chip g'),n=el('span','',t);n.dir='auto';x.type='button';x.setAttribute('aria-label','إزالة '+t);const src=r?pic(r.l,96):'';if(src){const i=new Image();i.alt='';i.onerror=()=>i.remove();i.src=src;x.append(i);}x.append(n);x.insertAdjacentHTML('beforeend',icon('close'));x.onclick=()=>box.drop(t);return x;}));
     if(!picked.size)chosen.append(el('p','soft',rounds()?'اختر من 2 إلى 12، من مكتبتك أو بأي اسم':'اختر من ٢ إلى ٥، من مكتبتك أو بأي اسم'));f.mark();
     go.disabled=once.disabled=picked.size<2;go.textContent=rounds()?'تصويت على مرحلتين':picked.size?`بدء التصويت على ${picked.size}`:'بدء التصويت';
    };
    paint();f.look();
   });b.classList.add('is-ballot');
  }};
 return box;
}
