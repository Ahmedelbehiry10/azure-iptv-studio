// The cinema and the gallery themes: every section stands in the same room, and the film that is chosen hangs on its wall and
// lights it. By day the sun stands where it stands outside. A worker draws it all; this file tells it where the person is.
import {best,layer} from './shared/scene-pictures.js';
const root=document.documentElement,main=document.getElementById('mainView'),nav=document.querySelector('#sidebar .nav');
const KINDS={cinema:'night',gallery:'day'},PLACES={home:'home',live:'live',sports:'live',party:'live',movie:'movie',series:'series',settings:'settings'};
let mood='',worker=null,box=null,canvas=null,sent='',timer=0,late=0,failed=false,head=null,pointed='',pictureKey='',turn=0,drawn='';
const kind=()=>KINDS[root.dataset.world]||'',still=()=>root.dataset.motion==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches;
const sharp=r=>{const w=r.width||innerWidth,h=r.height||innerHeight,k=Math.min(devicePixelRatio||1,2560/w,1600/h);return {w:Math.round(w*k),h:Math.round(h*k)};};
const shown=id=>{const el=document.getElementById(id);return Boolean(el)&&!el.classList.contains('hidden');},view=()=>nav?.querySelector('.nav-item.active[data-view]')?.dataset.view||'home',talking=()=>root.dataset.orbit==='on'&&!over();
/** A film's page can be opened over the assistant, and the assistant can be called over a film's page: the one on top has the room. */
const depth=el=>Number(getComputedStyle(el).zIndex)||0,over=()=>{const film=document.getElementById('detailsModal'),orbit=document.querySelector('.orbit');return shown('detailsModal')&&(!orbit||depth(film)>depth(orbit));};
/** The wall is wider than any poster on the page, so it asks for the largest copy, and a small one is enlarged smoothly. */
export const wide=u=>/^https:\/\/image\.tmdb\.org\/t\/p\/w\d+\//.test(u)?u.replace(/\/w\d+\//,'/w1280/'):u.replace(/^(https:\/\/images\.metahub\.space\/(?:background|poster)\/)small\//,'$1medium/');
const finest=u=>wide(u)===u?best(u):best(wide(u)).then(i=>i.naturalWidth<40?best(u):i,()=>best(u));
const forWall=i=>{const w=i.naturalWidth,h=i.naturalHeight,k=Math.min(1920/w,w/h>1.25?9:1080/h);return createImageBitmap(i,{resizeWidth:Math.max(1,Math.round(w*k)),resizeHeight:Math.max(1,Math.round(h*k)),resizeQuality:'high',colorSpaceConversion:'none',premultiplyAlpha:'none'});};
/** The hour for the sun of the gallery. At night, and to a person who starts early, it is morning in there. */
export const sunHour=now=>{const h=now.getHours()+now.getMinutes()/60;return h<8.2||h>18.5?9.4:Math.min(h,16.8);};
const place=()=>talking()?'talk':shown('detailsModal')?'film':PLACES[view()]||'library';
function open(){
  if(worker||failed)return;drawn=kind();
  box=document.createElement('div');box.id='roomScene';box.setAttribute('aria-hidden','true');canvas=document.createElement('canvas');box.append(canvas);document.body.prepend(box);
  try{
    put();const off=canvas.transferControlToOffscreen();worker=new Worker('/azure-room-worker.js');const mine=worker;
    worker.onmessage=({data})=>{if(worker!==mine)return;if(data.failed){failed=true;close();}else{if(data.pieces)root.dataset.scenePieces=data.pieces+' '+data.took;if(!data.pieces&&data.ready)box?.classList.add('is-ready');if(!data.pieces)root.dataset.sceneCost=(data.cost||0).toFixed(1)+' '+(data.share??1).toFixed(2)+' '+(data.skip??0);}};worker.onerror=()=>{if(worker===mine){failed=true;close();}};
    worker.postMessage({canvas:off,kind:drawn,size:sharp(box.getBoundingClientRect()),still:still(),flip:root.dir==='ltr'?-1:1,hour:sunHour(new Date()),place:place()},[off]);pictureKey='';
  }catch{failed=true;close();}
}
// Without the scene the pages stand on the theme's own ground, and the films are shown the usual way.
function close(){worker?.terminate();worker=null;box?.remove();box=canvas=null;sent='';root.toggleAttribute('data-room-off',failed&&Boolean(kind()));}
function put(){
  const host=talking()?document.querySelector('.orbit'):shown('detailsModal')?document.querySelector('.film-scene'):document.body;if(!host||!box)return;
  if(box.parentElement!==host){if(host===document.body)host.prepend(box);else if(talking())host.querySelector('.orbit-stage').before(box);else host.querySelector('.scene-art').after(box);box.style.transform='';box.style.opacity='';}
  box.classList.toggle('is-band',host===document.body&&view()!=='home');drift();
}
/** The scene goes up with its page and fades, so the posters below have the page to themselves. */
function drift(){if(!box)return;const y=box.parentElement===document.body?scrollY:0;box.style.transform=y?`translate3d(0,${-Math.min(y,innerHeight)}px,0)`:'';box.style.opacity=y?Math.max(0,1-y/(innerHeight*.62)).toFixed(3):'';}
function tell(){
  if(!kind()){if(worker)close();failed=false;root.removeAttribute('data-room-off');head?.remove();head=null;return;}
  title();if(worker&&drawn!==kind())close();if(!worker)open();if(!worker)return;put();
  const away=box.parentElement===document.body&&scrollY>innerHeight*.62,playing=shown('playerModal')&&!document.body.classList.contains('mini-playback')||[...document.querySelectorAll('video')].some(v=>!v.paused&&!v.ended&&v.clientWidth>innerWidth*.5);
  const next={run:!document.hidden&&!away&&!playing,still:still(),flip:root.dir==='ltr'?-1:1,size:sharp(box.getBoundingClientRect()),hour:sunHour(new Date()),place:place(),mood,cards:talking()?document.querySelectorAll('.orbit-card:not(.is-gone)').length:0},key=JSON.stringify({...next,hour:Math.round(next.hour*4)});
  if(key!==sent){sent=key;worker.postMessage(next);}choose();
}
const soon=()=>{clearTimeout(timer);timer=setTimeout(tell,40);clearTimeout(late);late=setTimeout(tell,900);};
/** The picture of the wall: the chosen film at home and in its own page, the one pointed at in a section. */
function which(){
  if(talking())return document.querySelector('.orbit-card.is-lit img')||document.querySelector('.orbit-card img');
  if(shown('detailsModal'))return layer(document.querySelector('.film-scene'));if(view()==='home')return layer(main?.querySelector('.is-living'));if(view()==='sports')return main?.querySelector('.sp-view:not(.is-tables) .sp-stage:not([hidden]) .sp-wide[src]')||null;if(view()==='party')return main?.querySelector('.pp-now-film img,.party-screen img:not([hidden])')||null;if(view()==='settings'||view()==='live')return null;
  return [...(main?.querySelectorAll('.media-card img,.nova-unified-poster img')||[])].find(i=>i.src===pointed)||main?.querySelector('.media-card .poster img,.nova-unified-poster img');
}
function choose(){
  const el=which(),url=el?.currentSrc||el?.src||'';
  if(!url&&worker&&pictureKey&&!talking()&&!shown('detailsModal')&&view()!=='home'){pictureKey='';turn++;worker.postMessage({film:null});}
  if(!url||url.startsWith('data:image/svg')||url===pictureKey)return;const same=pictureKey.split('/').pop()===url.split('/').pop();pictureKey=url;const mine=++turn;
  (async()=>{try{const i=await finest(url);if(mine!==turn||!worker||i.naturalWidth<40)return;const bitmap=await forWall(i);if(mine!==turn||!worker){bitmap.close();return;}worker.postMessage({film:{bitmap,now:shown('detailsModal'),quiet:same}},[bitmap]);}catch{if(mine===turn)setTimeout(()=>{if(pictureKey===url)pictureKey='';},60000);}})();
}
let dwell=0;const point=ev=>{if(!worker||talking()||shown('detailsModal'))return;const img=ev.target.closest?.('.media-card,.nova-unified-card,.nova-unified-row')?.querySelector('img');if(!img?.src||img.src===pointed)return;clearTimeout(dwell);dwell=setTimeout(()=>{pointed=img.src;choose();},260);};
main?.addEventListener('pointerover',point,{passive:true});main?.addEventListener('focusin',point);
/** A section begins with its name beside the picture. */
function title(){
  const at=view(),frame=main?.parentElement;root.dataset.place=at;if(at==='home'||!frame){head?.remove();head=null;return;}
  if(!head){head=document.createElement('div');head.id='roomHead';head.setAttribute('aria-hidden','true');head.innerHTML='<strong></strong><span></span>';main.before(head);}
  const item=nav.querySelector('.nav-item.active[data-view]'),name=(item?.querySelector('.nav-label,span')?.textContent||item?.getAttribute('aria-label')||'').trim(),said=[...main.querySelectorAll('.studio-heading p,.section-heading p')].map(e=>e.textContent.trim()).find(Boolean)||'';
  if(head.firstChild.textContent!==name)head.firstChild.textContent=name;if(head.lastChild.textContent!==said)head.lastChild.textContent=said;
}
new MutationObserver(soon).observe(root,{attributes:true,attributeFilter:['data-world','data-motion','data-orbit','lang','dir']});
if(nav)new MutationObserver(soon).observe(nav,{subtree:true,attributes:true,attributeFilter:['class']});
for(const id of ['playerModal','detailsModal']){const el=document.getElementById(id);if(el)new MutationObserver(soon).observe(el,{attributes:true,attributeFilter:['class']});}
for(const el of [main,document.getElementById('detailsModal')])if(el)new MutationObserver(list=>{if(kind()&&list.some(m=>!box?.contains(m.target)))soon();}).observe(el,{childList:true,subtree:true});
new MutationObserver(()=>{if(kind()&&talking())soon();}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
document.addEventListener('visibilitychange',tell);addEventListener('resize',soon);for(const e of ['play','pause','ended'])document.addEventListener(e,()=>{if(kind())soon();},true);
addEventListener('scroll',()=>{if(!kind()||!box)return;drift();clearTimeout(timer);timer=setTimeout(tell,120);},{passive:true});
let asked=0;addEventListener('pointermove',e=>{if(!worker||asked)return;asked=requestAnimationFrame(()=>{asked=0;worker?.postMessage({aim:[e.clientX/innerWidth-.5,e.clientY/innerHeight-.5]});});},{passive:true});
root.addEventListener('azure:mind-mood',e=>{mood=e.detail;if(worker)worker.postMessage({mood});});
let beat=0;root.addEventListener('azure:voice-level',e=>{if(!worker||Math.abs(e.detail-beat)<.015)return;beat=e.detail;worker.postMessage({amp:beat});});
setInterval(()=>{if(worker)tell();},300000);tell();
