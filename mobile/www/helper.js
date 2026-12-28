/* The assistant on the phone: closed until it is called. Then a ball of light listens, talks and holds up posters that turn with its words. */
import {shell} from './shell.js';
import {lib,pic} from './library.js';
import {entry} from './lists.js';
import {watch} from './watch.js';
import {helpSports} from './sports.js';
import {openTitle,resume,playPart,openNow,refresh} from './pages.js';
import {lens} from './lens.js';
import {dot} from './dot.js';
import {el,button,round,sheet,closeSheet,note,icon,facts as pieces,opt,pick} from './ui.js';
import {onTv,tv} from './set.js';
import {frontDoor} from './frontdoor.js';
import {talker} from './shared/talk.js';
import {spots} from './shared/speech-script.js';
import {appHands} from './shared/app-hands.js';
import {sense} from './sense.js';
import {orders} from './orders.js';
import {setting} from './setting.js';
import {genresOf} from './desktop/smart-search.mjs';
import {tongue,say} from './tongue.js';
import {partAt} from './shared/loose.js';
/** The names that are likely to be said now: what the person watches and loves, what is on the screen, and what this app speaks of. */
const likely=()=>[...new Set([...shelf.map(s=>nameOf(s.row)),...lib.going().map(s=>s.row.t),...lib.loved().slice(0,30).map(r=>r.t),...helpSports.sides(),...app.lists.all.map(p=>p.name)].map(x=>String(x||'').replace(/\[[^\]]*\]|\([^)]*\)/g,' ').replace(/\s+/g,' ').trim()).filter(x=>x.length>1&&x.length<60))].slice(0,90);
const REASONS={'no-key':'يلزم مفتاح Gemini أولا',denied:'رفضت Google المفتاح. راجعه في صفحة «حسابي»',limit:'انتهى حد Google المجاني لليوم. أعد المحاولة لاحقا',credit:'نفد رصيد المفتاح لدى Google','none-listed':'لا يتوفر نموذج مناسب لهذا المفتاح',offline:'لا يوجد اتصال بالإنترنت',service:'خدمة Google لا تستجيب الآن. أعد المحاولة',permission:'اسمح باستخدام الميكروفون من إعدادات الهاتف، أو اكتب طلبك',microphone:'الميكروفون لا يعمل. اكتب طلبك',quiet:'توقفت بعد فترة صمت. نادني متى شئت',deaf:'لا تتوفر خدمة التعرف على الكلام في هذا الهاتف. اكتب طلبك',silent:'لم أسمع شيئا. اضغط الميكروفون وتحدث'};
if(onTv)REASONS.microphone=REASONS.deaf=REASONS.permission='تحدث من الهاتف، أو اكتب هنا';
const why=r=>REASONS[r]||REASONS.service,KIND={movie:'فيلم',series:'مسلسل',live:'قناة'},BYE=/^(?:سلام|باي|خلاص|شكرا|شكرًا|اقفل|اسكت|مع السلامه|مع السلامة|bye|goodbye|stop)(?:\s+(?:خلاص|باي|سلام|يا\s+\S+|you))?[.!؟\s]*$/i,START=[['رشح لي فيلما لليلة','find'],['مباريات اليوم','ball'],['تابع ما كنت أشاهده','play'],['ما أفضل الأعمال الكوميدية؟','smile']];
let app,worker=null,serial=0,ear=null,key='',ready=null;const waits=new Map();
const line=()=>{if(!worker){worker=new Worker('mind.js',{type:'module'});worker.onmessage=({data})=>{if(data.talk)return ear?.(data.talk);const w=waits.get(data.id);waits.delete(data.id);w?.(data.ok);};worker.onerror=()=>{for(const w of waits.values())w({ok:false,reason:'service'});waits.clear();};}return worker;};
const ask=(op,x={})=>new Promise(ok=>{const id=++serial;waits.set(id,ok);line().postMessage({...x,op,id});}),tell=(op,x={},give=[])=>line().postMessage({...x,op},give);
const VOICES=[['Leda','أنثى 1'],['Aoede','أنثى 2'],['Charon','ذكر 1'],['Orus','ذكر 2']],speaker=()=>{const had=localStorage.getItem('infinity.speaker');return VOICES.some(v=>v[0]===had)?had:'Leda';},man=()=>['Charon','Orus'].includes(speaker());
const armed=()=>ready||=shell.mind().catch(()=>'').then(async k=>{key=k;if(k)await ask('key',{key:k});return !!k;});

/* ---- what it shows ---- */
const box=el('div','mind'),veil=el('i','veil'),hues=el('i','hues'),canvas=el('canvas'),ring=el('div','cards'),said=el('p','said'),mine=el('p','mine soft'),acts=el('div','mind-acts'),starts=el('div','starts'),tally=button('row tally','','',()=>finish()),form=el('form','talk-line'),input=el('input','seek');
/** On a phone it is one dot until it is called, and stays that dot over a film and over a page that it has opened. Its words stand beside it. */
const still={on(){},off(){},level(){},think(){},look(){}},big=onTv?still:lens(canvas),spot=onTv?null:dot({tap:()=>{if(on&&small)return ['listening','speaking','thinking','opening'].includes(now)?finish():start();if(app.now()==='watch')return here();open();},hold:()=>{if(on&&small){small=false;ball.on();paint();}else open();}});
const ball={on(){big.on();},off(){big.off();},level(v){big.level(v);tv.level?.(v);spot?.ball.level(v);},think(v){big.think(v);spot?.ball.think(v);},look(l){big.look(l);}};
let lull=0,on=false,small=false,found=[],shelf=[],lit=0,hung='',messages=[],busy=null,typing=null,now='asleep',answer='',heard='',ending=null,led={ref:0,at:0},pointed='',byHand=false,openRef=0,openAt=0,reached=0,hint='',asked=false,phone=null,spent=0,voting=false,turns=0,lastHeard='',aloud='';
const nameOf=r=>r.type==='match'?helpSports.nameOf(r.match):r.t,ways=r=>r.type==='match'?[r.match.home?.name,r.match.away?.name,r.match.title].filter(Boolean):[r.t],keyOf=r=>r.type==='match'?'m'+r.match.id:r.k+r.i;
/** Numbers the titles. One that was found before keeps its number. */
const keep=rows=>rows.map(row=>{let k=found.findIndex(f=>keyOf(f)===keyOf(row));if(k<0)k=found.push(row)-1;else found[k]=row;return {ref:k+1,row};});
const at=ref=>ref?found[ref-1]||null:shelf.length&&on&&!small?shelf[lit]?.row:app.now()==='title'?openNow():helpSports.front()?{type:'match',match:helpSports.front()}:watch.row;
/** It listens where it is, and the film stays in sight. */
function here(){if(on)return;app.quiet?.(true);on=small=true;app.look=document.documentElement.dataset.look;ball.look(app.look);paint();armed().then(()=>{if(on)start();});}
function open(){if(!on)app.quiet?.(true);if(on&&small){small=false;ball.on();paint();return;}if(on)return;on=true;small=false;document.activeElement?.blur?.();app.look=document.documentElement.dataset.look;ball.look(app.look);paint();ball.on();armed().then(k=>{if(!on)return;if(k)start();else paint();});}
/** Google's own line when there is a key with something left in it, and the ears of the phone when there is not. */
function start(){asked=true;if(key&&Date.now()>spent)void talk.start();else void byPhone();}
const PLAIN=['home','movies','series','live','sports','title','find','me','downloads','lists'];
function stand(){
 const at=app.now(),film=at==='watch',talks=on&&small,dock=['home','movies','series','live','sports','me','downloads','lists'].includes(at),bar=document.body.classList.contains('is-hosting')||document.body.classList.contains('is-tv')&&!film;
 box.classList.toggle('is-on',on&&!small);if(small&&on)big.off();if(talks?words.parentNode!==spot.said:words.parentNode===spot.said)talks?spot.said.append(words):canvas.after(words);spot.said.classList.toggle('is-on',talks&&!!(said.textContent||state.textContent||mine.textContent));
 // Under the head of these pages, so that it never stands on the keys at their foot.
 const head=at==='title'||!!document.querySelector(`.s-${at}>.start`);
 spot.set({on:talks||!on&&(film||PLAIN.includes(at)),live:talks&&(now!=='asleep'||!!busy),film,low:film?0:(dock?74:0)+(bar?62:0),high:film?0:head?56:0});
 // What was said goes by itself, and the dot is alone again.
 clearTimeout(lull);if(talks&&now==='asleep'&&!talk.on&&!phone&&!busy)lull=setTimeout(()=>{if(on&&small)finish();},8000);
}
function paint(){
 document.body.classList.toggle('has-mind',on&&!small);box.classList.toggle('is-on',on);box.classList.toggle('is-small',small);box.classList.toggle('has-cards',!small&&shelf.length>0);box.dataset.now=now;box.inert=!on||small&&!onTv;if(spot)stand();tally.hidden=!voting||small;box.classList.toggle('is-voting',voting);if(voting)tally.textContent=app.vote.list.length?`في التصويت ${app.vote.list.length}. راجع ثم ابدأ`:'اضغط + لإضافة ما تريد التصويت عليه';
 ball.think(now==='thinking'||now==='opening');starts.hidden=small||!!shelf.length||messages.length>0||!!said.textContent||!key&&!asked;setup.hidden=small||ready===null||!!key||!on||asked;form.hidden=ready===null;const live=['listening','speaking','thinking','opening'].includes(now)&&(talk.on||!!phone);mic.classList.toggle('is-live',live&&!talk.muted);mic.setAttribute('aria-pressed',String(live&&!talk.muted));mic.setAttribute('aria-label',live?talk.muted?'تشغيل الميكروفون':'إيقاف الميكروفون':'تحدث');
 const st=hint||({opening:'لحظة واحدة',listening:talk.muted?'الميكروفون متوقف':'أستمع إليك',thinking:'أفكر',speaking:''})[now]||'';const told_=small&&!onTv&&st===REASONS.silent?'لم أسمع شيئا. المس الشعار وتحدث':st;if(state.textContent!==told_)state.textContent=told_;tv.mind?.();
}
const words=el('div','words'),state=el('p','state-word soft'),mic=button('round mic g','تحدث','mic',()=>{if(phone)return quietPhone();if(!talk.on)return start();talk.mute(!talk.muted);paint();}),setup=el('div','setup');
/** What the person said, or an answer that is there as a whole. */
function caption(words,me=false){if(me){mine.textContent=words;if(words){said.textContent='';delete said.dataset.text;}tv.mind?.();}else{spoken(words,words.length);}starts.hidden=true;}
/** The part of an answer that is being said, with its lines in place before it is heard. The words only come to light: nothing moves aside for them. */
function spoken(words,to){
 const {text,from}=partAt(words,to),cut=Math.max(0,Math.min(text.length,to-from)),end=text.slice(cut).search(/\s/),k=end<0?text.length:cut+end;starts.hidden=true;said.dir='auto';
 if(said.dataset.text!==text||!said.children.length){said.dataset.text=text;said.replaceChildren(el('span','',text.slice(0,k)),el('span','yet',text.slice(k)));said.firstChild.dataset.k=k;tv.mind?.();}
 else if(onTv)return;else if(+said.firstChild.dataset.k!==k){said.firstChild.textContent=text.slice(0,k);said.lastChild.textContent=text.slice(k);said.firstChild.dataset.k=k;}
}

/* ---- the posters ---- */
function show(rows){
 if(!rows.length)return;shelf=rows;lit=0;pointed='';byHand=false;openRef=0;small=false;ring.replaceChildren(...rows.map(cardOf));
 box.classList.remove('is-dealt');void ring.offsetWidth;box.classList.add('is-dealing');clearTimeout(settled);settled=setTimeout(()=>box.classList.remove('is-dealing'),1200);light(0);requestAnimationFrame(()=>requestAnimationFrame(()=>box.classList.add('is-dealt')));paint();
}
/** The light of a poster fills the room behind it. It is made small and soft once, and lies over the one before it, which goes only when nothing of it is seen:
 * the light of the screen then never falls and rises again. */
function glow(src){
 const lay=c=>{if(hung!==src)return;hues.append(c);const clear=()=>{while(c.isConnected&&c.previousSibling)c.previousSibling.remove();};c.onanimationend=clear;setTimeout(clear,1400);};
 if(!src)return lay(el('i'));const i=new Image();i.onerror=()=>lay(el('i'));i.onload=()=>{
  // Drawn very small and then larger again, a picture is soft by itself: a filter would hold up the cards that are turning.
  const bright=['day','gallery'].includes(app.look),of=(w,t)=>{const c=el('canvas');c.width=w;c.height=t;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';return [c,g];},[s,p]=of(9,16),[c,g]=of(54,96),k=Math.max(9/i.naturalWidth,16/i.naturalHeight),w=i.naturalWidth*k,t=i.naturalHeight*k;
  p.drawImage(i,(9-w)/2,(16-t)/2,w,t);p.fillStyle=bright?'rgba(255,255,255,.22)':'rgba(0,0,0,.26)';p.fillRect(0,0,9,16);g.drawImage(s,-6,-6,66,108);lay(c);};i.src=src;
}
let settled=0;
function cardOf({row},k){const c=el('button','mind-card'+(row.type==='match'?' is-match':row.k==='live'?' is-chan':''));c.type='button';c.setAttribute('aria-label',nameOf(row));if(row.type==='match')c.append(helpSports.duel(row.match));else{const p=el('span','pic'),src=pic(row.l,480);p.append(el('b','',Array.from(row.t)[0]||''));if(src){const i=new Image();i.alt='';i.draggable=false;i.decoding='async';i.onload=()=>i.decode().catch(()=>{}).then(()=>c.classList.add('is-in'));i.onerror=()=>i.remove();i.src=src;p.append(i);}c.append(p);}c.style.setProperty('--k',k);c.onclick=()=>{if(moved)return;if(k===lit)into(row);else{byHand=true;light(k);}};return c;}
function light(k){
 const many=shelf.length,loop=many>3;lit=loop?(k%many+many)%many:Math.max(0,Math.min(many-1,k));[...ring.children].forEach((c,n)=>{let d=n-lit;if(loop)d=((d+Math.floor((many-1)/2))%many+many)%many-Math.floor((many-1)/2);const a=Math.abs(d),s=Math.sign(d),was=c.dataset.d;c.dataset.d=d;
  // A card that goes from one end to the other does not fly across the others: it is put there unseen.
  const jump=was!==undefined&&Math.abs(d-was)>1&&!(a<2||Math.abs(was)<2);c.classList.toggle('is-put',jump);if(jump)requestAnimationFrame(()=>requestAnimationFrame(()=>c.classList.remove('is-put')));c.style.setProperty('--x',s*(a?.62+.34*(a-1):0));c.style.setProperty('--turn',-s*Math.min(1,a)*34+'deg');c.style.setProperty('--z',-a);c.style.zIndex=20-a;c.classList.toggle('is-lit',!d);c.classList.toggle('is-far',a>2);c.tabIndex=d?-1:0;});
 tv.mind?.();const {row}=shelf[lit]||{};if(!row||onTv)return;const src=row.type==='match'?'':pic(row.l,480);if(src!==hung){hung=src;glow(src);}
 const h=el('strong','',nameOf(row));h.dir='auto';const facts=pieces(el('small','soft'),row.type==='match'?[]:[KIND[row.k],row.y,row.r?'★ '+row.r.toFixed(1):'']),b=voting&&row.t&&row.k!=='live'?choose(row):round('play','تشغيل '+nameOf(row),()=>act(()=>play(row)));b.classList.add('is-main');acts.replaceChildren(el('span'),b);acts.firstChild.append(h,facts);
}
/** While a vote is being made, the key beside the poster puts the title among the choices. */
function choose(row){const has=app.vote.has(row),b=round(has?'check':'plus',(has?'إزالة من التصويت: ':'إضافة إلى التصويت: ')+row.t,()=>{app.vote.toggle(row);light(lit);paint();});b.setAttribute('aria-pressed',String(has));return b;}
let from=null,moved=false;
ring.onpointerdown=e=>{from=e.clientX;moved=false;};ring.onpointermove=e=>{if(from===null)return;const d=e.clientX-from;if(Math.abs(d)>34){moved=true;byHand=true;light(lit+(d<0?-1:1));from=e.clientX;}};ring.onpointerup=ring.onpointercancel=ring.onpointerleave=()=>{from=null;setTimeout(()=>{moved=false;},30);};
const act=async go=>{const r=await go();if(r&&!r.ok)note(r.choice_needed?'اختر القناة من صفحة المباراة':'غير متاح الآن');};
function into(row){if(voting&&row.t&&row.k!=='live'){app.vote.toggle(row);light(lit);return paint();}shrink();if(row.type==='match')helpSports.open(row.match);else if(row.k==='live')void play(row);else openTitle(row);}
/** The page under it comes to the front, and the assistant goes on in a small line of glass. */
function shrink(){if(on&&!small){small=true;paint();}}
async function play(row,season=0,episode=0,words=''){
 if(row.type==='match'){const r=await helpSports.play(row.match,words);if(r.ok)shrink();return r;}
 if(row.k==='series'&&(season||episode)){const r=await playPart(row,season,episode);if(r.ok)shrink();return r;}
 shrink();if(row.k==='live'){watch.tune(row);watch.full();}else await resume(row);return {ok:true,playing:row.t};
}

/** For the page of a television (theatre.js): what is said and shown now, and what can be done with it. */
export const mind_={get on(){return on;},get small(){return small;},get now(){return now;},get busy(){return !!busy;},get live(){return ['listening','speaking','thinking','opening'].includes(now)&&(talk.on||!!phone);},get muted(){return talk.muted;},get said(){return said.dataset.text&&said.children.length?said.dataset.text:said.textContent;},get mine(){return mine.textContent;},get state(){return state.textContent;},get shelf(){return shelf;},get lit(){return lit;},get voting(){return voting;},get tally(){return tally.textContent;},get key(){return !!key;},type:w=>void type(w),mic:()=>mic.click(),light(k){byHand=true;light(k);},into,play:r=>act(()=>play(r)),choose:row=>{app.vote.toggle(row);light(lit);paint();},chosen:row=>app.vote.has(row),done:()=>finish(),stop(){if(phone)shell.hush();else if(talk.on)talk.hush();}};
/* ---- the titles follow the voice ---- */
const names=()=>{const seen=new Set(),out=[];for(const {ref,row} of [...shelf,...found.map((row,k)=>({ref:k+1,row}))])for(const name of ways(row))if(!seen.has(name)){seen.add(name);out.push({ref,name});}return out;};
function bring(ref){if(small&&openRef)return;const k=shelf.findIndex(s=>s.ref===ref);if(k>=0){if(k!==lit)light(k);}else if(found[ref-1]){const one={ref,row:found[ref-1]};if(!shelf.length||small)return show([one]);
 // One more title joins the ones that are there. They are not dealt again.
 shelf=[...shelf,one];const c=cardOf(one,shelf.length-1);c.classList.add('is-put');ring.append(c);light(shelf.length-1);requestAnimationFrame(()=>requestAnimationFrame(()=>c.classList.remove('is-put')));}}
let read={k:'',hits:[]};
function follow(words,to){
 if(heard)heardDone();if(to<reached)openAt=led.at=0;reached=to;answer=words;spoken(words,to);ball.level(.5);
 const id=found.length+words;if(read.k!==id)read={k:id,hits:spots(words,names())};const hit=read.hits.filter(h=>h.at<=to+2).at(-1);if(!hit||byHand||led.ref&&led.ref!==hit.ref&&hit.at-led.at<90||small)return;const k=hit.at+':'+hit.ref;if(pointed!==k){pointed=k;bring(hit.ref);}
}
const heardDone=()=>{const w=heard.trim();heard='';if(w){lastHeard=w;turns++;messages.push({role:'user',content:w});}},saidDone=()=>{const w=answer.trim();if(w)messages.push({role:'assistant',content:w});answer='';};

/* ---- what it does ---- */
const brief=(row,ref)=>row.type==='match'?{ref,...helpSports.brief(row.match)}:{ref,name:row.t,type:row.k,...(row.y?{year:+row.y}:{}),...(row.r?{rating:row.r}:{}),...(row.g?{genres:row.g}:{}),...(lib.loves(row)?{in_favorites:true}:{})};
const hands=appHands({over:()=>{if(tv.mirror)return tv.mirror();const s=document.querySelector('.back .sheet');if(s)return [s];const p=app.S[app.now()==='fill'?'room':app.now()];return [p,document.querySelector('.dock')].filter(Boolean);},hidden:x=>['url','password'].includes(x.type)||!!x.closest('.s-join,.s-server,.setup,.mind-key'),accounts:()=>lib.accounts.map(a=>a.name),talkUi:'.mind,.summon',lastWords:()=>({turn:turns,words:lastHeard})});
const PAGE={evening:'empty',search:'find'};
async function run(step,_,stage=go=>go()){
 const t=step.tool,row=['play','details','favorite','show'].includes(t)?at(step.ref):null;if(['play','details','favorite','show'].includes(t)&&!row)return {ok:false,error:'There is no title with that number. Use find first, or matches for sports.'};
 if(t==='find'){
  if(!lib.full)return {ok:false,error:'The library is empty: the person has to add their subscription first, or it is still being read.'};const r=await lib.seek(step.find),kept=keep(r.rows.slice(0,step.find.people?.length?20:12));if(kept.length)stage(()=>show(kept));
  return {ok:true,total:r.total,titles:kept.map(({ref,row})=>brief(row,ref)),...(r.lack?.length?{not_here:r.lack}:{}),...(r.near?{note:'No title has exactly that name. These sound like it: ask whether one of them was meant.'}:{})};
 }
 if(t==='matches'){const {rows=[],...r}=await helpSports.look({when:step.when,text:step.text}),kept=keep(rows.map(match=>({type:'match',match})));if(kept.length)stage(()=>show(kept));return {...r,...(r.ok?{matches:kept.map(({ref,row})=>brief(row,ref))}:{})};}
 if(t==='standings'){const m=step.ref?found[step.ref-1]:null;if(step.ref&&m?.type!=='match')return {ok:false,error:'There is no match with that number. Use matches first.'};const r=await helpSports.standings({view:step.view,text:step.text,by:step.by,match:m?.match});if(r.ok&&r.on_screen)shrink();return r;}
 if(t==='recent'){const kept=keep(lib.going().slice(0,8).map(s=>s.row));if(kept.length)stage(()=>show(kept));return {ok:true,titles:kept.map(({ref,row})=>{const s=lib.seen(row);return {...brief(row,ref),...(s?.ep?{season:s.ep.s,episode:s.ep.e}:{}),stopped_at_minute:Math.floor((s?.t||0)/60)};})};}
 if(t==='show'){
  const ref=found.indexOf(row)+1;stage(()=>{byHand=false;led={ref,at:reached};bring(ref);});let about='';if(row.type!=='match'&&row.k!=='live')about=(await Promise.race([lib.about(row).catch(()=>null),new Promise(ok=>setTimeout(ok,2500))]))?.plot||'';return {ok:true,...brief(row,ref),...(about?{about:about.slice(0,700)}:{})};
 }
 if(t==='cards'){if(!shelf.length)return {ok:false,error:'No posters are on the screen.'};byHand=true;light(lit+(step.move==='previous'?-1:1));return {ok:true,in_front:brief(shelf[lit].row,shelf[lit].ref)};}
 if(t==='play')return play(row,step.season,step.episode,step.text);
 if(t==='details'){openRef=step.ref;into(row);return {ok:true};}
 if(t==='favorite'){if(row.type==='match')return {ok:false,error:'For a team or a competition use app with follow_sport.'};return {ok:true,in_favorites:lib.love(row)};}
 if(t==='player')return watch.act(step.player,step.value,step.text);
 if(t==='setting')return setting(app,step.key,step.value,go=>stage(()=>setTimeout(go,1800)));
 if(t==='launcher')return frontDoor(step.door,go=>stage(()=>setTimeout(go,step.door.action==='turn_off'?2500:900)));
 if(t==='theme'){if(!step.look&&(onTv||!step.tone))return {ok:false,error:onTv?'A television has no colours to choose, only gold and day.':'Unknown look.'};if(onTv&&!['gold','day'].includes(step.look))return {ok:false,error:'On the television there are two looks: gold, which is black and gold for the night, and day, which is white and gold.'};app.dress(step.look,step.tone);return {ok:true};}
 if(t==='page'){shrink();if(app.now()==='watch')watch.leave();app.go(PAGE[step.page]||step.page);return {ok:true};}
 if(['look','press','write'].includes(t)){shrink();await new Promise(ok=>setTimeout(ok,60));return t==='look'?{ok:true,...hands.look(Math.max(1,Math.trunc(step.value)||1))}:t==='press'?hands.press(step.control,step.confirmed,step.text):hands.write(step.control,step.text);}
 if(t==='app'){
  const a=step.action;if(a==='refresh_library'){if(!lib.now)return {ok:false,error:'There is no subscription yet.'};void refresh();return {ok:true,note:'It goes on by itself.'};}if(a==='open_updates'){if(!app.renewal)return {ok:false,error:'Not on this device.'};shrink();void app.renewal.open();return {ok:true};}
  if(a==='back'){if(!small&&shelf.length)shrink();else{shrink();app.back('page');}return {ok:true};}if(a==='follow_sport'||a==='unfollow_sport')return helpSports.follow(step.text,a==='follow_sport');
  if(a==='remind_match'||a==='forget_match'){const m=at(step.ref);return m?.type==='match'?helpSports.remind(m.match,a==='remind_match'):{ok:false,error:'There is no match with that number. Use matches first.'};}
  if(a==='download'||a==='share'){const r=at(step.ref);if(!r||r.type==='match')return {ok:false,error:'Name the title first with find, and give its ref.'};const [,s,e]=/(\d+)\D+(\d+)/.exec(step.text||'')||[];return app[a==='share'?'shareLink':a](r,+s||0,+e||0);}
  if(a==='follow'||a==='unfollow'){const r=at(step.ref);if(r?.k!=='series')return {ok:false,error:'Only a series can be followed.'};if(lib.now.kind!=='xtream')return {ok:false,error:'This subscription does not tell of new episodes.'};if(!!lib.follows(r)!==(a==='follow'))await lib.follow(r);return {ok:true,following:!!lib.follows(r)};}
  if(['scroll_down','scroll_up','top','bottom'].includes(a)){shrink();return hands.scroll(a);}if(a.startsWith('vote_'))return choices(a,step);if(a.startsWith('next_')||a.startsWith('list_'))return queues(a,step);return {ok:false,error:'Unknown action.'};
 }
 if(t==='end'){soon();return {ok:true};}return {ok:true};
}
/** What plays after the film of the room, and the playlists. */
async function queues(a,step){
 const words=String(step.text||'').trim(),L=app.lists;
 if(a==='next_play'){if(!app.hosting)return {ok:false,error:'No watch party of this person is open.'};if(!app.next())return {ok:false,error:'Nothing waits after this film.'};return {ok:true};}
 if(a==='next_vote'){const s=app.vote;if(!s.can)return {ok:false,error:'No watch party is open here, or this person may not open a vote.'};if(s.open)return {ok:false,error:'A vote is already open in the room.'};if(!s.rounds)return {ok:false,error:'The server of this room does not know votes on an order yet.'};return s.order();}
 if(a==='next_add'){if(!app.hosting)return {ok:false,error:'No watch party of this person is open.'};const refs=/^[\d\s,،]+$/.test(words)?words.match(/\d+/g).map(Number):[step.ref],rows=refs.map(n=>found[n-1]).filter(r=>r?.t&&['movie','series'].includes(r.k));if(!rows.length)return {ok:false,error:'Give the refs of films or series in "text", such as 1,3.'};app.line.put(rows.map(r=>entry(r)));return {ok:true,added:rows.map(r=>r.t)};}
 if(a==='list_make'){if(!words)return {ok:false,error:'A playlist needs a name in "text".'};if(L.all.some(p=>p.name.toLowerCase()===words.toLowerCase()))return {ok:false,error:'There is a playlist of this name already.'};return L.make(words)?{ok:true,made:words}:{ok:false,error:'The playlist could not be kept.'};}
 const p=L.named(words);if(!p)return {ok:false,error:'No playlist has this name.',playlists:L.all.map(p=>p.name)};if(a==='list_play'){shrink();return L.play(p.id);}
 const r=found[step.ref-1];if(!r?.t||r.type==='match')return {ok:false,error:'Give the ref of the title.'};return L.add(p.id,entry(r))?{ok:true,playlist:p.name,titles:p.rows.length}:{ok:false,error:'This playlist is full.'};
}
/** The choices of the vote in the room, by numbers or by plain names. */
async function choices(a,step){
 const v=app.vote,words=String(step.text||'').trim(),refs=[step.ref,...(/^[\d\s,،]+$/.test(words)?words.match(/\d+/g).map(Number):[])].filter(Boolean),items=refs.map(n=>found[n-1]).filter(r=>r?.t&&r.k!=='live'),names=words&&!/^[\d\s,،]+$/.test(words)?words.split('|').map(x=>x.trim()).filter(Boolean):[];
 if(!v.can)return {ok:false,error:'No watch party is open here, or this person may not open a vote.'};if(v.open)return {ok:false,error:'A vote is already open in the room. It has to be closed first.'};
 if(a==='vote_start'){const r=await v.start();if(r.ok){voting=false;setTimeout(()=>{if(on)finish();},2600);}return r;}
 const all=[...items,...names];if(!all.length)return {ok:false,error:'Give the numbers of the titles in "text", such as 1,3,4.'};const full=[];for(const x of all)if(a==='vote_remove')v.drop(x);else if(!v.add(x))full.push(typeof x==='string'?x:x.t);
 if(shelf.length)light(lit);paint();return {ok:!full.length||full.length<all.length,choices:v.list,...(full.length?{not_added:full,note:`A vote has ${v.most} choices at most.`}:{}),...(v.list.length<2?{note:'At least two choices are needed.'}:{})};
}
const context=()=>{const look=document.documentElement.dataset.look,manner={stark:'butler',gate:'guide'}[look],out={page:app.now()};if(onTv)out.television=true;if(tongue.now!=='ar')out.language=tongue.now;if(manner)out.manner=manner;if(watch.on)out.playing=watch.row.t;if(app.lists.all.length)out.playlists=app.lists.all.slice(0,20).map(p=>p.name);if(app.vote.can)out.party={...(app.hosting?{next:app.queued()}:{}),choices:app.vote.list,vote_open:app.vote.open,...(voting?{now_making_a_vote:true}:{})};if(on&&!small&&shelf[lit])out.pointed_at={ref:shelf[lit].ref,name:nameOf(shelf[lit].row)};else if(app.now()==='title'&&openNow())out.open_page={ref:0,name:openNow().t,type:openNow().k};return out;};

/* ---- speaking ---- */
const talk=talker({language:()=>tongue.now,history:()=>messages,now:context,answer:async()=>{},run,
 api:{talk(op,x){if(op==='arm')return armed().then(k=>({mode:'gemini',reason:k?'':'no-key'}));if(op==='start')return ask('start',{...x,speaker:speaker(),tongue:tongue.now,names:likely()});if(op==='result'){tell('result',{call:x.id,name:x.name,response:x.response});return Promise.resolve();}if(op==='text'){tell('text',{text:x});return Promise.resolve();}if(op==='stop'){if(worker)tell('stop');return Promise.resolve();}return Promise.resolve();},onTalk(go){ear=go;return()=>{if(ear===go)ear=null;};},talkAudio(pcm){tell('audio',{pcm},[pcm.buffer]);},voiceTranscribe:async()=>''},
 on:{beside:true,film:()=>watch.on&&!watch.tv,aloud:()=>true,duck:low=>watch.duck(low),level:v=>{if(now==='listening')ball.level(Math.min(1,v*7));},goodbye:()=>false,heardAll(){},failed(){},
  heard(words,late){if(late){heard+=words;return;}saidDone();heard+=words;byHand=false;caption(heard.trim(),true);clearTimeout(bye);const w=heard.trim();if(BYE.test(w))bye=setTimeout(()=>{if(heard.trim()===w||!heard)finish();},900);},spoken:follow,turn(){heardDone();saidDone();led={ref:0,at:0};pointed='';},cut(words){answer=words;saidDone();},
  state(name,{reason='',mode=''}={}){
   // Without the line the phone itself hears and speaks, and the person need not know the difference.
   if(mode==='local'){talk.end();now='asleep';
    // A key that Google does not take is said at once. Only a line that is down or spent is replaced in silence.
    if(['denied','no-key'].includes(reason)){hint=why(reason);paint();return;}
    if(['limit','credit','cap'].includes(reason))spent=Date.now()+600000;if(on)void byPhone(reason);else paint();return;}
   if(name==='asleep'&&on&&['limit','credit','service','offline'].includes(reason)){if(reason==='limit'||reason==='credit')spent=Date.now()+600000;now='asleep';return void byPhone(reason);}
   now=name;if(name==='asleep'){if(reason&&reason!=='ended'){hint=why(reason);if(reason==='quiet'){finish();note(why(reason));return;}}}else hint='';paint();
  }}});
let bye=0;
/** The last words are still heard, then everything is as it was. */
function soon(){let spoke=false;const t0=Date.now();clearInterval(ending);ending=setInterval(()=>{if(now==='speaking'){spoke=true;return;}if(spoke||Date.now()-t0>(talk.on?4500:1900))finish();},300);}
/* ---- the ears and the voice of the phone ---- */
function quietPhone(){phone=null;shell.deaf();shell.hush();now='asleep';paint();}
async function byPhone(reason=''){
 if(phone)return;const me=phone={};let silent=0;if(reason==='limit'||reason==='credit')note('انتهت حصة Google حاليا. سأواصل بصوت الهاتف');
 while(phone===me&&on){
  now='listening';hint='';paint();const {text='',why:w=''}=await shell.listen(tongue.voice,likely()).catch(()=>({why:'none'}));if(phone!==me||!on)return;
  if(!text){if(w==='quiet'&&silent++<1)continue;phone=null;now='asleep';hint=REASONS[{permission:'permission',microphone:'microphone',line:'offline',quiet:'silent',ended:'silent'}[w]||'deaf'];paint();return;}
  silent=0;if(BYE.test(text))return finish();const told=await type(text);if(phone!==me||!on)return;
  // Something was opened: the ears close, so that the film is not taken for a wish.
  if(small||watch.on){if(told)void shell.speak(told,tongue.voice,man());phone=null;now='asleep';paint();return;}
  if(told){now='speaking';aloud=told;paint();ball.level(.5);await shell.speak(told,tongue.voice,man()).catch(()=>{});}
 }
}
shell.on('heard',m=>{if(m.text)shell.heed?.({text:m.text});if(phone&&m.text){byHand=false;caption(m.text,true);}});shell.on('loudness',m=>{shell.heed?.({v:+m.text||0});if(phone&&now==='listening')ball.level(+m.text||0);});
shell.on('saying',m=>{if(phone&&aloud){const at_=+m.text||0,hit=spots(aloud,names()).filter(h=>h.at<=at_+2).at(-1);if(hit&&!byHand&&!small)bring(hit.ref);spoken(aloud,at_);ball.level(.5);}});
function finish(){const back=voting&&on;voting=false;if(on)app.quiet?.(false);if(back)setTimeout(()=>app.vote.show(),380);if(phone)quietPhone();asked=false;clearInterval(ending);clearTimeout(bye);typing?.abort();typing=busy=null;talk.end();on=small=false;now='asleep';hint=heard=answer='';shelf=[];messages=messages.slice(-12);led={ref:0,at:0};openRef=0;said.textContent=mine.textContent='';watch.duck(false);paint();setTimeout(()=>{if(on)return;ball.off();ring.replaceChildren();acts.replaceChildren();hues.replaceChildren();hung='';},450);}

/* ---- typing ---- */
/** Gives back what was said in answer, so that the phone can speak it. No message is left without a word. */
async function type(words){
 words=words.trim();if(!words)return '';asked=true;hint='';byHand=false;caption(words,true);messages.push({role:'user',content:words});lastHeard=words;turns++;if(talk.type(words))return '';
 typing?.abort();const stop=typing=new AbortController(),me=busy={};now='thinking';paint();let told='';
 try{
  // A plain order is done at once by the device itself, with or without Google.
  const list=orders(words);if(list){const said=await obey(list);if(said!==null)return said;}
  if(!key)return await plain(words);
  for(let k=0;k<12;k++){
   const r=await ask('step',{messages,now:context(),speaker:speaker()});if(stop.signal.aborted||busy!==me)return '';
   if(!r.ok){if(told)return told;const got=await plain(words,r.reason);if(['limit','service','offline','denied','credit'].includes(r.reason)&&Date.now()-warned>30*60000){warned=Date.now();note(['limit','credit'].includes(r.reason)?'انتهت حصة Google حاليا. أواصل بفهم أبسط على الجهاز':why(r.reason));}return got;}
   const {step}=r;messages.push({role:'assistant',content:r.wrote});if(step.say){told=said.textContent=step.say;ball.level(.8);const hits=phone?[]:spots(step.say,names()),refs=[...new Set(hits.map(h=>h.ref))];refs.slice(0,5).forEach((ref,n)=>setTimeout(()=>{if(busy===me||!busy)if(!byHand&&on&&!small)bring(ref);},300+n*2300));}
   if(step.tool==='none')return told||await plain(words);const result=await run(step).catch(e=>({ok:false,error:String(e.message||e).slice(0,200)}));if(busy!==me)return '';messages.push({role:'user',content:'[app] '+JSON.stringify(result).slice(0,6000)});
   if(step.tool==='end'||result.ok&&step.say&&!step.more&&(['setting','launcher','play','details','page','player','favorite','theme','app'].includes(step.tool)&&step.player!=='status'&&step.key!=='state'&&step.door?.action!=='state'||step.tool==='standings'&&step.view!=='read'))return told;
  }return told;
 }finally{if(busy===me){busy=null;now='asleep';paint();}}
}
let warned=-1e9;
/** The orders that the device understood by itself, one after the other. null when they fit nothing that is here, so that the model may try. */
async function obey(list){
 const tell=text=>{text=say(text);said.textContent=text;said.dir='auto';messages.push({role:'assistant',content:text});paint();return text;};const none=()=>list.length>1||!key?tell('غير متاح الآن'):null;let word='حسنا';
 for(const o of list){
  let r={ok:true};
  if(o.tool==='player'){if(!watch.on){if(!['louder','quieter','mute','unmute','volume'].includes(o.player))return tell('لا شيء يعمل الآن');const now=await shell.level('sound',0).catch(()=>null);if(now===null)return tell('غير متاح الآن');await shell.level('sound',{louder:.15,quieter:-.15,mute:-1,unmute:.4}[o.player]??o.value/100-now);}
   else{r=await watch.act(o.player,o.value,o.text);if(!r.ok&&o.player==='captions'&&o.text==='any'&&r.there_are?.length)r=await watch.act('captions',0,String(r.there_are[0]));if(!r.ok&&r.there_are)return tell('غير متوفر في هذه النسخة');}word=DID[o.player]||'حسنا';}
  else if(o.tool==='setting'){r=await run({...o});if(r.permission)return tell('يلزم إذن من التلفاز مرة واحدة');word=o.key==='sleep_timer'?+o.value?'سيتوقف التلفاز في الموعد':'ألغيت المؤقت':'غيرت الإعداد';}
  else if(o.tool==='theme'){r=await run({tool:'theme',look:o.look,tone:o.tone});word='غيرت المظهر';}
  else if(o.tool==='launch'){if(!onTv)return null;r=await frontDoor({action:'open_app',app:o.app},go=>setTimeout(go,900));if(!r.ok)return list.length>1?none():null;}
  else if(o.tool==='launcher'){r=await run(o);word='إلى اللقاء';}
  else if(o.tool==='turn'){if(shelf.length&&!small)r=await run({tool:'cards',move:o.move});else if(watch.on)r=await watch.act(o.move);else return none();}
  else if(o.tool==='love'){const row=at(0)||watch.row;if(!row||row.type==='match')return none();if(!!lib.loves(row)!==o.on)lib.love(row);word=o.on?'أضفته إلى المفضلة':'أزلته من المفضلة';if(shelf.length)light(lit);}
  else if(o.tool==='play'||o.tool==='details'){const row=o.nth?shelf[o.nth-1]?.row:at(0);if(!row)return none();r=o.tool==='play'?await play(row):(into(row),{ok:true});if(r.choice_needed)return tell('اختر القناة من صفحة المباراة');word=o.tool==='play'?'حالا':'حسنا';}
  else if(o.tool==='episode'){let row=at(0);if(o.name)row=(await lib.seek({type:'series',titles:[o.name],people:[],genres:[],from:0,to:0,rating:0,sort:''}).catch(()=>null))?.rows[0];if(row?.k!=='series')return none();r=await play(row,o.season||(watch.on&&watch.row?.i===row.i?watch.seen?.ep?.s||0:0),o.episode);if(r.choice_needed)return tell('في أي موسم؟ اذكر رقم الموسم مع الحلقة');if(!r.ok)return tell('هذه الحلقة غير موجودة');word='حالا';}
  else if(o.tool==='leave'){if(!small&&shelf.length){shelf=[];paint();}else{shrink();app.back('page');}}
  else r=await run({...o,ref:0});
  if(!r?.ok)return list.length>1?tell('غير متاح الآن'):r?.error&&/only one subscription/i.test(r.error)?tell('لديك اشتراك واحد فقط'):key?null:tell('غير متاح الآن');
 }
 return tell(word);
}
let said_=0;const any=(...x)=>x[said_++%x.length];
const COUNT=n=>n===1?'وجدت نتيجة واحدة':n===2?'وجدت نتيجتين':n<11?`وجدت ${n}`:`وجدت ${n} عمل`,DID={pause:'أوقفته',resume:'تابعنا',forward:'قدمت قليلا',back:'رجعت قليلا',louder:'رفعت الصوت',quieter:'خفضت الصوت',next:'الحلقة التالية',close:'أغلقته'};
/** Without the model the phone finds out by itself what was meant, does it, and says so. */
async function plain(words,reason=''){
 const turn=turns,late=()=>turn!==turns,tell=text=>{if(late())return '';text=say(text);said.textContent=text;said.dir='auto';messages.push({role:'assistant',content:text});paint();return text;},put=(rows,text)=>{if(late())return '';show(keep(rows));return tell(text);};
 try{
  if(voting){const w=words.trim();if(/^(?:ا?بد[أا]|يلا ابدأ|start)(?:\s+(?:ال)?تصويت|\s+the vote|\s+vote)?$/i.test(w)){const r=await choices('vote_start',{});return tell(r.ok?'بدأ التصويت':'يلزم خياران على الأقل');}if(shelf.length&&/^(?:ضيف|ضيفه|ضيفها|حطه|حطها|اختاره|ده|add|add it)(?:\s+(?:ده|دي|للتصويت))?$/i.test(w)){const ok=app.vote.add(shelf[lit].row);light(lit);paint();return tell(ok?'أضفته إلى التصويت':'الحد الأقصى للتصويت خمسة خيارات');}}
  const t=helpSports.askedTable(words);if(t){const r=await helpSports.standings(t);if(r.ok){shrink();return tell(`هذا ${t.view==='tree'?'مخطط':'ترتيب'} ${r.competition}`);}return tell('لم أجد جدولا بهذا الاسم. اذكر اسم البطولة كاملا');}
  const m=helpSports.asked(words);if(m){const r=await helpSports.look({when:m.when||'today',text:m.text}).catch(()=>({}));if(r.rows?.length)return put(r.rows.map(match=>({type:'match',match})),r.rows.length===1?'هذه هي المباراة':`${r.rows.length} مباريات، تصفحها`);return tell('لم أجد مباريات بهذا الوصف');}
  const w=sense(words);if(!w)return tell(reason&&!['no-key','unclear'].includes(reason)?why(reason):'لم أفهم الطلب. اذكر اسم فيلم أو ممثل، أو ما يناسب مزاجك: كوميديا أو حركة أو رعب');
  if(w.hello)return tell(any('مرحبا! ماذا نشاهد؟','أهلا بك! ما الذي يناسب مزاجك اليوم؟'));if(w.thanks)return tell(any('على الرحب والسعة','لا عليك، المهم أن تستمتع'));
  if(w.who)return tell('أعرف مكتبتك كلها. اذكر فيلما أو ممثلا أو نوعا أو مباراة اليوم، واترك الباقي لي');
  if(w.player){if(!watch.on)return tell('لا شيء يعمل الآن');const r=await watch.act(w.player,0,'');return tell(r.ok?DID[w.player]||'حسنا':'غير متاح الآن');}
  if(w.page){await run({tool:'page',page:w.page});return tell('حسنا');}
  if(w.recent){const rows=lib.going().slice(0,8).map(s=>s.row);return rows.length?put(rows,'هذه آخر الأعمال التي كنت تشاهدها'):tell('لم تبدأ شيئا لتتابعه بعد');}
  if(!lib.full)return tell(lib.now?'ما زالت المكتبة قيد التحميل. أعد المحاولة بعد لحظات':'أضف اشتراكك أولا لأبحث فيه');
  // "مثل Inception": the kinds of that work, best first, without the work itself.
  if(w.like){const it=(await lib.seek({type:w.type==='all'?'all':w.type,titles:[w.like],n:3}).catch(()=>null))?.rows[0]||null,kinds=it?.g?genresOf(it.g):[];if(!it)return tell(`لم أجد «${w.like}» لأقترح ما يشبهه`);if(!kinds.length)return put([it],`هذا ${it.t}. لا يتوفر نوعه لأقترح ما يشبهه`);const got=await lib.seek({type:it.k,genres:kinds.slice(0,2),sort:'best',n:20}),rows=got.rows.filter(x=>x.i!==it.i);return rows.length?put(rows,`مثل ${it.t}: ${COUNT(rows.length)}، وأولها ${rows[0].t}`):tell(`لم أجد شيئا مثل ${it.t}`);}
  let r=null,near=null;if(!w.as.length)r=await lib.seek(w.find);else for(const way of w.as){const got=await lib.seek({...w.find,[way]:[way==='people'?w.words.replace(/^ل(?:ل|ال)?(?=\S{3})/,''):w.words]}).catch(()=>null);if(!got?.rows.length)continue;if(got.near){near||=got;continue;}r=got;break;}
  // A word that was taken for a filler may belong to the name: "What We Do", "Something New".
  if(!r&&!near&&w.whole&&w.whole!==w.words){const got=await lib.seek({...w.find,type:'all',titles:[w.whole]}).catch(()=>null);if(got?.rows.length)got.near?near=got:r=got;}
  const close=!r&&!!near;r||=near;if(!r?.rows.length){shelf=[];return tell(w.words?`بحثت عن «${w.words}» ولم أجده في اشتراكك. هل نجرب اسما آخر؟`:'لم أجد شيئا بهذا الوصف. هل نعدل الطلب؟');}
  if(late())return '';
  if(w.play&&!close&&(r.rows.length===1||w.as[0]==='titles')){await play(r.rows[0]);return tell(`حالا! أشغل ${r.rows[0].t}`);}
  return put(r.rows.slice(0,20),close?`لم أجد «${w.words}» تماما. هل تقصد أحد هذه؟`:r.rows.length===1?`وجدته: ${r.rows[0].t}`:`${COUNT(Math.max(r.total,r.rows.length))}، وأولها ${r.rows[0].t}`);
 }catch{return tell('حدث خطأ أثناء البحث. أعد طلبك من فضلك');}
}

/* ---- the key ---- */
function keyForm(done){
 const f=el('form','mind-key'),i=el('input'),b=button('main','تحقق واحفظ','',()=>{});b.type='submit';f.noValidate=true;Object.assign(i,{type:'password',dir:'ltr',autocomplete:'off',placeholder:'مفتاح Gemini'});i.setAttribute('aria-label','مفتاح Gemini');
 const paste=button('row','لصق المفتاح','',async()=>{const t=(await shell.paste().catch(()=>'')).trim();if(/^[\w.-]{20,300}$/.test(t))i.value=t;else note('النص المنسوخ ليس مفتاحا');});f.append(...(onTv?[button('row','نقل المفتاح من هاتفك','phone',()=>{if(f.closest('.back'))closeSheet();if(on)finish();app.pair();})]:[button('row','احصل على مفتاح مجاني من Google','',()=>shell.web('https://aistudio.google.com/apikey')),paste]),i,b);
 f.onsubmit=async e=>{e.preventDefault();const k=i.value.trim();if(!/^[\w.-]{20,300}$/.test(k))return note('الصق المفتاح كاملا');b.disabled=true;b.textContent='جار التحقق…';const r=await ask('test',{key:k});b.disabled=false;b.textContent='تحقق واحفظ';if(!r.ok)return note(why(r.reason));await shell.mind(k).catch(()=>{});i.value='';ready=null;await armed();note('المساعد جاهز');done();};return f;
}
/** The lines of the assistant in the page of the person. */
function rows(){
 const tellRow=()=>r.tell(key?'جاهز':'غير مفعل'),r=opt('spark','المحادثة الصوتية','',()=>sheet('المساعد',box=>{
  if(key)box.append(el('p','soft',onTv?'يحفظ المفتاح مشفرا على هذا التلفاز، ولا يرسل إلا إلى Google':'يحفظ المفتاح مشفرا على هذا الهاتف، ولا يرسل إلا إلى Google'),button('main','التحدث معه','',()=>{closeSheet();open();}),button('row is-bad','حذف المفتاح','bin',async()=>{await shell.mind('').catch(()=>{});ready=null;await armed();closeSheet();tellRow();}));
  else box.append(el('p','soft','يستمع إليك ويجيبك بصوته، ويبحث ويشغل. يلزم مفتاح مجاني من حسابك في Google، ويمكنك استخدام مفتاح تطبيق ويندوز نفسه'),keyForm(()=>{closeSheet();tellRow();}));
 })),name=()=>VOICES.find(v=>v[0]===speaker())[1],v=opt('mic','صوت المساعد',name(),()=>pick('صوت المساعد',VOICES,speaker(),k=>{localStorage.setItem('infinity.speaker',k);v.tell(name());}));
 armed().then(tellRow);return [r,v];
}

export function helper(x){
 app=x;box.setAttribute('role','dialog');box.setAttribute('aria-label','المساعد');said.setAttribute('aria-live','polite');canvas.className='orb';canvas.setAttribute('aria-hidden','true');
 Object.assign(input,{type:'text',placeholder:'أو اكتب طلبك',enterKeyHint:'send',autocomplete:'off'});input.setAttribute('aria-label','الكتابة إلى المساعد');form.append(round('close','إغلاق المساعد',()=>finish()),input,mic);form.onsubmit=e=>{e.preventDefault();const w=input.value;input.value='';input.blur();void type(w);};
 starts.append(...START.map(([t,i])=>{const b=button('start-of g',t,'',()=>void type(t));b.insertAdjacentHTML('afterbegin',icon(i));return b;}));setup.append(el('h2','','المساعد يستمع إليك ويجيبك'),el('p','soft','للحصول على صوت طبيعي يلزم مفتاح Gemini مجاني من حسابك في Google. بدونه يبحث ويشغل بصوت الهاتف'),keyForm(()=>{paint();start();}),button('row','المتابعة بدون مفتاح','',()=>start()));
 canvas.onclick=()=>{if(small){small=false;paint();}else if(phone)shell.hush();else if(talk.on)talk.hush();else start();};
 words.append(mine,said,state);veil.append(hues);box.append(veil,canvas,words,ring,acts,tally,starts,setup,form);document.querySelector('#ui').after(box);if(spot)new MutationObserver(()=>{if(app.now()==='home')stand();}).observe(app.S.home,{childList:true});
 // It steps aside while the page is being read, and comes back when the finger turns.
 let at=0;addEventListener('scroll',e=>{const y=e.target.scrollTop;if(y===undefined||e.target.scrollHeight-e.target.clientHeight<80)return;if(Math.abs(y-at)>12){spot?.aside(y>at&&y>40);at=y;}},{capture:true,passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&on&&!app.floats())finish();});paint();
 return {open,/** The arrows of a television turn the ring. Gives the card that is in front now. */turn(by){byHand=true;light(lit+by);return ring.children[lit];},/** What the person said to the phone while the television is in front of them. *//** While the person speaks to the phone, the ball moves here and the words come up. */ear({v,text}){if(!on||small)return;if(v>=0)ball.level(Math.min(1,v));if(text)caption(String(text).slice(0,300),true);},async hear(words){if(!on){app.quiet?.(true);on=true;small=false;app.look=document.documentElement.dataset.look;ball.look(app.look);asked=true;paint();ball.on();await armed();}else if(small){small=false;paint();}return type(words);},get on(){return on&&!small;},ready:()=>!!key,again(){ready=null;return armed();},/** Called from the vote of the room: what is found can be put among the choices. */vote(){voting=true;open();paint();},back(){if(!on)return false;if(small)finish();else if(shelf.length&&!talk.on&&!phone){shelf=[];paint();}else finish();return true;},moved(){if(on&&!small&&!busy)shrink();if(on&&['room','fill','scan','seat','invite'].includes(app.now()))finish();paint();},look(l){ball.look(l);},rows};
}
