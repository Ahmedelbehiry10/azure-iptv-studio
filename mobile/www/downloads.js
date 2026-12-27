/* The films that are kept on the phone. The shell brings them and tells how far they came; here is the list, and the ways into it. */
import {shell} from './shell.js';
import {lib,pic} from './library.js';
import {el,button,round,sheet,closeSheet,note,icon} from './ui.js';
const WHY={line:'النت قطع. هنكمّل لما يرجع',gone:'الملف مش موجود',refused:'السيرفر رفض. ممكن الاشتراك شغال على جهاز تاني',server:'السيرفر عنده مشكلة',format:'الفيلم ده محمي ومش بيتنزّل',full:'مساحة الموبايل خلصت',address:'الفيلم ده مش بيتنزّل'};
const clean=s=>s.toLowerCase().replace(/[^a-z0-9]/g,''),size=b=>b>=1e9?(b/1e9).toFixed(1)+' جيجا':Math.max(1,Math.round(b/1e6))+' ميجا',shareOf=s=>s.size>0?Math.min(100,Math.round(s.got/s.size*100)):0;
let list=[],ears=new Set(),app=null;
const hear=all=>{list=all||[];for(const e of [...ears])e();};
shell.on('saves',m=>{try{hear(JSON.parse(m.text));}catch{}});
const keyOf=(r,ep)=>clean((r.acc||lib.now?.id||'')+r.k+(ep||r).i);
export const saves={
 async start(){hear(await shell.saves());},get list(){return list;},hear(go){ears.add(go);return()=>ears.delete(go);},
 of(r,ep){const id=keyOf(r,ep);return list.find(s=>s.id===id)||null;},
 /** The number of the copy that lies on the phone, for the player. */
 done(r,ep){const s=this.of(r,ep);return s?.state==='done'?s.id:'';},
 async add(r,ep=null){
  if(r.k==='live'||ep===null&&r.k==='series')return {ok:false,error:'Only a film or an episode can be downloaded.'};const had=this.of(r,ep);if(had?.state==='done')return {ok:true,already:true};
  // The page of a film knows its ending better than the list does, and the server has no other file.
  const x=ep?{...ep}:{...r},{t,i,l,y,k,u,ua,rf}=r;if(!ep&&!u&&(!r.acc||r.acc===lib.now?.id))x.e=(await lib.about(r).catch(()=>null))?.ext||r.e;const e=ep?r.e:x.e,row={t,i,l,y,k,e,u,ua,rf,acc:r.acc||lib.now.id,...(ep?{ep:{i:ep.i,s:ep.s,e:ep.e,x:ep.x,u:ep.u,m:ep.m}}:{})};
  try{await shell.save({account:row.acc,type:k,i:x.i,e:ep?x.x||'':x.e||'',u:x.u||'',ua:x.ua||'',rf:x.rf||'',title:ep?`${t} ${ep.s}×${ep.e}`:t,row});hear(await shell.saves());return {ok:true};}catch(err){return {ok:false,error:'The phone could not begin the download.',why:err.message};}
 },
 /** One that did not come is asked for as if it were new, since its address may have been wrong. */
 again(s){const {ep,...r}=s.row||{};return (s.state==='lost'||!s.got)&&r.k?this.add(r,ep||null):shell.saveDo(s.id,'go').catch(()=>{});}
};
const play=s=>{const {ep,...r}=s.row;app.play(r,ep||null);};
/** What stands on a button of a title: nothing yet, how far it came, or that it is there. */
export function saveKey(r,ep=null,cls='g'){
 const b=round('save','نزّله على الموبايل',async()=>{const s=saves.of(r,ep);if(s)return about(s);const x=await saves.add(r,ep);note(x.ok?'بدأ التنزيل. هتلاقيه في «تنزيلاتي»':WHY[x.why]||'ما قدرناش نبدأ التنزيل');},cls);b.classList.add('save-key');
 const draw=()=>{if(!b.isConnected&&b.dataset.seen){off();return;}if(b.isConnected)b.dataset.seen='1';const s=saves.of(r,ep),state=s?.state||'',key=state==='done'?'check':'save';if(b.dataset.key!==key){b.dataset.key=key;b.innerHTML=icon(key);}b.dataset.state=state;b.style.setProperty('--at',(s?shareOf(s):0)+'%');b.setAttribute('aria-label',!s?'نزّله على الموبايل':state==='done'?'متنزّل على الموبايل':`بيتنزّل ${shareOf(s)}%`);};
 const off=saves.hear(draw);draw();return b;
}
function about(s){
 sheet(s.title,box=>{const go=(t,cmd,cls='')=>box.append(button('row '+cls,t,'',()=>{closeSheet();void shell.saveDo(s.id,cmd).catch(()=>{});}));
  if(s.state==='done')box.append(button('main','شغّله من الموبايل','',()=>{closeSheet();play(s);}));else if(s.state==='run'||s.state==='wait')go('وقّف شوية','rest');else box.append(button('row','كمّل التنزيل','',()=>{closeSheet();void saves.again(s);}));
  box.append(button('row','كل تنزيلاتي','',()=>{closeSheet();app.go('downloads');}));go(s.state==='done'?'امسحه من الموبايل':'الغي التنزيل','remove','is-bad');});
}
const WORD=s=>s.state==='done'?size(s.size):s.state==='run'?[shareOf(s)+'%',s.size>0?`${size(s.got)} من ${size(s.size)}`:size(s.got),s.speed>0?size(s.speed)+' في الثانية':''].filter(Boolean).join('، '):s.state==='wait'?'مستني دوره':s.state==='rest'?`واقف عند ${shareOf(s)}%`:WHY[s.why]||'التنزيل وقف';
export function paintDownloads(){
 const s=app.S.downloads,rows=el('div','kept'),sum=el('p','soft'),scroll=el('div','scroll'),had=new Map();scroll.append(sum,rows,el('div','dock-gap'));s.replaceChildren(app.bar(round('home','رجوع',()=>app.back()),el('h2','','تنزيلاتي'),el('span','round')),scroll);
 const draw=()=>{
  if(!rows.isConnected){off();return;}const all=[...list].sort((a,b)=>(a.state==='done')-(b.state==='done')||b.at-a.at),done=all.filter(x=>x.state==='done');
  sum.textContent=!all.length?'مفيش حاجة متنزّلة. افتح أي فيلم أو حلقة ودوس على زرار التنزيل، وتتفرج عليه من غير نت':done.length?`${done.length===1?'عمل واحد':done.length===2?'عملين':done.length+(done.length<11?' أعمال':' عمل')} على الموبايل، ${size(done.reduce((n,x)=>n+x.size,0))}`:'';
  for(const [id,w] of had)if(!all.some(x=>x.id===id)){w.remove();had.delete(id);}
  all.forEach((x,n)=>{let w=had.get(x.id);if(!w){w=el('div','kept-row');const b=el('button','kept-go'),a=el('span','art'),t=el('span'),h=el('strong','',x.title);b.type='button';h.dir='auto';a.append(el('b','',x.row?.t||''));const src=pic(x.row?.l,240);if(src){const i=new Image();i.alt='';i.onload=()=>a.classList.add('is-in');i.onerror=()=>i.remove();i.src=src;a.append(i);}t.append(h,el('small'),el('i','kept-line'));b.append(a,t);const k=round('pause','',()=>{},'');w.append(b,k);had.set(x.id,w);}
   if(rows.children[n]!==w)rows.insertBefore(w,rows.children[n]||null);w.dataset.state=x.state;w.style.setProperty('--at',shareOf(x)+'%');w.querySelector('small').textContent=WORD(x);const b=w.firstChild,k=w.lastChild,done=x.state==='done',runs=x.state==='run'||x.state==='wait',name=done?'bin':runs?'pause':'play';
   b.onclick=()=>done?play(x):about(x);if(k.dataset.key!==name){k.dataset.key=name;k.innerHTML=icon(name);k.setAttribute('aria-label',done?'امسحه من الموبايل':runs?'وقّف شوية':'كمّل التنزيل');}
   k.onclick=()=>done?sheet('تمسحه من الموبايل؟',box=>{const p=el('p','soft',x.title);p.dir='auto';box.append(p,button('row is-bad','أيوه، امسحه','',()=>{closeSheet();void shell.saveDo(x.id,'remove').catch(()=>{});}),button('row','لأ، سيبه','',()=>closeSheet()));}):void(runs?shell.saveDo(x.id,'rest').catch(()=>{}):saves.again(x));});
 };const off=saves.hear(draw);draw();
}
export function downloads(x){app=x;void saves.start();}
