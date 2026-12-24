// The space theme: starts the city of light, flies to another part of it with every page, and stops it whenever it would be in the way.
const root=document.documentElement,EYES={home:[0,1.05,-.02,0],live:[0,5.6,-.1,0],sports:[0,5.6,-.1,0],movie:[.75,.5,.07,-.16],series:[-.8,2.7,-.03,.2],unified:[0,12.5,-.5,.35],favorites:[0,.35,.2,0],recent:[-.6,1.5,.02,.3],downloads:[0,8.2,-.36,-.3],playlist:[.5,3.6,-.05,-.4],party:[-.4,4.4,-.04,.3],settings:[0,3.4,.03,.75]};
let worker=null,canvas=null,sent='',scrolled=0,timer=0;
const space=()=>root.dataset.world==='grid';
const shown=id=>{const el=document.getElementById(id);return Boolean(el)&&!el.classList.contains('hidden');};
const still=()=>root.dataset.motion==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches;
const wanted=()=>space()&&!document.hidden&&!shown('playerModal')&&!shown('detailsModal')&&performance.now()-scrolled>220&&![...document.querySelectorAll('video')].some(v=>!v.paused&&!v.ended);
function open(){
  if(worker||!space())return;
  canvas=document.createElement('canvas');canvas.id='azureGrid';canvas.setAttribute('aria-hidden','true');document.body.prepend(canvas);
  try{
    const off=canvas.transferControlToOffscreen();worker=new Worker('/azure-space-worker.js');
    worker.onmessage=({data})=>{if(data.failed)close();else{if(data.ready)canvas?.classList.add('is-ready');root.dataset.gridScale=data.scale.toFixed(2)+' '+(data.cost||0).toFixed(1);}};worker.onerror=close;
    worker.postMessage({canvas:off,size:size(),eye:eye(),still:still()},[off]);
  }catch{close();}
}
// Without the scene the theme's own still background remains.
function close(){worker?.terminate();worker=null;canvas?.remove();canvas=null;sent='';}
const size=()=>({w:innerWidth,h:innerHeight});
const view=()=>document.querySelector('#sidebar .nav-item.active[data-view]')?.dataset.view||'home',eye=()=>EYES[view()]||EYES.home;
function tell(){
  if(!space()){if(worker)close();return;}open();if(!worker)return;
  root.dataset.place=view();const now={eye:eye(),still:still(),run:wanted(),size:size()},key=JSON.stringify(now);if(key===sent)return;
  const was=sent?JSON.parse(sent):{};sent=key;const change={still:now.still,run:now.run,size:now.size};if(String(was.eye)!==String(now.eye))change.eye=now.eye;worker.postMessage(change);
}
const soon=()=>{clearTimeout(timer);timer=setTimeout(tell,60);};
new MutationObserver(soon).observe(root,{attributes:true,attributeFilter:['data-world','data-motion']});
const nav=document.querySelector('#sidebar .nav');if(nav)new MutationObserver(soon).observe(nav,{subtree:true,attributes:true,attributeFilter:['class']});
for(const id of ['playerModal','detailsModal']){const el=document.getElementById(id);if(el)new MutationObserver(soon).observe(el,{attributes:true,attributeFilter:['class']});}
document.addEventListener('visibilitychange',tell);addEventListener('resize',soon);for(const e of ['play','pause','ended'])document.addEventListener(e,soon,true);
addEventListener('scroll',()=>{const first=performance.now()-scrolled>220;scrolled=performance.now();if(first)tell();const deep=scrollY>420;if(space()&&deep!==('deep' in root.dataset)){if(deep)root.dataset.deep='';else delete root.dataset.deep;}clearTimeout(timer);timer=setTimeout(tell,260);},{capture:true,passive:true});
tell();

// Readings beside the street, taken from what the page already shows.
let reading=0;
function readings(){
  const hero=document.querySelector('#mainView .library-feature.is-living');if(!space()||!hero)return;
  const rows=[...document.querySelectorAll('#mainView .royal-tile')].map(t=>[t.querySelector('strong')?.textContent,t.querySelector('small')?.textContent]).filter(r=>r[0]&&r[1]).slice(0,3);
  const days=document.querySelector('.azure-subscription-card')?.innerText.match(/(\d[\d,.٬]*)\s*(\D{2,12})$/),lang=root.lang||'ar',now=new Date(),end=[[now.toLocaleDateString(lang+'-u-nu-latn',{weekday:'long'}),now.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})]];
  if(days)end.push([document.querySelector('#activeSubscriptionState')?.textContent.trim()||'',days[1]+' '+days[2].trim()]);
  for(const [side,list] of [['start',rows],['end',end]]){
    let box=hero.querySelector('.space-hud.is-'+side);const key=JSON.stringify(list);if(box?.dataset.key===key)continue;
    if(!box){box=document.createElement('div');box.className='space-hud is-'+side;box.setAttribute('aria-hidden','true');hero.append(box);}
    box.dataset.key=key;box.replaceChildren(...list.map(([name,value])=>{const row=document.createElement('span'),b=document.createElement('b');b.textContent=value;row.append(name,b);return row;}));
  }
}
const read=()=>{if(!reading)reading=setTimeout(()=>{reading=0;readings();},120);};
const page=document.getElementById('mainView');if(page)new MutationObserver(read).observe(page,{childList:true,subtree:true});
new MutationObserver(read).observe(root,{attributes:true,attributeFilter:['data-world','lang']});setInterval(()=>{if(!document.hidden)readings();},20000);read();
