// The Stargate theme: every section stands in the same temple, each at its own spot before the gate. The gate dials when the
// app starts and when the assistant is called, and the film that is chosen shows in its water. A worker draws it all.
const root=document.documentElement,main=document.getElementById('mainView'),nav=document.querySelector('#sidebar .nav');
const PLACES={home:'home',live:'live',movie:'movie',series:'series',unified:'library',playlist:'library',favorites:'favorites',recent:'recent',downloads:'downloads',settings:'settings'};
let worker=null,box=null,canvas=null,sent='',timer=0,late=0,failed=false,head=null,began=false,pointed='',pictureKey='',turn=0;
const on=()=>root.dataset.world==='gate',still=()=>root.dataset.motion==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches,rtl=()=>root.dir!=='ltr';
const shown=id=>{const el=document.getElementById(id);return Boolean(el)&&!el.classList.contains('hidden');},view=()=>nav?.querySelector('.nav-item.active[data-view]')?.dataset.view||'home',talking=()=>root.dataset.orbit==='on';
function open(){
  if(worker||failed)return;
  box=document.createElement('div');box.id='gateScene';box.setAttribute('aria-hidden','true');canvas=document.createElement('canvas');box.append(canvas);document.body.prepend(box);
  try{
    put();const off=canvas.transferControlToOffscreen(),now=box.getBoundingClientRect();worker=new Worker('/azure-gate-worker.js');
    worker.onmessage=({data})=>{if(data.failed){failed=true;close();}else{if(data.ready)box?.classList.add('is-ready');root.dataset.sceneCost=(data.cost||0).toFixed(1)+' '+(data.share??1).toFixed(2)+' '+(data.skip??0);}};worker.onerror=()=>{failed=true;close();};
    worker.postMessage({canvas:off,size:{w:now.width||innerWidth,h:now.height||innerHeight},still:still(),flip:rtl()?1:-1,goal:goal()},[off]);pictureKey='';
  }catch{failed=true;close();}
}
// Without the scene the pages stand on the theme's own dark ground, and the films are shown the usual way.
function close(){worker?.terminate();worker=null;box?.remove();box=canvas=null;sent='';root.toggleAttribute('data-gate-off',failed&&on());}
/** The place, and what the gate does there: opens by dialling, stands open, or is shut. */
function goal(){
  if(talking()||shown('detailsModal')){if(began)began='open';return talking()?{place:'hall',mode:'dial'}:{place:'film',mode:'open'};}
  const place=PLACES[view()]||'library';if(place==='settings')return {place,mode:'shut'};
  const mode=place==='home'&&!began?'first':place==='home'&&began==='first'?'first':'open';if(place==='home'&&!began)began='first';else if(place!=='home')began='open';return {place,mode};
}
function put(){
  const host=talking()?document.querySelector('.orbit'):shown('detailsModal')?document.querySelector('.film-scene'):document.body;if(!host||!box)return;
  if(box.parentElement!==host){if(host===document.body)host.prepend(box);else if(talking())host.querySelector('.orbit-stage').before(box);else host.querySelector('.scene-art').after(box);box.style.transform='';box.style.opacity='';}
  box.classList.toggle('is-band',host===document.body&&view()!=='home');drift();
}
/** The scene goes up with its page and fades, so the posters below have the page to themselves. */
function drift(){if(!box)return;const y=box.parentElement===document.body?scrollY:0;box.style.transform=y?`translate3d(0,${-Math.min(y,innerHeight)}px,0)`:'';box.style.opacity=y?Math.max(0,1-y/(innerHeight*.62)).toFixed(3):'';}
function tell(){
  if(!on()){if(worker)close();root.removeAttribute('data-gate-off');head?.remove();head=null;began=false;return;}
  title();if(!worker)open();if(!worker)return;put();
  const away=box.parentElement===document.body&&scrollY>innerHeight*.62,playing=shown('playerModal')||[...document.querySelectorAll('video')].some(v=>!v.paused&&!v.ended&&v.clientWidth>innerWidth*.5),r=box.getBoundingClientRect();
  const next={run:!document.hidden&&!away&&!playing,still:still(),flip:rtl()?1:-1,size:{w:Math.round(r.width)||innerWidth,h:Math.round(r.height)||innerHeight},goal:goal()},key=JSON.stringify(next);
  if(key!==sent){sent=key;worker.postMessage(next);}choose();
}
const soon=()=>{clearTimeout(timer);timer=setTimeout(tell,40);clearTimeout(late);late=setTimeout(tell,900);};

// --- the film in the water: the chosen one at home and in its own page, the one pointed at in a section
const layer=host=>{const l=[...(host?.querySelectorAll('.scene-layer')||[])].at(-1);return l?.querySelector('.scene-wide:not(.scene-soft)')||l?.querySelector('.scene-card img')||l?.querySelector('img');};
function which(){
  if(talking())return document.querySelector('.orbit-card.is-lit img')||document.querySelector('.orbit-card img');
  if(shown('detailsModal'))return layer(document.querySelector('.film-scene'));if(view()==='home')return layer(main?.querySelector('.is-living'));if(view()==='settings'||view()==='live')return null;
  return [...(main?.querySelectorAll('.media-card img,.nova-unified-poster img')||[])].find(i=>i.src===pointed)||main?.querySelector('.media-card .poster img,.nova-unified-poster img');
}
function light(source){
  // The colour that the film throws on the stone.
  const c=document.createElement('canvas');c.width=c.height=12;const d=c.getContext('2d',{willReadFrequently:true});d.drawImage(source,0,0,12,12);const a=d.getImageData(0,0,12,12).data,sum=[0,0,0];let n=0;
  for(let i=0;i<a.length;i+=4){const v=[a[i],a[i+1],a[i+2]].map(x=>(x/255)**2.2),max=Math.max(...v),w=(max-Math.min(...v))/(max+.02)*.8+max+.05;v.forEach((x,k)=>{sum[k]+=x*w;});n+=w;}
  const v=sum.map(x=>x/n+.004),l=v[0]*.25+v[1]*.6+v[2]*.15;return v.map((x,k)=>Math.min(1.5,x/l*.5)*.78+[.18,.55,1][k]*.22);
}
function choose(){
  const el=which(),url=el?.currentSrc||el?.src||'';
  // A section without films has the gate's own water.
  if(!url&&worker&&pictureKey&&!talking()&&!shown('detailsModal')&&view()!=='home'){pictureKey='';turn++;worker.postMessage({film:null});}
  if(!url||url===pictureKey||url.startsWith('data:image/svg'))return;pictureKey=url;const mine=++turn,i=new Image();i.crossOrigin='anonymous';i.referrerPolicy='no-referrer';i.decoding='async';
  i.onload=async()=>{try{if(mine!==turn||!worker||i.naturalWidth<40)return;const wide=Math.min(1280,i.naturalWidth),bitmap=await createImageBitmap(i,{resizeWidth:wide,resizeQuality:'high',colorSpaceConversion:'none',premultiplyAlpha:'none'});if(mine!==turn||!worker)return bitmap.close();worker.postMessage({film:{bitmap,colour:light(i)}},[bitmap]);}catch{}};i.src=url;
}
let dwell=0;const point=ev=>{if(!worker||talking()||shown('detailsModal'))return;const card=ev.target.closest?.('.media-card,.nova-unified-card,.nova-unified-row');const img=card?.querySelector('img');if(!img?.src||img.src===pointed)return;clearTimeout(dwell);dwell=setTimeout(()=>{pointed=img.src;choose();},260);};
main?.addEventListener('pointerover',point,{passive:true});main?.addEventListener('focusin',point);

// --- the head of a section: its name before the gate
function title(){
  const place=view(),frame=main?.parentElement;root.dataset.place=place;if(place==='home'||!frame){head?.remove();head=null;return;}
  if(!head){head=document.createElement('div');head.id='gateHead';head.setAttribute('aria-hidden','true');head.innerHTML='<strong></strong><span></span>';main.before(head);}
  const item=nav.querySelector('.nav-item.active[data-view]'),name=(item?.querySelector('.nav-label,span')?.textContent||item?.getAttribute('aria-label')||item?.title||'').trim();
  const said=[...main.querySelectorAll('.studio-heading p,.catalog-content>.section-heading p,.section-heading p')].map(e=>e.textContent.trim()).find(Boolean)||'';
  if(head.firstChild.textContent!==name)head.firstChild.textContent=name;if(head.lastChild.textContent!==said)head.lastChild.textContent=said;
}
new MutationObserver(soon).observe(root,{attributes:true,attributeFilter:['data-world','data-motion','data-orbit','lang','dir']});
if(nav)new MutationObserver(soon).observe(nav,{subtree:true,attributes:true,attributeFilter:['class']});
for(const id of ['playerModal','detailsModal']){const el=document.getElementById(id);if(el)new MutationObserver(soon).observe(el,{attributes:true,attributeFilter:['class']});}
for(const el of [main,document.getElementById('detailsModal')])if(el)new MutationObserver(list=>{if(on()&&list.some(m=>!box?.contains(m.target)))soon();}).observe(el,{childList:true,subtree:true});
new MutationObserver(()=>{if(on()&&talking())soon();}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
document.addEventListener('visibilitychange',tell);addEventListener('resize',soon);for(const e of ['play','pause','ended'])document.addEventListener(e,()=>{if(on())soon();},true);
addEventListener('scroll',()=>{if(!on()||!box)return;drift();clearTimeout(timer);timer=setTimeout(tell,120);},{passive:true});
let asked=0;addEventListener('pointermove',e=>{if(!worker||asked)return;asked=requestAnimationFrame(()=>{asked=0;worker?.postMessage({aim:[e.clientX/innerWidth-.5,e.clientY/innerHeight-.5]});});},{passive:true});
let beat=0;root.addEventListener('azure:voice-level',e=>{if(!worker||Math.abs(e.detail-beat)<.015)return;beat=e.detail;worker.postMessage({amp:beat});});
tell();
