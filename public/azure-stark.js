// The Iron Man theme: JARVIS runs the screen. In every section he stands in the same dark room, holds the film that is looked at,
// and draws his work into the air; when the assistant is called he takes the whole room. A worker draws him; this file tells it
// where the person is, what they look at, and what he should hold.
import {best,bitmapOf,layer} from './shared/scene-pictures.js';import {stand,onScreen} from './shared/jarvis-seats.js';
const root=document.documentElement,main=document.getElementById('mainView'),nav=document.querySelector('#sidebar .nav');
const PLACES={home:'home',live:'alone',sports:'alone',movie:'section',series:'section',unified:'section',playlist:'alone',party:'alone',favorites:'section',recent:'section',downloads:'alone',settings:'alone'};
let worker=null,box=null,canvas=null,sent='',timer=0,late=0,failed=false,head=null,pointed='',hand='',cards=[],diving=0,mood='rest';const faces=new Set();
const on=()=>root.dataset.world==='stark',still=()=>root.dataset.motion==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches,rtl=()=>root.dir!=='ltr';
// He is drawn at the true dots of the screen, up to 4K.
const sharp=r=>{const w=r.width||innerWidth,h=r.height||innerHeight,k=Math.min(devicePixelRatio||1,3840/w,2160/h);return {w:Math.round(w*k),h:Math.round(h*k)};};
const shown=id=>{const el=document.getElementById(id);return Boolean(el)&&!el.classList.contains('hidden');},view=()=>nav?.querySelector('.nav-item.active[data-view]')?.dataset.view||'home',talking=()=>root.dataset.orbit==='on';
/** In the sports section he holds the picture of the match that the section presents. */
const match=()=>view()==='sports'?main?.querySelector('.sp-view:not(.is-tables) .sp-stage:not([hidden])')?.dataset.tall||'':'',placeOf=()=>match()?'match':PLACES[view()]||'section';
const where=()=>diving&&cards.length||talking()?'hall':diving||shown('detailsModal')?'film':placeOf();
function open(){
  if(worker||failed)return;
  box=document.createElement('div');box.id='starkScene';box.setAttribute('aria-hidden','true');canvas=document.createElement('canvas');box.append(canvas);document.body.prepend(box);
  try{
    put();const off=canvas.transferControlToOffscreen();worker=new Worker('/azure-stark-worker.js',{type:'module'});
    worker.onmessage=({data})=>{if(data.failed){failed=true;close();return;}if(data.ready){box?.classList.add('is-ready');hand='';faces.clear();choose();}if(data.cost)root.dataset.sceneCost=data.cost.toFixed(1)+' '+data.share.toFixed(2)+' '+data.skip;};worker.onerror=()=>{failed=true;close();};
    worker.postMessage({canvas:off,size:sharp(box.getBoundingClientRect()),still:still(),flip:rtl()?-1:1,place:where()},[off]);
  }catch{failed=true;close();}
}
// Without the scene the pages stand on the theme's own dark ground, and the films are shown the usual way.
function close(){worker?.terminate();worker=null;box?.remove();box=canvas=null;sent=hand='';faces.clear();root.toggleAttribute('data-stark-off',failed&&on());}
function put(){
  if(diving)return;
  const host=talking()?document.querySelector('.orbit'):shown('detailsModal')?document.querySelector('.film-scene'):document.body;if(!host||!box)return;
  if(box.parentElement!==host){if(host===document.body)host.prepend(box);else if(talking())host.querySelector('.orbit-stage').before(box);else host.querySelector('.scene-art').after(box);box.style.transform='';box.style.opacity='';}
  box.classList.toggle('is-band',host===document.body&&view()!=='home');drift();
}
/** The scene goes up with its page and fades, so the posters below have the page to themselves. */
function drift(){if(!box)return;const y=box.parentElement===document.body?scrollY:0;box.style.transform=y?`translate3d(0,${-Math.min(y,innerHeight)}px,0)`:'';box.style.opacity=y?Math.max(0,1-y/(innerHeight*.62)).toFixed(3):'';}
function tell(){
  if(!on()){if(worker)close();root.removeAttribute('data-stark-off');root.removeAttribute('data-stark-plain');document.querySelector('.stark-say')?.remove();head?.remove();head=null;return;}
  title();if(!worker)open();hello();if(!worker)return;put();
  const away=box.parentElement===document.body&&scrollY>innerHeight*.62,playing=shown('playerModal')||[...document.querySelectorAll('video')].some(v=>!v.paused&&!v.ended&&v.clientWidth>innerWidth*.5);
  const next={run:Boolean(diving)||!document.hidden&&!away&&!playing,still:still(),flip:rtl()?-1:1,size:sharp(box.getBoundingClientRect()),place:where(),mood:talking()?mood:'rest'},key=JSON.stringify(next);
  if(key!==sent){sent=key;worker.postMessage(next);}choose();
}
const soon=()=>{clearTimeout(timer);timer=setTimeout(tell,40);clearTimeout(late);late=setTimeout(tell,900);};

// --- what he holds
/** A film is known by its picture, so the one he holds stays in his hand from the home page to its own page. */
const nameOf=u=>/^https:\/\/image\.tmdb\.org\/t\/p\/\w+\//.test(u)?u.split('/').pop():u;
// A picture that could not be had is left alone for a while. Asking for it again at every change of the page made him and the page's own picture take turns.
const gone=new Map(),drawn=new Set(),usable=u=>u&&!(gone.get(u)>performance.now());
const stage=()=>shown('detailsModal')?document.querySelector('.film-scene'):view()==='home'?main?.querySelector('.is-living'):null;
/** The poster first; when its server does not give it, the picture that the page itself shows. */
const offered=()=>{const s=stage(),wide=layer(s)?.src;return s?[s.querySelector('.scene-layers')?.parentElement?.dataset.poster,wide].filter(Boolean):[];};
function looked(){
  if(shown('detailsModal')||view()==='home')return offered().find(usable)||'';
  if(view()==='sports')return match();if(PLACES[view()]==='alone')return '';
  const all=[...(main?.querySelectorAll('.media-card .poster img,.nova-unified-poster img')||[])];return [all.find(i=>i.src===pointed)?.src,...all.slice(0,6).map(i=>i.src)].find(usable)||'';
}
/** Two cards may share a picture; each still needs a name of its own. */
export function named(list){const seen=new Map();return list.map(c=>{const n=nameOf(c.art||c.key||'')||'?',k=seen.get(n)||0;seen.set(n,k+1);return {...c,id:k?n+'#'+k:n};});}
function give(list){
  const key=list.map(c=>c.id).join('|');if(key!==hand){hand=key;const now=new Set(list.map(c=>c.id));for(const f of faces)if(!now.has(f))faces.delete(f);worker.postMessage({hold:list.map(c=>c.id)});}
  for(const c of list)if(!faces.has(c.id)){faces.add(c.id);picture(c);}
}
/** Every sheet he holds is upright; of a wide picture the middle is used. */
async function sheet(i){
  if(i.naturalWidth<=i.naturalHeight)return bitmapOf(i,1000);const h=i.naturalHeight,w=Math.round(h*.667);return createImageBitmap(i,Math.round((i.naturalWidth-w)/2),0,w,h,{colorSpaceConversion:'none',premultiplyAlpha:'none'});
}
async function picture(c){
  const mine=worker;let bitmap=null;drawn.delete(c.id);
  if(c.art)try{const i=await Promise.race([best(c.art),new Promise((_,no)=>setTimeout(no,6000))]);if(i.naturalWidth>40)bitmap=await sheet(i);}catch{}
  if(worker!==mine||!faces.has(c.id)){bitmap?.close();return;}
  // A picture that its server gives only to the page is shown by the page, on his empty sheet.
  if(!bitmap){if(c.key)root.dispatchEvent(new CustomEvent('azure:mind-plain',{detail:c.key}));else{gone.set(c.art,performance.now()+6e5);faces.delete(c.id);hand='';choose();return;}}else{drawn.add(c.id);if(!c.key)plain(false);}
  worker.postMessage({face:{id:c.id,bitmap}},bitmap?[bitmap]:[]);
}
const plain=yes=>{if(root.hasAttribute('data-stark-plain')!==yes)root.toggleAttribute('data-stark-plain',yes);};
function choose(){
  if(!worker||diving)return;if(talking()){give(cards);return;}
  const art=looked(),host=stage();if(art.startsWith('data:')||!host&&view()==='home')return;
  // He can hold none of them: the page shows its own, and he makes room for it. With nothing to show he stays, with empty hands.
  if(!art&&host){if(!offered().length)return;plain(layer(host)?.naturalWidth>40);give([]);return;}
  if(!host||faces.has(nameOf(art))&&drawn.has(nameOf(art)))plain(false);give(art?[{id:nameOf(art),art}]:[]);
}
root.addEventListener('azure:mind-hand',e=>{if(!on())return;cards=named(e.detail.cards);if(!worker)return;if(talking())give(cards);worker.postMessage({look:cards[e.detail.lit]?.id||'',touch:cards[e.detail.near]?.id||''});});
root.addEventListener('azure:mind-mood',e=>{mood={listening:'listen',thinking:'think',opening:'think',speaking:'speak'}[e.detail]||'rest';if(on()&&worker&&talking()){sent='';worker.postMessage({mood});}});
/** The person chose a film at the assistant: he brings it up to the eye. The scene stays in front of everything until the film's
    own page, or the player, stands ready behind it; then the film goes back to its place in his hand. */
root.addEventListener('azure:mind-dive',e=>{
  if(!on()||!worker||!box||diving)return;const card=cards.find(c=>c.key===e.detail.key);if(!card)return;const mine=diving=performance.now();worker.postMessage({dive:card.id,run:true});
  setTimeout(()=>{if(diving===mine&&box){box.classList.remove('is-band');box.classList.add('is-dive');box.style.transform=box.style.opacity='';document.body.append(box);root.dataset.dive='on';}},480);
  const end=()=>{if(diving!==mine)return;const ms=performance.now()-mine;if(ms<1000||ms<3200&&!shown('detailsModal')&&!shown('playerModal'))return void setTimeout(end,50);diving=0;cards=[];box?.classList.remove('is-dive');delete root.dataset.dive;const same=nameOf(looked())===card.id;if(same)hand=card.id;tell();if(same)worker?.postMessage({hold:[card.id]});worker?.postMessage({dive:''});};setTimeout(end,1000);
});
let dwell=0;const point=ev=>{if(!worker||talking()||shown('detailsModal'))return;const img=ev.target.closest?.('.media-card,.nova-unified-card,.nova-unified-row')?.querySelector('img');if(!img?.src||img.src===pointed)return;clearTimeout(dwell);dwell=setTimeout(()=>{pointed=img.src;choose();},260);};
main?.addEventListener('pointerover',point,{passive:true});main?.addEventListener('focusin',point);

// --- the head of a section: its name beside him
function title(){
  const place=view(),frame=main?.parentElement;root.dataset.place=place;if(place==='home'||!frame){head?.remove();head=null;return;}
  if(!head){head=document.createElement('div');head.id='starkHead';head.setAttribute('aria-hidden','true');head.innerHTML='<strong></strong><span></span>';main.before(head);}
  const item=nav.querySelector('.nav-item.active[data-view]'),name=(item?.querySelector('.nav-label,span')?.textContent||item?.getAttribute('aria-label')||item?.title||'').trim();
  const said=[...main.querySelectorAll('.studio-heading p,.catalog-content>.section-heading p,.section-heading p')].map(e=>e.textContent.trim()).find(Boolean)||'';
  if(head.firstChild.textContent!==name)head.firstChild.textContent=name;if(head.lastChild.textContent!==said)head.lastChild.textContent=said;
}
const HELLO={
  ar:[h=>h<5||h>=17?'مساء الخير يا فندم':h<12?'صباح الخير يا فندم':'أهلاً يا فندم','تحب تتفرج على إيه؟'],en:[h=>h<5||h>=17?'Good evening, boss':h<12?'Good morning, boss':'Welcome back, boss','What shall we watch?'],
  fr:[h=>h>=17||h<5?'Bonsoir, patron':'Bonjour, patron','Que regardons-nous ?'],es:[h=>h>=20||h<5?'Buenas noches, jefe':'Hola, jefe','¿Qué vemos?'],it:[h=>h>=17||h<5?'Buonasera, capo':'Buongiorno, capo','Cosa guardiamo?']
};
/** On the home page he greets the person, and pressing him calls him. */
function hello(){
  const hero=main?.querySelector('.library-feature.is-living');let say=main?.querySelector('.stark-say');if(!hero||view()!=='home'||!worker||innerWidth<1100||innerHeight<620){say?.remove();return;}
  if(!say||say.parentElement!==hero){say?.remove();say=document.createElement('button');say.type='button';say.className='stark-say';say.innerHTML='<span></span>';say.addEventListener('click',()=>document.getElementById('smartOpen')?.click());hero.append(say);}
  const w=HELLO[root.lang]||HELLO.en,line=w[0](new Date().getHours())+(root.lang==='ar'?'، ':'. ')+w[1];if(say.lastChild.textContent!==line)say.lastChild.textContent=line;
  const at=hero.getBoundingClientRect(),s=stand({place:'home',shape:innerWidth/innerHeight,flip:rtl()?-1:1}),p=onScreen({...s,h:s.r*2},1,innerWidth,innerHeight);say.style.cssText=`left:${(p.x-p.w/2-at.left).toFixed(1)}px;top:${(p.y-p.h/2-at.top-scrollY).toFixed(1)}px;width:${p.w.toFixed(1)}px;height:${p.h.toFixed(1)}px`;
}
new MutationObserver(soon).observe(root,{attributes:true,attributeFilter:['data-world','data-motion','data-orbit','lang','dir']});
if(nav)new MutationObserver(soon).observe(nav,{subtree:true,attributes:true,attributeFilter:['class']});
for(const id of ['playerModal','detailsModal']){const el=document.getElementById(id);if(el)new MutationObserver(soon).observe(el,{attributes:true,attributeFilter:['class']});}
for(const el of [main,document.getElementById('detailsModal')])if(el)new MutationObserver(list=>{if(on()&&list.some(m=>!box?.contains(m.target)&&!m.target.closest?.('.stark-say')))soon();}).observe(el,{childList:true,subtree:true});
document.addEventListener('visibilitychange',tell);addEventListener('resize',soon);for(const e of ['play','pause','ended'])document.addEventListener(e,()=>{if(on())soon();},true);
addEventListener('scroll',()=>{if(!on()||!box)return;drift();clearTimeout(timer);timer=setTimeout(tell,120);},{passive:true});
let asked=0;addEventListener('pointermove',e=>{if(!worker||asked)return;asked=requestAnimationFrame(()=>{asked=0;worker?.postMessage({aim:[e.clientX/innerWidth-.5,e.clientY/innerHeight-.5]});});},{passive:true});
// How strongly the person speaks at this moment.
let beat=0;root.addEventListener('azure:voice-level',e=>{if(!worker||Math.abs(e.detail-beat)<.015)return;beat=e.detail;worker.postMessage({amp:beat});});
tell();
