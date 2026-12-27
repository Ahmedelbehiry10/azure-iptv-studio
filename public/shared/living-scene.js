// The picture behind the home page and the film page, the way one opens out of the other, and the curved stage where
// films and people stand.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
/** Short films by day, long ones in the evening. */
export const partOfDay=hour=>hour>=5&&hour<17?'day':'night';
export const dayPlan=part=>({type:'movie',sort:'rating',...(part==='day'?{minutes_max:100}:{minutes_min:115})});
/** A few of the best, not the same ones every day. Only films whose length is known. */
export function pickForNow(rows,{profile,skip=new Set(),seed='',limit=4}){
  const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619);h^=h>>>13;h=Math.imul(h,1540483477);return (h^h>>>15)>>>0;},out=[];
  for(const g of rows.slice(0,40)){
    const own=g.sources.find(s=>s.profile===profile);if(!own||!g.facts?.minutes||skip.has('movie:'+own.id))continue;
    out.push({at:hash(seed+own.id),row:{type:'movie',minutes:g.facts.minutes,item:{...own,year:own.year||g.facts.year||'',filmMinutes:g.facts.minutes}}});
  }
  return out.sort((a,b)=>a.at-b.at).slice(0,limit).map(x=>x.row);
}
/** The same picture in the size that a whole screen needs. */
export const bigger=(url,wide)=>String(url||'').replace(/^(https?:\/\/image\.tmdb\.org\/t\/p\/)[^/]+\//,(_,a)=>a+(wide?'w1280':'w780')+'/');

/** The title as a person says it: without the quality and language marks that providers put in brackets. */
export function plainTitle(name){
  const s=String(name||''),t=s.replace(/\s*\[[a-z]{1,3}\]/gi,' ').replace(/\s*[[({|](?:[248]k|f?hd|uhd|sd|hdr\d*|hevc|h\.?26[45]|\d{3,4}p|multi|sub(?:bed|s)?|dub(?:bed)?|cam|web-?dl|blu-?ray|مترجم|مدبلج)[\])}|]/gi,' ').replace(/\s+/g,' ').trim();
  return t||s;
}
/** Places on a curved stage. The first stands where reading starts; the one that is pointed at steps forward. */
export function stageSeats(count,{width,card,gap=1.06,bend=5.5,lit=-1,rtl=true}){
  const step=count>1?Math.max(0,Math.min(card*gap,(width-card)/(count-1))):0,side=rtl?1:-1;
  return Array.from({length:count},(_,i)=>{
    const o=(count-1)/2-i,me=i===lit,push=lit<0||me?0:Math.sign(lit-i)*card*.12/Math.abs(i-lit);
    const half=(width-card*(me?1.14:1))/2;
    return {x:side*clamp(o*step+push,-half,half),y:me?-card*.14:-o*o*card*.011,z:me?card*.42:-o*o*card*.022,turn:me?0:-side*o*bend,over:me?40:20-Math.round(Math.abs(o))};
  });
}
/** Places in a straight row that slides: `at` is the card in the middle and may be between two cards. The row has no end:
 *  a card that leaves on one side fades out there and comes back on the other. `grown` says how far each one has grown. */
const SMALL=.92,GROWTH=.2,GAP=.1;
export function rowSeats(count,at,{width,card,rtl=true,grown=[]}){
  const side=rtl?-1:1,edge=count/2,off=Array.from({length:count},(_,i)=>{const d=((i-at)%count+count)%count;return d>edge?d-count:d;});
  return off.map((d,i)=>{
    // A card that grows moves the others away by half of what it gained, so every gap stays the same.
    const push=grown.reduce((sum,g,j)=>j===i?sum:sum+(g||0)*Math.sign(d-off[j]),0)*card*GROWTH/2,x=side*(d*card*(SMALL+GAP)+push),out=(Math.abs(x)+card*.42-width/2)/(card*.4);
    return {d,x,size:SMALL+(grown[i]||0)*GROWTH,show:count<2?1:clamp(Math.min((edge-Math.abs(d))*2,1-out),0,1),over:30-Math.round(Math.abs(d)*2)+Math.round((grown[i]||0)*8)};
  });
}
/** Slides that row of cards: by the arrows, by dragging, by a sideways wheel and from the keyboard. */
export function row(box,{size,rtl,still,onturn}){
  let at=0,goal=0,frame=0,last=0,drag=null,wheel=0,dropped=0,chosen=0,grown=[];
  const list=()=>[...box.children],wrap=(n,c)=>((n%c)+c)%c;
  function lay(){
    const nodes=list(),{card,ratio}=size(),seats=rowSeats(nodes.length,at,{width:box.clientWidth,card,rtl:rtl(),grown});
    nodes.forEach((n,i)=>{const p=seats[i],s=n.style;s.width=card+'px';s.height=card*ratio+'px';s.zIndex=p.over;s.opacity=p.show.toFixed(2);s.visibility=p.show<.05?'hidden':'visible';s.transform=`translate(${(p.x-card/2).toFixed(1)}px,0) scale(${p.size.toFixed(3)})`});
  }
  /** Brings the sizes nearer to where they are going; true while there is still a way to go. */
  function grow(by){let more=false;grown=list().map((_,i)=>{const to=i===chosen?1:0,now=(grown[i]||0)+(to-(grown[i]||0))*by;if(Math.abs(to-now)<.004)return to;more=true;return now;});return more;}
  function run(now){
    const t=Math.min(.05,(now-last)/1000||.016);last=now;
    if(!drag){at+=(goal-at)*(1-Math.exp(-9*t));if(Math.abs(goal-at)<.002)at=goal;}
    const more=grow(1-Math.exp(-11*t));lay();frame=box.isConnected&&(drag||at!==goal||more)?requestAnimationFrame(run):0;
  }
  const go=()=>{if(still()){if(!drag)at=goal;grow(1);lay();return;}if(!frame){last=performance.now();frame=requestAnimationFrame(run);}};
  /** The next or the previous of the chosen one comes to the middle and is chosen. */
  function turn(by){const n=list().length;if(n<2)return;show(wrap(chosen+by,n));chosen=wrap(goal,n);go();onturn(chosen);}
  function choose(i){if(i<0||i===chosen)return;chosen=i;go();}
  /** Brings one card to the middle by the shorter way. */
  function show(i){const n=list().length;if(n<2||i<0)return;let d=wrap(i-Math.round(goal),n);if(d>n/2)d-=n;if(d){goal=Math.round(goal)+d;go();}}
  box.addEventListener('pointerdown',ev=>{if(ev.button||list().length<2)return;drag={x:ev.clientX,from:at,id:ev.pointerId,moved:false,v:0,t:ev.timeStamp,px:ev.clientX};});
  const move=ev=>{
    if(!drag||ev.pointerId!==drag.id)return;const dx=ev.clientX-drag.x;
    if(!drag.moved){if(Math.abs(dx)<7)return;drag.moved=true;box.setPointerCapture?.(drag.id);box.classList.add('is-dragged');}
    const step=size().card*(SMALL+GAP)*(rtl()?-1:1),dt=Math.max(1,ev.timeStamp-drag.t);drag.v=drag.v*.6+(ev.clientX-drag.px)/dt*.4;drag.t=ev.timeStamp;drag.px=ev.clientX;
    at=goal=drag.from-dx/step;go();
  };
  const end=ev=>{
    if(!drag||ev.pointerId!==drag.id)return;const d=drag;drag=null;box.classList.remove('is-dragged');if(!d.moved)return;dropped=ev.timeStamp;
    const step=size().card*(SMALL+GAP)*(rtl()?-1:1),n=list().length;goal=Math.round(at-clamp(d.v*160/step,-1.4,1.4));chosen=wrap(goal,n);go();onturn(chosen);
  };
  box.addEventListener('pointermove',move);box.addEventListener('pointerup',end);box.addEventListener('pointercancel',end);
  box.addEventListener('dragstart',ev=>ev.preventDefault());
  // Letting go of a dragged row is not a choice of the card under the pointer.
  box.addEventListener('click',ev=>{if(dropped&&ev.timeStamp-dropped<400){dropped=0;ev.stopPropagation();ev.preventDefault();}},true);
  box.addEventListener('wheel',ev=>{
    const by=ev.deltaX||(ev.shiftKey?ev.deltaY:0);if(!by||Math.abs(by)<Math.abs(ev.deltaY)&&!ev.shiftKey)return;ev.preventDefault();
    if(ev.timeStamp-wheel<260)return;wheel=ev.timeStamp;turn((by>0?1:-1)*(rtl()?-1:1));
  },{passive:false});
  box.addEventListener('keydown',ev=>{
    const by={ArrowLeft:rtl()?1:-1,ArrowRight:rtl()?-1:1}[ev.key];if(!by||ev.ctrlKey||ev.altKey||ev.metaKey)return;ev.preventDefault();ev.stopPropagation();
    turn(by);list()[wrap(goal,list().length)]?.focus({preventScroll:true});
  });
  return {lay,turn,choose,start(i){at=goal=chosen=Math.max(0,i);grown=[];grow(1);lay();},get busy(){return Boolean(drag||at!==goal);}};
}
/** Keeps the children of a box on that stage and moves them as the pointer or the keyboard goes from one to another. */
export function curve(box,{size,rtl,onlit}){
  let lit=null;const list=()=>[...box.children].filter(n=>!n.hidden&&!n.classList.contains('is-gone'));
  function lay(){
    const nodes=list(),{card,ratio,...more}=size(nodes.length),at=stageSeats(nodes.length,{width:box.clientWidth,card,rtl:rtl(),lit:nodes.indexOf(lit),...more});
    nodes.forEach((n,i)=>{const p=at[i];n.style.width=card+'px';n.style.height=card*ratio+'px';n.style.zIndex=p.over;n.style.transform=`translate3d(${(p.x-card/2).toFixed(1)}px,${p.y.toFixed(1)}px,${p.z.toFixed(1)}px) rotateY(${p.turn.toFixed(1)}deg)`;n.classList.toggle('is-lit',n===lit);});
    box.classList.toggle('has-lit',nodes.includes(lit));
  }
  const child=n=>{while(n&&n.parentElement!==box)n=n.parentElement;return n;};
  const point=n=>{if(n===lit)return;lit=n;lay();if(n)onlit?.(n);};
  box.addEventListener('pointerover',ev=>{const n=child(ev.target);if(n)point(n);});box.addEventListener('pointerleave',()=>point(null));
  box.addEventListener('focusin',ev=>{if(ev.target.matches(':focus-visible'))point(child(ev.target));});box.addEventListener('focusout',ev=>{if(!box.contains(ev.relatedTarget))point(null);});
  return {lay,clear(){lit=null;}};
}

// --- depth and dust: only while the picture can be seen
const hosts=new Set(),seen=h=>h.isConnected&&!document.hidden&&(h.closest('#detailsModal')?!h.closest('.hidden'):!document.body.classList.contains('no-scroll'));
let tilt=0;
function live(host,still){
  hosts.add(host);if(tilt)return;tilt=1;let ask=0,last=0;
  addEventListener('pointermove',ev=>{
    if(ask)return;ask=requestAnimationFrame(()=>{ask=0;for(const h of hosts){if(!h.isConnected){hosts.delete(h);continue;}if(still()||!seen(h))continue;h.style.setProperty('--mx',((ev.clientX/innerWidth-.5)*2).toFixed(3));h.style.setProperty('--my',((ev.clientY/innerHeight-.5)*2).toFixed(3));}});
  },{passive:true});
  const grains=Array.from({length:40},()=>({x:Math.random(),y:Math.random(),r:.5+Math.random()*1.3,v:.0006+Math.random()*.0014,p:Math.random()*6}));
  setInterval(()=>{
    for(const h of hosts){
      const c=h.querySelector('canvas');if(!c||!seen(h))continue;if(still()){c.width=0;continue;}
      const w=c.clientWidth,t=c.clientHeight,now=performance.now();if(c.width!==w)c.width=w;if(c.height!==t)c.height=t;
      const g=c.getContext('2d');g.clearRect(0,0,w,t);g.fillStyle='#ffe0a0';
      if(now-last>30){last=now;for(const d of grains){d.y-=d.v;if(d.y<0)d.y=1;}}
      for(const d of grains){g.globalAlpha=.2+.2*Math.sin(now/900+d.p);g.beginPath();g.arc((d.x+Math.sin(now/7000+d.p)*.01)*w,d.y*t,d.r,0,7);g.fill();}
    }
  },50);
}
const middle=r=>({x:r.left+r.width/2,y:r.top+r.height/2});
/** A round window that opens from a point until it covers everything. */
function circle(host,point,{close=false,ms=900}={}){
  const r=host.getBoundingClientRect(),x=point.x-r.left,y=point.y-r.top,far=Math.hypot(Math.max(x,r.width-x),Math.max(y,r.height-y))+4;
  const steps=[{clipPath:`circle(0px at ${x}px ${y}px)`},{clipPath:`circle(${far}px at ${x}px ${y}px)`}];if(close)steps.reverse();
  return {steps,options:{duration:ms,easing:close?'cubic-bezier(.5,0,.3,1)':'cubic-bezier(.45,.05,.2,1)',fill:close?'both':'none'}};
}
const image=(src,cls)=>{const i=new Image();i.alt='';i.decoding='async';i.referrerPolicy='no-referrer';i.className=cls;i.src=src;return i;};

/** Pictures that follow each other. A wide one fills the place; a poster alone stands whole, in its own size, among its colours. */
export function pictures(host,{still}){
  let now='',turn=0;host.innerHTML='<div class="scene-layers"></div><canvas></canvas>';const place=host.firstChild;live(host,still);
  return {
    clear(){delete host.dataset.poster;now='';turn++;place.textContent='';},
    set({poster='',wide='',clip=''},{at='',instant=false,from=null}={}){
      host.dataset.poster=poster||'';const key=at+'|'+(wide||poster);if(key===now)return;now=key;const mine=++turn,layer=document.createElement('div');layer.className='scene-layer'+(wide?' is-wide':'');
      const old=[...place.children];let shown=false;
      const show=()=>{
        if(mine!==turn||shown)return;shown=true;place.append(layer);const quick=instant||still();
        if(quick||from){layer.classList.add('is-now');layer.classList.add('is-on');}else{void layer.offsetWidth;layer.classList.add('is-on');}
        if(from&&!quick&&old.length){const c=circle(layer,from);layer.animate(c.steps,c.options);}
        setTimeout(()=>old.forEach(o=>o.remove()),quick?0:950);
      };
      const alone=()=>{layer.classList.remove('is-wide');layer.textContent='';if(!poster)return show();const card=image(poster,'');const box=document.createElement('div');box.className='scene-card';box.append(card);layer.append(image(poster,'scene-blur'),box);
        // Never drawn much larger than it is, so it stays sharp.
        const fit=()=>{if(card.naturalHeight)box.style.maxHeight=Math.max(250,Math.round(card.naturalHeight*1.2))+'px';};card.complete?fit():card.addEventListener('load',fit);show();};
      if(!wide)return alone();
      const big=image(wide,'scene-wide');
      if(clip&&!instant){const soft=image(clip,'scene-wide scene-soft');layer.append(soft);soft.decode().then(show,()=>soft.remove());}
      // The picture that is there stays until the new one can be drawn.
      big.decode().then(()=>{if(mine!==turn)return;if(shown)big.classList.add('is-late');layer.append(big);show();},()=>{if(mine===turn&&!shown)alone();});
    }
  };
}
/** The drawn title of the film in place of the written one, which stays for screen readers. */
const logos=new Map();
export function wearLogo(heading,url){
  if(!heading||!url)return;const put=()=>{if(!heading.isConnected||heading.classList.contains('has-logo'))return;const i=image(url,'film-logo'+(logos.get(url)==='dark'?' is-dark':''));i.setAttribute('aria-hidden','true');heading.before(i);heading.classList.add('has-logo');};
  if(logos.has(url))return logos.get(url)&&put();
  const i=new Image();i.crossOrigin='anonymous';i.referrerPolicy='no-referrer';
  i.onload=()=>{
    // A title drawn in black would be lost on a dark picture.
    let dark=false;try{const c=document.createElement('canvas');c.width=64;c.height=32;const g=c.getContext('2d');g.drawImage(i,0,0,64,32);const d=g.getImageData(0,0,64,32).data;let sum=0,n=0;for(let k=0;k<d.length;k+=4)if(d[k+3]>120){sum+=d[k]*.3+d[k+1]*.59+d[k+2]*.11;n++;}dark=n>0&&sum/n<46;}catch{}
    logos.set(url,dark?'dark':'light');put();
  };i.onerror=()=>logos.set(url,'');i.src=url;
}

export function filmScene({dialog,content,still,rtl,escape:e,safe,icon,text,number,find,look,openWork,current,reopen}){
  const el=document.createElement('div');el.className='film-scene';el.innerHTML='<div class="scene-art" aria-hidden="true"></div><div class="film-cast"></div><section class="film-person" hidden><div class="person-face" aria-hidden="true"></div><div class="person-words"><h2 dir="auto"></h2><p role="status"></p><div class="person-kinds" role="group" hidden></div></div><div class="person-films"></div></section><button type="button" class="film-back" hidden></button>';dialog.prepend(el);
  const q=s=>el.querySelector(s),art=q('.scene-art'),box=q('.film-cast'),person=q('.film-person'),face=q('.person-face'),shelf=q('.person-films'),back=q('.film-back'),views=pictures(art,{still});
  let origin=null,from=null,trail=[],stars=new Map(),ready=new Map(),active='',works=[],looking=0,owner=null,shown={},names=[],photos={},timer;
  const tall=()=>clamp(innerHeight*.29,150,300),castStage=curve(box,{rtl,size:()=>({card:tall()*.69,ratio:1/.69})});
  const filmStage=curve(shelf,{rtl,size:()=>{const h=clamp(innerHeight*.3,160,310);return {card:h/1.5,ratio:1.5,gap:.94,bend:7};},onlit(n){
    clearTimeout(timer);const w=works[Number(n.dataset.film)];timer=setTimeout(()=>{if(active&&w?.look&&(w.look.wide||w.look.poster||w.art))views.set({poster:w.look.poster||w.art,...w.look},{at:'work'+n.dataset.film,from:middle(n.getBoundingClientRect())});},130);
  }});

  // --- where a picture was when the person chose it
  function mark(img){const r=img?.getBoundingClientRect();origin=r?.width>30&&r.height>30&&r.bottom>0&&r.top<innerHeight?{el:img,point:middle(r),time:performance.now()}:null;}
  const pictureIn=node=>[...(node?.closest('.orbit-card,.media-card,.resume-tile,.azure-home-work,.film-work,.discovery-card,article,button')?.querySelectorAll('img')||[])].find(i=>i.clientWidth>30);
  document.addEventListener('click',ev=>{const i=pictureIn(ev.target);if(i)mark(i);},true);
  document.addEventListener('keydown',ev=>{if(ev.key==='Enter'){const i=pictureIn(document.activeElement);if(i)mark(i);}},true);

  function enter({series,same,...p}){
    dialog.classList.toggle('is-series',Boolean(series));el.style.height='';
    const o=origin&&performance.now()-origin.time<2600?origin:null,within=!same&&dialog.dataset.open==='1';origin=null;from=o?.el||null;dialog.dataset.open='1';
    if(!within)views.clear();closePerson();resetCast();shown=p;back.hidden=!trail.length;
    views.set(p,{instant:!within,from:within?o?.point:null});if(still())return;
    if(!within&&o&&!same){
      const c=circle(el,o.point,{ms:760});dialog.parentElement.classList.add('is-opening');el.animate(c.steps,c.options).finished.catch(()=>{}).then(()=>dialog.parentElement.classList.remove('is-opening'));
    }else if(!within)el.animate([{opacity:same?.4:0},{opacity:1}],{duration:300});
    if(same)art.animate([{transform:'none'},{transform:'scale(1.07)'}],{duration:900,easing:'cubic-bezier(.2,.7,.2,1)',fill:'forwards'});else art.getAnimations().forEach(a=>a.cancel());
    content.animate([{opacity:0,transform:'translateY(26px)'},{opacity:1,transform:'none'}],{duration:560,delay:o&&!same?300:120,easing:'cubic-bezier(.2,.82,.2,1)',fill:'backwards'});
  }
  function picture(p){shown={...shown,...p};if(!active)views.set(shown);}
  /** The film closes into the card it came from, when that card can still be seen. */
  function leave(quiet){
    const img=from;from=null;trail=[];origin=null;clearTimeout(timer);dialog.dataset.open='';dialog.parentElement.classList.remove('is-opening');
    const layer=art.querySelector('.scene-layer:last-child'),top=dialog.scrollTop;closePerson();
    if(quiet||still()||!layer||top>innerHeight*.5)return;
    const veil=document.createElement('div');veil.className='film-veil scene-art';veil.append(layer.cloneNode(true));document.body.append(veil);
    const r=img?.isConnected?img.getBoundingClientRect():null,c=r&&r.width>=30&&r.bottom>60&&r.top<innerHeight-20?circle(veil,middle(r),{close:true,ms:560}):null;
    (c?veil.animate(c.steps,c.options):veil.animate([{opacity:1},{opacity:0}],{duration:300,fill:'both'})).finished.catch(()=>{}).then(()=>veil.remove());
  }

  // --- the cast: a person stands on the stage once their picture is there
  function resetCast(){looking++;stars.clear();ready.clear();names=[];box.textContent='';castStage.clear();dialog.classList.remove('has-cast');}
  function cast(detail,list,known){
    if(owner!==detail){owner=detail;closePerson();resetCast();}
    names=list;photos=known;
    for(const n of names.slice(0,24)){
      const url=safe(photos[n]?.url);if(!url||ready.has(n))continue;ready.set(n,null);
      const p=image(url,'');p.decode().then(()=>{if(owner===detail&&ready.has(n)){ready.set(n,p);seat();}},()=>{});
    }
    seat();
  }
  function seat(){
    const room=Math.max(1,Math.min(8,Math.floor(box.clientWidth/(tall()*.69*1.05)))),on=names.filter(n=>ready.get(n)).slice(0,room);
    for(const [n,b] of stars)if(!on.includes(n)){stars.delete(n);b.classList.add('is-gone');b.style.opacity=0;setTimeout(()=>b.remove(),still()?0:400);}
    on.forEach((n,i)=>{
      let b=stars.get(n);
      if(!b){b=document.createElement('button');b.type='button';b.className='film-star';b.dataset.cast=n;b.setAttribute('aria-label',n);b.innerHTML='<span class="stage-face"><b dir="auto"></b></span>';b.querySelector('b').textContent=n;b.firstChild.prepend(ready.get(n));stars.set(n,b);if(!still())b.firstChild.animate([{opacity:0,transform:'translateY(60px)'},{opacity:1,transform:'none'}],{duration:700,delay:i*50,easing:'cubic-bezier(.2,.85,.2,1)',fill:'backwards'});}
      if(box.children[i]!==b)box.insertBefore(b,box.children[i]||null);
    });
    dialog.classList.toggle('has-cast',on.length>0);castStage.lay();
    // Everyone else is written once, under the buttons.
    const line=content.querySelector('.film-names');if(line){let left=0;for(const b of line.querySelectorAll('[data-name]')){b.hidden=on.includes(b.dataset.name);left+=!b.hidden;}line.hidden=!left;line.firstElementChild.textContent=on.length?text('وأيضا','Also'):text('بطولة','Cast');}
  }

  // --- one person
  const kinds=q('.person-kinds'),below=()=>{if(person.classList.contains('has-many'))shelf.style.top=(kinds.parentElement.offsetTop+kinds.parentElement.offsetHeight+18)+'px';};
  /** More than a handful stand in a wall that scrolls, all of them. */
  function wall(kind=''){
    const list=works.filter(w=>!kind||w.type===kind);person.classList.add('has-many');shelf.textContent='';shelf.scrollTop=0;
    kinds.hidden=new Set(works.map(w=>w.type)).size<2;kinds.innerHTML=[['',text('الكل','All')],['movie',text('أفلام','Films')],['series',text('مسلسلات','Series')]].map(([v,n])=>`<button type="button" data-kind="${v}" aria-pressed="${v===kind}">${e(n)} <bdi>${e(number(works.filter(w=>!v||w.type===v).length))}</bdi></button>`).join('');
    for(const w of list){
      const b=document.createElement('button');b.type='button';b.className='person-work';b.dataset.film=works.indexOf(w);b.setAttribute('aria-label',w.name);b.innerHTML='<span class="stage-face">'+icon(w.type==='series'?'tv':'film')+'</span><b dir="auto">'+e(w.name)+'</b><small>'+e(String(w.year||''))+'</small>';
      const put=src=>{if(!src)return;const p=image(src,'');p.loading='lazy';p.onerror=()=>p.remove();b.firstChild.querySelector('img')?.remove();b.firstChild.prepend(p);};
      put(w.art);b.putArt=put;shelf.append(b);if(!w.art)unseen.observe(b);
    }
    below();
  }
  // Pictures that the library does not have are asked for only when their place is seen.
  const unseen=new IntersectionObserver(all=>{for(const x of all)if(x.isIntersecting){unseen.unobserve(x.target);const w=works[Number(x.target.dataset.film)];if(w)void look(w).then(a=>{w.art=a?.poster||'';if(x.target.isConnected)x.target.putArt(w.art);},()=>{});}},{root:shelf,rootMargin:'200px'});
  const better=url=>url.replace('/500px-','/960px-').replace('?width=500','?width=960');
  function closePerson(){looking++;active='';works=[];clearTimeout(timer);person.hidden=true;person.classList.remove('has-many');shelf.style.top='';shelf.scrollTop=0;kinds.hidden=true;face.textContent='';shelf.textContent='';filmStage.clear();dialog.classList.remove('has-person');content.inert=false;box.inert=false;}
  function release(){const n=active;closePerson();views.set(shown);back.hidden=!trail.length;castStage.clear();castStage.lay();stars.get(n)?.focus({preventScroll:true});}
  const say=(words,name)=>{const p=person.querySelector('p');p.textContent=words;if(name){const b=document.createElement('button');b.type='button';b.dataset.action='cast-search';b.dataset.name=name;b.textContent=text('عرض الكل','Show all');p.append(' ',b);}};
  async function pick(name){
    const small=ready.get(name),card=stars.get(name)?.getBoundingClientRect();if(!small||!card)return;
    closePerson();active=name;const turn=looking;dialog.scrollTo({top:0,behavior:'instant'});dialog.classList.add('has-person');content.inert=true;box.inert=true;person.hidden=false;back.hidden=false;
    person.querySelector('h2').textContent=name;say(text('جار البحث عن أعماله لديك…','Looking for their titles…'));
    // A small photo stays a small, sharp picture; a large one fills the side of the screen.
    const large=small.naturalHeight>=520,img=image(small.src,'');face.append(img);face.classList.toggle('is-small',!large);face.style.height=large?'':Math.round(Math.min(small.naturalHeight*1.25,innerHeight*.66,innerWidth*.45))+'px';
    if(large&&better(small.src)!==small.src){const hi=image(better(small.src),'');hi.decode().then(()=>{if(active===name&&turn===looking)img.src=hi.src;},()=>{});}
    if(!still()){
      const r=face.getBoundingClientRect(),n=image(small.src,'film-flight');Object.assign(n.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});document.body.append(n);
      n.animate([{transform:`translate(${card.left-r.left}px,${card.top-r.top}px) scale(${card.width/r.width},${card.height/r.height})`,opacity:1},{transform:'none',opacity:1,offset:.75},{transform:'none',opacity:0}],{duration:820,easing:'cubic-bezier(.2,.8,.2,1)'}).finished.catch(()=>{}).then(()=>n.remove());
      face.animate([{opacity:0},{opacity:0,offset:.6},{opacity:1}],{duration:820});person.querySelector('.person-words').animate([{opacity:0,transform:'translateY(24px)'},{opacity:1,transform:'none'}],{duration:600,delay:180,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'});
    }
    back.focus({preventScroll:true});
    let found;try{found=await find(name);}catch{if(turn===looking)say(text('تعذر البحث في مكتبتك','Your library could not be searched'));return;}
    if(turn!==looking)return;
    works=found.rows;if(!works.length)return say(text('لا توجد أعمال أخرى له في مكتبتك','No other titles with them in your library'));
    say(number(found.total)+' '+text('من أعماله في مكتبتك','of their titles in your library'),found.total>works.length?name:'');
    if(works.length>6){wall();if(!still())shelf.animate([{opacity:0,transform:'translateY(40px)'},{opacity:1,transform:'none'}],{duration:600,easing:'cubic-bezier(.2,.85,.2,1)'});return;}
    works.forEach((w,i)=>{
      const b=document.createElement('button');b.type='button';b.className='film-work';b.dataset.film=i;b.title=w.name;b.setAttribute('aria-label',w.name);b.innerHTML='<span class="stage-face"><b dir="auto">'+e(w.name)+'</b></span>';const put=src=>{if(!src)return;const p=image(src,'');p.decode().then(()=>{b.querySelector('img')?.remove();b.firstChild.prepend(p);b.classList.add('has-art');},()=>{});};
      put(w.art);shelf.append(b);w.look={};
      void look(w).then(a=>{if(turn!==looking)return;w.look=a||{};put(a?.poster);},()=>{});
      if(!still())b.firstChild.animate([{opacity:0,transform:'translateY(60px)'},{opacity:1,transform:'none'}],{duration:700,delay:i*55,easing:'cubic-bezier(.2,.85,.2,1)',fill:'backwards'});
    });
    filmStage.lay();
  }
  /** One step back: from a person to the film, then to the film before it. */
  function stepBack(){
    if(active){release();return true;}
    const last=trail.pop();if(!last)return false;void reopen(last);return true;
  }
  el.addEventListener('click',ev=>{
    const kind=ev.target.closest('[data-kind]');if(kind){wall(kind.dataset.kind);kinds.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});return;}
    const star=ev.target.closest('[data-cast]'),film=ev.target.closest('[data-film]');
    if(star)void pick(star.dataset.cast);
    else if(film){const w=works[Number(film.dataset.film)];trail.push(current());void openWork(w);}
    else if(ev.target.closest('.film-back'))stepBack();
  });
  back.innerHTML=icon('arrow')+'<span></span>';const naming=()=>{back.lastChild.textContent=text('رجوع','Back');};
  addEventListener('resize',()=>{if(!owner||dialog.dataset.open!=='1')return;seat();if(active)person.classList.contains('has-many')?below():filmStage.lay();});
  // The picture is as tall as the words, however long they are.
  const size=new ResizeObserver(([x])=>{if(x.target.isConnected&&x.target.offsetHeight)el.style.height=x.target.offsetHeight+'px';});
  const fit=hero=>{naming();size.disconnect();if(hero)size.observe(hero);};
  return {mark,fit,enter,picture,leave,cast,stepBack};
}
