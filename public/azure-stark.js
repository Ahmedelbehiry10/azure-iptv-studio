// The workshop theme: one instrument of light stands in every section, throws the film of tonight into the air at home,
// comes apart inside a film and beats with the voice of the assistant. This file says where it stands; a worker draws it.
const root=document.documentElement,main=document.getElementById('mainView'),nav=document.querySelector('#sidebar .nav');
// What stands in each section, how far its middle is from the middle of the drawing, and its size.
const THINGS={live:['globe',.55,.118],movie:['reel',0,.17],series:['helix',0,.112],settings:['gyro',.5,.112],playlist:['core',0,.155],unified:['core',0,.155],favorites:['heart',0,.125],recent:['clock',.1,.16],downloads:['funnel',.1,.13]};
let worker=null,canvas=null,sent='',timer=0,failed=false,head=null,late=0;
const on=()=>root.dataset.world==='stark',wide=()=>innerWidth>=1100&&innerHeight>=620,still=()=>root.dataset.motion==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches;
const shown=id=>{const el=document.getElementById(id);return Boolean(el)&&!el.classList.contains('hidden');};
const view=()=>nav?.querySelector('.nav-item.active[data-view]')?.dataset.view||'home',rtl=()=>root.dir!=='ltr';
const talking=()=>root.dataset.orbit==='on';
function open(){
  if(worker||failed)return;
  canvas=document.createElement('canvas');canvas.id='starkScene';canvas.setAttribute('aria-hidden','true');document.body.prepend(canvas);
  try{
    const off=canvas.transferControlToOffscreen();worker=new Worker('/azure-stark-worker.js');
    worker.onmessage=({data})=>{if(data.failed){failed=true;close();}else{if(data.ready)canvas?.classList.add('is-ready');root.dataset.sceneCost=(data.cost||0).toFixed(1)+' '+(data.share??1)+' '+(data.skip??0);}};worker.onerror=()=>{failed=true;close();};
    worker.postMessage({canvas:off,size:{w:innerWidth,h:innerHeight},still:still(),cut:true,goal:goal()},[off]);
  }catch{failed=true;close();}
}
// Without the scene the pages stand on the theme's own dark ground.
function close(){worker?.terminate();worker=null;canvas?.remove();canvas=null;sent='';}
/** Places are measured from the top of the page, so the drawing need not be told about scrolling. */
function goal(){
  const W=innerWidth,H=innerHeight,x=v=>rtl()?v:1-v,place=view();
  if(talking())return {x:.5,y:1-138/H,s:Math.min(.09,74/H),tilt:.42,open:.55,dim:1,show:['reactor']};
  if(shown('detailsModal'))return {x:x(.215),y:.42,s:.112,tilt:.24,open:1.7,dim:.95,amp:0,show:['reactor']};
  if(place==='home'){
    const p=main?.querySelector('.is-living .scene-layers')?.getBoundingClientRect();
    if(!wide()||!p?.width)return {x:.5,y:.8,s:.11,tilt:.3,open:1,dim:.5,amp:0,show:['base','reactor']};
    const top=p.top+scrollY,end=top+p.height,s=Math.min(W*.088,(H-end)/2.25);
    return {x:(p.left+p.width/2)/W,y:(end+s*1.06)/H,s:s/H,tilt:.25,open:1,dim:1,amp:0,rect:[p.left/W,top/H,p.right/W,end/H],show:['base','reactor','beam','cells']};
  }
  const [name,mid,size]=THINGS[place]||THINGS.unified,s=Math.min(size,size*W/1.7/H);
  return {x:x(wide()?.2:.24),y:.215+mid*s,s,tilt:.26,open:1,dim:wide()?.95:.6,amp:0,show:[name]};
}
function put(){
  const host=talking()?document.querySelector('.orbit'):shown('detailsModal')?document.querySelector('.film-scene'):document.body;if(!host||canvas.parentElement===host)return;
  if(host===document.body)host.prepend(canvas);else host.querySelector(talking()?'.orbit-stage':'.scene-art').before(canvas);
  if(!talking()&&host!==document.body)host.querySelector('.scene-art').after(canvas);canvas.style.transform='';canvas.style.opacity='';drift();
}
/** The scene goes up with its page and fades, so the posters below have the page to themselves. */
function drift(){
  if(!canvas)return;const y=canvas.parentElement===document.body?scrollY:0;canvas.style.transform=y?`translate3d(0,${-Math.min(y,innerHeight)}px,0)`:'';canvas.style.opacity=y?Math.max(0,1-y/(innerHeight*.62)).toFixed(3):'';
}
function tell(){
  if(!on()){if(worker)close();document.querySelectorAll('.stark-say,.stark-tags').forEach(e=>e.remove());head?.remove();head=null;return;}
  title();if(!worker)open();words();if(!worker)return;put();
  const away=canvas.parentElement===document.body&&scrollY>innerHeight*.62,playing=shown('playerModal')||[...document.querySelectorAll('video')].some(v=>!v.paused&&!v.ended&&v.clientWidth>innerWidth*.5);
  const next={run:!document.hidden&&!away&&!playing,still:still(),size:{w:innerWidth,h:innerHeight},goal:goal()},key=JSON.stringify(next);if(key===sent)return;sent=key;worker.postMessage(next);
}
const soon=()=>{clearTimeout(timer);timer=setTimeout(tell,40);clearTimeout(late);late=setTimeout(tell,900);};

// --- the head of a section: its name beside its instrument
function title(){
  const place=view(),box=main?.parentElement;root.dataset.place=place;if(place==='home'||!box){head?.remove();head=null;return;}
  if(!head){head=document.createElement('div');head.id='starkHead';head.setAttribute('aria-hidden','true');head.innerHTML='<strong></strong><span></span>';main.before(head);}
  const item=nav.querySelector('.nav-item.active[data-view]'),name=(item?.querySelector('.nav-label,span')?.textContent||item?.getAttribute('aria-label')||item?.title||'').trim();
  const said=[...main.querySelectorAll('.studio-heading p,.catalog-content>.section-heading p,.section-heading p')].map(e=>e.textContent.trim()).find(Boolean)||'';
  if(head.firstChild.textContent!==name)head.firstChild.textContent=name;if(head.lastChild.textContent!==said)head.lastChild.textContent=said;
}
const HELLO={
  ar:[h=>h<5||h>=17?'مساء الخير يا فندم':h<12?'صباح الخير يا فندم':'أهلاً يا فندم','تحب تتفرج على إيه؟',['التقييم','المدة','السنة','النوع']],
  en:[h=>h<5||h>=17?'Good evening, boss':h<12?'Good morning, boss':'Welcome back, boss','What shall we watch?',['Rating','Length','Year','Kind']],
  fr:[h=>h>=17||h<5?'Bonsoir, patron':'Bonjour, patron','Que regardons-nous ?',['Note','Durée','Année','Type']],
  es:[h=>h>=20||h<5?'Buenas noches, jefe':'Hola, jefe','¿Qué vemos?',['Nota','Duración','Año','Tipo']],
  it:[h=>h>=17||h<5?'Buonasera, capo':'Buongiorno, capo','Cosa guardiamo?',['Voto','Durata','Anno','Tipo']]
};
// Where the lines leave the reactor, and where their words stand, in its own measure.
const LINES=[[[-1.0,.02,.5],[-1.95,.36]],[[-.72,-.26,.62],[-1.95,-.3]],[[1.0,-.05,.5],[1.95,.36]],[[1.02,-.42,.55],[1.95,-.3]]];
const FILM=[[[.8,.35,.3],[1.55,1.25]],[[-.8,.35,.3],[-1.35,1.05]],[[1,-.6,.4],[1.75,-.15]],[[-1,-.6,.4],[-1.5,-.35]]];
function spot([x,y,z],o){const Z=5.4,c=Math.cos(o.tilt),s=Math.sin(o.tilt),depth=Z-(y*s+z*c),k=o.s*innerHeight*Z/depth;return [o.x*innerWidth+x*k,o.y*innerHeight-(y*c-z*s)*k];}
// The same readings inside a film, beside the reactor that came apart there.
function facts(){
  const scene=document.querySelector('#detailsModal .film-scene'),stats=document.querySelector('#detailsContent .cinema-stats'),o=goal();let tags=scene?.querySelector('.stark-tags');
  if(!scene||!stats||!shown('detailsModal')||!wide()||failed||scene.querySelector('.film-person:not([hidden])')){tags?.remove();return;}
  const rows=[...stats.querySelectorAll(':scope>span[title]')].map(s=>{const v=s.textContent.trim(),m=/^([^\d]{3,}?)\s*([\d.]+%?)$/.exec(v);return m?[m[1],m[2]]:[s.title,v];}).filter(r=>r[0]&&r[1]).slice(0,4);tags=draw(scene,tags,rows,o,FILM,0);
}
function draw(host,tags,rows,o,lines,scroll){
  const box=host.getBoundingClientRect(),at={x:-box.left,y:-box.top-scroll},key=JSON.stringify([rows,o.x,o.y,o.s,at.x,at.y,innerWidth]);if(tags?.dataset.key===key)return tags;
  if(!tags){tags=document.createElement('div');tags.className='stark-tags';tags.setAttribute('aria-hidden','true');host.append(tags);}tags.dataset.key=key;
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');tags.replaceChildren(svg);
  rows.forEach(([name,value],i)=>{
    const [from,to]=lines[i],a=spot(from,o),bx=o.x*innerWidth+to[0]*o.s*innerHeight,by=o.y*innerHeight-to[1]*o.s*innerHeight,left=to[0]<0,p=document.createElementNS(ns,'path'),q=([x,y])=>(x+at.x).toFixed(1)+' '+(y+at.y).toFixed(1);
    p.setAttribute('d',`M${q(a)}L${q([bx+(left?26:-26),by])}L${q([bx,by])}M${q([a[0]-3,a[1]])}h6M${q([a[0],a[1]-3])}v6`);svg.append(p);
    const t=document.createElement('span'),b=document.createElement('b');b.textContent=value;t.append(name,b);t.className=left?'is-left':'';t.style.top=(by+at.y)+'px';t.style.left=(bx+at.x+(left?-8:8))+'px';tags.append(t);
  });
  return tags;
}
function words(){
  facts();
  const hero=main?.querySelector('.library-feature.is-living');if(!hero||view()!=='home')return;const w=HELLO[root.lang]||HELLO.en;
  let say=hero.querySelector('.stark-say');if(!say){say=document.createElement('button');say.type='button';say.className='stark-say';say.innerHTML='<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><span></span>';say.addEventListener('click',()=>document.getElementById('smartOpen')?.click());hero.append(say);}
  const line=w[0](new Date().getHours())+(root.lang==='ar'?'. ':'. ')+w[1];if(say.lastChild.textContent!==line)say.lastChild.textContent=line;
  let tags=hero.querySelector('.stark-tags');const o=goal();if(!wide()||!o.rect||failed){tags?.remove();return;}
  const chip=hero.querySelector('.feature-meta'),score=chip?.querySelector('.spot-score')?.textContent.replace(/[^\d.]/g,'')||'',rest=(chip?.textContent||'').replace(/★\s*[\d.]+/,'').split('·').map(v=>v.trim()).filter(Boolean);
  const strip=(hero.querySelector('.up-next [aria-pressed=true] small')?.textContent||'').split('·').map(v=>v.trim()),all=[...new Set([...rest,...strip])].filter(Boolean),year=all.find(v=>/^\d{4}$/.test(v))||'',long=all.find(v=>/^\d{1,3}\s*\D+$/.test(v))||'',kind=all.filter(v=>v!==year&&v!==long).at(-1)||'';
  const rows=[[w[2][0],score&&Number(score)>0?score:''],[w[2][1],long],[w[2][2],year],[w[2][3],kind]].filter(r=>r[1]);
  draw(hero,tags,rows,o,LINES,scrollY);
}
new MutationObserver(soon).observe(root,{attributes:true,attributeFilter:['data-world','data-motion','data-orbit','lang','dir']});
if(nav)new MutationObserver(soon).observe(nav,{subtree:true,attributes:true,attributeFilter:['class']});
for(const id of ['playerModal','detailsModal']){const el=document.getElementById(id);if(el)new MutationObserver(soon).observe(el,{attributes:true,attributeFilter:['class']});}
for(const el of [main,document.getElementById('detailsContent')])if(el)new MutationObserver(list=>{if(on()&&list.some(m=>!m.target.closest?.('.stark-tags,.stark-say')))soon();}).observe(el,{childList:true,subtree:true});
document.addEventListener('visibilitychange',tell);addEventListener('resize',soon);for(const e of ['play','pause','ended'])document.addEventListener(e,()=>{if(on())soon();},true);
addEventListener('scroll',()=>{if(!on()||!canvas)return;drift();clearTimeout(timer);timer=setTimeout(tell,120);},{passive:true});
let asked=0;addEventListener('pointermove',e=>{if(!worker||asked)return;asked=requestAnimationFrame(()=>{asked=0;worker?.postMessage({aim:[e.clientX/innerWidth-.5,e.clientY/innerHeight-.5]});});},{passive:true});
// How strongly the assistant speaks or listens at this moment.
let beat=0;root.addEventListener('azure:voice-level',e=>{if(!worker||Math.abs(e.detail-beat)<.015)return;beat=e.detail;worker.postMessage({amp:beat});});
tell();
