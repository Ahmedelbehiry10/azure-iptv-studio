// The scene of the assistant: posters leave the page, gather around a sphere of light, and go back to their places.
// It only draws. What is shown and what a click does is decided by assistant.js.
import {seat,onScreen} from './jarvis-seats.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/** Where each card stands. One arc for a few, two rows for many, a ring for the page's own posters. */
export function seats(count,{width,height,ring=false,lit=-1,phase=0}){
  const w=clamp(Math.min(width*.115,height*.23),92,190),h=w*1.45,mid=height*.43,out=[];
  if(lit>=0&&!ring){
    // The others make room on both sides, so that none is hidden behind it.
    const others=count-1,left=Math.ceil(others/2),gap=Math.min(w*1.1,(width/2-110-w*1.95)/Math.max(1,left-1));
    for(let i=0;i<count;i++){
      if(i===lit){out.push({x:0,y:mid-h*.12,z:210,turn:0,fade:1});continue;}
      // The next ones wait on one side and the ones before on the other, so going through them turns a wheel.
      const next=(i-lit+count)%count,side=next<=others-left?1:-1,j=side>0?next-1:count-next-1;out.push({x:side*(w*1.4+j*gap),y:mid,z:-40-j*70,turn:-side*clamp(12+j*8,0,40),fade:.5-j*.05});
    }
    return {w,h,list:out};
  }
  const front=ring?count:count>5?Math.ceil(count/2):count;
  for(let i=0;i<count;i++){
    if(ring){const a=i/count*Math.PI*2+phase,r=Math.min(width*.36,w*3.6);out.push({x:Math.sin(a)*r,y:mid+Math.cos(a)*h*.14,z:Math.cos(a)*230-230,turn:-Math.sin(a)*34,fade:.55+.45*(Math.cos(a)+1)/2});continue;}
    const back=i>=front,n=back?count-front:front,k=(back?i-front:i)-(n-1)/2,gap=Math.min(w*1.24,(width-w-220)/Math.max(1,n-1));
    out.push({x:k*gap,y:back?mid-h*.6:mid+(count>5?h*.42:0),z:(back?-190:0)-Math.abs(k)*34,turn:clamp(-k*11,-34,34),fade:1});
  }
  return {w,h,list:out};
}
/** The temple: the first place is large, in the heart of the gate; the others stand in two wings beside it, none over another. */
export function wings(count,{width,height}){
  const h=clamp(height*.40,190,430),w=h*.69,mid=height*.42,small=count>5?.55:.62,sw=w*small,sh=h*small,out=[];
  if(count)out.push({x:0,y:mid,z:0,turn:0,fade:1,sx:1,sy:1});
  const room=width/2-Math.min(110,width*.07)-w/2-26;
  for(let i=1;i<count;i++){
    const side=i%2?-1:1,k=(i-1)>>1,all=side<0?Math.ceil((count-1)/2):Math.floor((count-1)/2),rows=all>2?2:1,cols=Math.ceil(all/rows),col=Math.floor(k/rows),row=k%rows,step=Math.min(sw*1.24,room/cols),fit=Math.min(1,step/(sw*1.13)),spare=Math.max(0,room-cols*step);
    out.push({x:side*(w/2+26+Math.min(spare*.4,70)+step*(col+.5)),y:mid+(rows>1?(row?1:-1)*sh*.55*fit:0)+(rows>1?0:col*8),z:0,turn:-side*(10+col*5),fade:.96-col*.07,sx:small*fit,sy:small*fit});
  }
  return {w,h,list:out};
}
/** New words are added at the end; the last one may still grow while it is being heard. */
export function wordSteps(before,after){
  const a=before.split(/\s+/).filter(Boolean),b=after.split(/\s+/).filter(Boolean);let same=0;while(same<a.length&&same<b.length&&a[same]===b[same])same++;
  return {keep:same,change:same<a.length&&same<b.length?b[same]:null,add:b.slice(same<a.length&&same<b.length?same+1:same),total:b.length};
}

export function orbit({icon,labels,still}){
  const el=document.createElement('section');el.className='orbit';el.hidden=true;
  el.innerHTML='<div class="orbit-glow" aria-hidden="true"></div><canvas aria-hidden="true"></canvas><div class="orbit-stage"></div><p class="orbit-tag"></p><div class="orbit-foot"><p class="orbit-words" dir="auto" aria-live="polite"></p><div class="orbit-actions"></div><p class="orbit-state" role="status"></p></div>';
  const $=s=>el.querySelector(s),stage=$('.orbit-stage'),canvas=$('canvas'),g=canvas.getContext('2d'),glow=$('.orbit-glow'),words=$('.orbit-words');
  let label='',cards=[],ring=false,lit=-1,peek=-1,phase=0,over=false,beat=0,rest=0,open=false,frame=0,spoken='',mood='asleep',level=0,amp=.1,waves=[],last=0,slow=0,quality=2,live=0,point=[0,0],lean=[0,0],closing=0,shutGate=0,order=[],births=[];
  const size=()=>({width:el.clientWidth||innerWidth,height:el.clientHeight||innerHeight});

  // The Stargate theme: the cards live behind the water, come out of it and go back into it.
  const temple=()=>!still()&&document.documentElement.dataset.world==='gate'&&Boolean(document.querySelector('#gateScene.is-ready')),tellGate=(name,detail)=>document.documentElement.dispatchEvent(new CustomEvent(name,{detail}));
  const deep=()=>({x:0,y:size().height*.5,z:-1500,turn:0,fade:0,sx:.5,sy:.5});
  document.documentElement.addEventListener('azure:gate-open',()=>{if(shutGate){clearTimeout(shutGate);shutGate=setTimeout(rise,260);}});
  // The Iron Man theme: JARVIS holds the films in his scene. The cards here lie exactly over them, for the hand, the keyboard and the words.
  const jarvis=()=>document.documentElement.dataset.world==='stark'&&Boolean(document.querySelector('#starkScene.is-ready'));
  function hold(){
    const {width,height}=size(),flip=document.documentElement.dir==='ltr'?1:-1,near=lit>=0?-1:peek;el.classList.add('is-held');
    cards.forEach((c,i)=>{const s=onScreen(seat({place:'hall',n:cards.length,i,focus:lit,shape:width/height,flip}),.667,width,height);c.going?.cancel();c.el.style.setProperty('--card-w',s.w.toFixed(1)+'px');c.el.style.setProperty('--card-h',s.h.toFixed(1)+'px');c.el.classList.toggle('is-lit',i===lit);c.el.classList.toggle('is-near',i===near);c.el.classList.toggle('is-tiny',lit>=0&&i!==lit);put(c,{x:s.x-width/2,y:s.y,z:0,turn:0,fade:1});});
    tellGate('azure:mind-hand',{cards:cards.map(({key,art})=>({key,art})),lit,near});
  }
  // The cinema and the gallery: the light of the projector and the hanging water are the assistant, and the cards come out of them.
  const room=()=>['cinema','gallery'].includes(document.documentElement.dataset.world)&&Boolean(document.querySelector('#roomScene.is-ready'));
  document.documentElement.addEventListener('azure:mind-plain',e=>cards.find(c=>c.key===e.detail)?.el.classList.add('is-plain'));
  /** One card goes to its place by way of others, from wherever it is now. */
  function travel(c,seat,ways,ms,wait=0){
    const now=getComputedStyle(c.el),start={transform:now.transform,opacity:Number(now.opacity)};c.going?.cancel();put(c,seat);
    const step=p=>({transform:shape(p),opacity:p.fade?1:0,...(p.at?{offset:p.at}:{}),...(p.ease?{easing:p.ease}:{})});
    c.going=c.el.animate([{...start,easing:'cubic-bezier(.16,.8,.3,1)'},...ways.map(step),step(seat)],{duration:ms,delay:wait,fill:'backwards'});c.going.finished.catch(()=>{});
  }
  /** One after the other they come out of the water towards the person, and then each goes to its own place. The large one is last. */
  function rise(){
    shutGate=0;if(!open||!cards.length)return;births.forEach(clearTimeout);births=[];const s=wings(cards.length,size()),line=order.filter((c,i)=>i&&c.under);if(order[0]?.under)line.push(order[0]);
    const gap=line.length>6?270:430;rest=performance.now()+line.length*gap+3400;
    line.forEach((c,n)=>births.push(setTimeout(()=>{
      if(!open||!c.under)return;c.under=false;c.el.classList.add('is-born');setTimeout(()=>c.el.classList.remove('is-born'),1500);tellGate('azure:gate-splash');
      const at=order.indexOf(c),seat=s.list[at];if(!seat)return;
      travel(c,seat,at?[{x:seat.x*.10,y:s.list[0].y+size().height*.015,z:90,turn:seat.x>0?-16:16,fade:1,sx:.8,sy:.8,at:.46,ease:'cubic-bezier(.55,.05,.25,1)'}]:[{...seat,z:150,at:.62,ease:'ease-in-out'}],1650);
    },n*gap)));
  }
  /** In the temple the large place changes hands: the card that leaves it goes under and comes up in the place of the other. */
  function gather(){
    const s=wings(cards.length,size()),front=cards[lit>=0?lit:peek>=0?peek:cards.indexOf(order[0])],from=order.indexOf(front);stage.style.setProperty('--card-w',s.w+'px');stage.style.setProperty('--card-h',s.h+'px');
    let old=null;if(from>0){old=order[0];order[0]=front;order[from]=old;}
    order.forEach((c,i)=>{
      const small=i>0;c.el.classList.toggle('is-small',small);c.el.classList.toggle('is-lit',!small&&lit>=0);c.el.classList.toggle('is-near',!small&&lit<0);if(c.under){put(c,deep());return;}
      if(old&&c===front)travel(c,s.list[0],[{x:s.list[from].x*.45,y:s.list[0].y,z:170,turn:0,fade:1,sx:.85,sy:.85,at:.5,ease:'ease-in-out'}],1150);
      else if(old&&c===old){tellGate('azure:gate-splash');travel(c,s.list[from],[{...deep(),at:.42,ease:'cubic-bezier(.16,.8,.3,1)'}],1500);}
      else put(c,s.list[i]);
    });return s;
  }
  function face(c){
    const d=document.createElement('article');d.className='orbit-card'+(String(c.key).startsWith('match:')&&c.art?' is-match':'');
    // The back is what is seen while a card turns.
    const back=document.createElement('span');back.className='orbit-back';back.setAttribute('aria-hidden','true');back.innerHTML='<i></i>';d.append(back);
    const b=document.createElement('button');b.type='button';b.className='orbit-open';if(c.ref)b.dataset.talkCard=c.ref;else b.dataset.talkHome='';b.setAttribute('aria-label',c.name);
    if(c.art){const i=new Image();i.alt='';i.decoding='async';i.referrerPolicy='no-referrer';i.src=c.art;i.onerror=()=>i.replaceWith(blank());b.append(i);}else b.append(blank());
    const t=document.createElement('span');t.className='orbit-name';t.dir='auto';const s=document.createElement('strong');s.textContent=c.name;t.append(s);if(c.about){const m=document.createElement('small');m.textContent=c.about;t.append(m);}const veil=document.createElement('i');veil.className='orbit-veil';b.append(t,veil);d.append(b);
    if(c.ref){const box=document.createElement('div');box.className='orbit-do';box.innerHTML=`<button type="button" class="btn btn-primary" data-talk-play="${Number(c.ref)}">${icon('play')}<span></span></button>${c.live?'':`<button type="button" class="btn btn-ghost" data-talk-open="${Number(c.ref)}">${icon('info')}<span></span></button>`}`;const [p,o]=box.querySelectorAll('span');p.textContent=labels().play;if(o)o.textContent=labels().details;d.append(box);}
    return d;
  }
  function blank(){const s=document.createElement('span');s.className='orbit-blank';s.innerHTML=icon('film');return s;}
  const shape=({x,y,z,turn,sx=1,sy=1})=>`translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px) rotateY(${turn.toFixed(1)}deg) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
  function put(c,{x,y,z,turn,fade,sx=1,sy=1},wait=0){const s=c.el.style;s.transform=shape({x,y,z,turn,sx,sy});s.opacity=fade?1:0;s.setProperty('--veil',(1-fade).toFixed(2));s.transitionDelay=wait?wait+'ms':'';s.zIndex=Math.round(z+1000);}
  const from=(rect,{w,h},width)=>({x:rect.left+rect.width/2-width/2,y:rect.top+rect.height/2,z:0,turn:0,fade:1,sx:rect.width/w,sy:rect.height/h});
  function arrange(wait=0){
    if(jarvis())return hold();el.classList.remove('is-held');
    if(temple()&&order.length===cards.length)return gather();
    const area=size(),s=seats(cards.length,{...area,ring,lit:lit>=0?lit:peek,phase});stage.style.setProperty('--card-w',s.w+'px');stage.style.setProperty('--card-h',s.h+'px');
    cards.forEach((c,i)=>{c.el.classList.toggle('is-lit',i===lit);c.el.classList.toggle('is-near',i===peek&&lit<0);put(c,s.list[i],wait*i);});return s;
  }
  /** While nothing is being pointed at, the ring turns and the found cards are gone through one by one. A hand near them stops it. */
  function turn(){
    clearTimeout(beat);if(!open||still())return;
    const busy=mood==='thinking'||mood==='opening',water=temple(),held=jarvis(),pace=held?busy?900:2600:water?busy?2400:4200:ring?1200:busy?1500:2700;
    beat=setTimeout(()=>{
      if(open&&!over&&!document.hidden&&performance.now()>rest&&lit<0&&mood!=='speaking'&&cards.length>2){
        stage.classList.toggle('is-turning',ring&&!water&&!held);
        if(water)peek=(cards.indexOf(order[0])+1)%cards.length;else if(ring&&!held)phase-=busy?.3:.09;else peek=(peek+1)%cards.length;
        arrange();
      }
      turn();
    },pace);
  }

  function drop(list){if(jarvis()){for(const c of list)c.el.remove();return;}const back=temple();if(back&&list.length)tellGate('azure:gate-splash');list.forEach((c,i)=>{c.going?.cancel();put(c,back?deep():{x:(i%2?1:-1)*(size().width*.4+i*20),y:size().height*(.2+.07*(i%5)),z:-900,turn:i%2?-55:55,fade:0});c.el.classList.add('is-gone');setTimeout(()=>c.el.remove(),still()?0:900);});}
  /** Puts new cards in place of those that are there. A card that stays keeps its element, so it travels. */
  function set(next,{tag='',around=false}={}){
    label=tag;
    const old=new Map(cards.map(c=>[c.key,c])),water=temple(),base=water?wings(next.length,size()):seats(next.length,{...size(),ring:around});
    const made=next.map(c=>{
      const was=old.get(c.key);if(was&&!c.rect){old.delete(c.key);const e=face(c);e.style.cssText=was.el.style.cssText;was.el.replaceWith(e);return {...c,el:e};}
      const e=face(c),n={...c,el:e,under:water};put(n,water?deep():c.rect?from(c.rect,base,size().width):room()?{x:0,y:size().height*.42,z:-900,turn:0,fade:0,sx:.12,sy:.12}:{x:0,y:size().height*.86,z:-420,turn:-200,fade:0,sx:.3,sy:.3});stage.append(e);return n;
    });
    drop([...old.values()]);cards=made;order=water?[...made]:[];births.forEach(clearTimeout);births=[];ring=around;lit=peek=-1;phase=0;rest=performance.now()+(around?900:2600);stage.classList.remove('is-turning');$('.orbit-tag').textContent=tag;colour('');
    stage.style.setProperty('--card-w',base.w+'px');stage.style.setProperty('--card-h',base.h+'px');void stage.offsetWidth;if(water&&!shutGate)shutGate=setTimeout(rise,60);arrange(still()?0:Math.min(70,520/Math.max(1,made.length)));turn();
  }
  function colour(art){
    const old=glow.lastElementChild;if((old?.dataset.art||'')===art)return;
    if(old){old.classList.remove('is-on');setTimeout(()=>old.remove(),1000);}
    if(art){const i=new Image();i.alt='';i.referrerPolicy='no-referrer';i.dataset.art=art;i.src=art;glow.append(i);void i.offsetWidth;i.classList.add('is-on');}
  }
  function light(ref){const i=cards.findIndex(c=>c.ref&&c.ref===ref);if(i===lit)return;lit=i;peek=-1;stage.classList.remove('is-turning');arrange();colour(i<0?'':cards[i].art||'');$('.orbit-tag').textContent=i<0||cards.length<2?label:[label,(i+1)+' / '+cards.length].filter(Boolean).join(' · ');}
  /** `rest` is the part of the sentence that is not said yet. It holds its place unseen, so that no line moves when it is. */
  function say(value,mine=false,rest=''){
    words.querySelector('.yet')?.remove();rest=String(rest).trim();
    value=String(value||'').trim();if(words.dataset.mine!==String(mine)){spoken='';words.textContent='';words.dataset.mine=String(mine);}
    const s=wordSteps(spoken,value);while(words.childElementCount>s.keep+(s.change!==null?1:0))words.lastElementChild.remove();if(s.change!==null)words.lastElementChild.textContent=s.change+' ';
    s.add.forEach((w,i)=>{const b=document.createElement('span');b.textContent=w+' ';b.style.animationDelay=Math.min(i*45,700)+'ms';words.append(b);});
    [...words.children].forEach((c,i,all)=>{c.hidden=i<all.length-30;});spoken=value;words.classList.toggle('is-long',s.total+(rest?rest.split(/\s+/).length:0)>16);if(rest){const y=document.createElement('span');y.className='yet';y.textContent=rest;words.append(y);}
  }
  const actions=html=>{$('.orbit-actions').innerHTML=html||'';};

  function draw(t){
    frame=0;if(!open)return;const gap=t-last;last=t;
    // A computer that cannot keep up gets fewer points, then no waves.
    if(gap>0&&gap<400&&!document.hidden){slow=slow*.96+gap*.04;if(slow>27&&quality>0&&t-born>2500){quality--;slow=16;born=t;el.dataset.quality=quality;}}
    const {width:W,height:H}=size(),d=Math.min(devicePixelRatio||1,quality>1?1.5:1);if(canvas.width!==Math.round(W*d)||canvas.height!==Math.round(H*d)){canvas.width=Math.round(W*d);canvas.height=Math.round(H*d);}
    g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,H);
    const day=document.documentElement.dataset.theme==='light',world=document.documentElement.dataset.world,grid=world==='grid',gold=grid?'120,228,255':day?'150,104,34':'224,184,112',near=grid?'236,253,255':day?'96,62,12':'255,241,208';
    const want=mood==='listening'?.12+Math.min(1,level*1.25)*.88:mood==='speaking'?.42+.2*Math.sin(t/140)+.12*Math.sin(t/57):mood==='thinking'||mood==='opening'?.24:.08;
    amp+=(want-amp)*.14;live+=(1-live)*.05;
    // In the Iron Man and temple themes JARVIS or the gate of the page's scene is the assistant; it only needs to know how strong the voice is.
    if(world==='stark'&&document.getElementById('starkScene')||world==='gate'&&document.getElementById('gateScene')||room()){document.documentElement.dispatchEvent(new CustomEvent('azure:voice-level',{detail:amp}));if(!still())frame=requestAnimationFrame(draw);return;}
    const x=W/2,y=H-Number(el.dataset.base||118),R=34+amp*14;
    const halo=g.createRadialGradient(x,y,R*.4,x,y,R*5.5);halo.addColorStop(0,`rgba(${gold},${.3*live})`);halo.addColorStop(1,`rgba(${gold},0)`);g.fillStyle=halo;g.fillRect(x-R*6,y-R*6,R*12,R*12);
    if(quality>0){
      if(['listening','speaking'].includes(mood)&&Math.random()<amp*.1)waves.push(0);waves=waves.map(w=>w+gap*.2).filter(w=>w<620);
      g.lineWidth=1.3;for(const w of waves){g.strokeStyle=`rgba(${gold},${.4*(1-w/620)})`;g.beginPath();g.ellipse(x,y,R+w,(R+w)*.6,0,0,6.2832);g.stroke();}
      const n=quality>1?54:24;g.fillStyle=`rgba(${gold},.5)`;for(let i=0;i<n;i++){const a=i*2.4,r=(i*67+t/26)%520;g.globalAlpha=(1-r/520)*(.25+amp);g.fillRect(x+Math.cos(a)*r*1.5,y-Math.abs(Math.sin(a))*r,2,2);}g.globalAlpha=1;
    }
    if(grid){
      // The assistant of the space theme is a disc of light: a bright ring, marks that run round it, and one warm arc.
      const r=R+16+amp*10,ring=(radius,from,to,width,ink)=>{g.lineWidth=width;g.strokeStyle=ink;g.beginPath();g.arc(x,y,radius,from,to);g.stroke();},a=t/2600;
      ring(r,0,6.2832,9,`rgba(${gold},${.13*live})`);ring(r,0,6.2832,2.2,`rgba(${near},${.95*live})`);
      g.setLineDash([2,7]);ring(r+9,a,a+6.2832,5,`rgba(${gold},${(.4+amp*.5)*live})`);g.setLineDash([]);
      ring(r+15,-a*1.6,1.3-a*1.6,2,`rgba(${gold},${.8*live})`);ring(r+15,3.1-a*1.6,4.2-a*1.6,2,`rgba(${gold},${.8*live})`);ring(r-9,a*2.2,.7+a*2.2+amp,3.5,`rgba(255,139,61,${live})`);
    }
    const n=quality>1?mood==='speaking'?230:320:150,spin=t/(mood==='thinking'?700:2600);
    for(let i=0;i<n;i++){const p=Math.acos(1-2*(i+.5)/n),q=i*2.39996+spin,s=R*(1+amp*.4*Math.sin(p*5+t/210)*Math.cos(q*3-t/300)),z=Math.sin(p)*Math.sin(q);g.fillStyle=`rgba(${z>0?near:gold},${.3+.34*(z+1)})`;g.fillRect(x+s*1.2*Math.sin(p)*Math.cos(q),y+s*1.2*Math.cos(p),1.7+z*.6,1.7+z*.6);}
    lean[0]+=(point[0]-lean[0])*.06;lean[1]+=(point[1]-lean[1])*.06;stage.style.transform=`rotateY(${(lean[0]*5).toFixed(2)}deg) rotateX(${(-lean[1]*3).toFixed(2)}deg)`;
    if(!still())frame=requestAnimationFrame(draw);
  }
  let born=0;const tick=()=>{if(open&&!frame)frame=requestAnimationFrame(draw);};
  el.addEventListener('pointermove',ev=>{if(still())return;const {width,height}=size();point=[ev.clientX/width*2-1,ev.clientY/height*2-1];});
  stage.addEventListener('pointerover',ev=>{over=Boolean(ev.target.closest('.orbit-card'));});stage.addEventListener('pointerleave',()=>{over=false;});stage.addEventListener('focusin',()=>{over=true;});stage.addEventListener('focusout',()=>{over=false;});
  el.addEventListener('wheel',ev=>{if(!ev.target.closest('.orbit-actions'))ev.preventDefault();},{passive:false});
  addEventListener('resize',()=>{if(open){arrange();tick();}});
  return {el,set,light,say,actions,get isOpen(){return open;},get lit(){return cards[lit]?.ref||0;},cards:()=>cards,
    open(home){clearTimeout(closing);const fresh=!open;open=true;el.hidden=false;el.classList.remove('is-leaving');born=last=performance.now();slow=16;quality=2;live=0;point=[0,0];lean=[0,0];if(fresh){stage.textContent='';cards=[];spoken='';words.textContent='';shutGate=temple()?setTimeout(rise,3400):0;if(home?.length)set(home,{around:true});}document.documentElement.dataset.orbit='on';tick();},
    /** `back` finds the place of a card on the page as it is now. */
    close(back=null){
      if(!open)return;open=false;delete document.documentElement.dataset.orbit;clearTimeout(shutGate);shutGate=0;births.forEach(clearTimeout);births=[];order=[];cards.forEach(c=>{c.going?.cancel();c.el.classList.remove('is-small');});cancelAnimationFrame(frame);frame=0;clearTimeout(beat);over=false;peek=-1;stage.classList.remove('is-turning');actions('');colour('');stage.style.transform='none';
      const s=seats(cards.length,{...size(),ring});cards.forEach(c=>{const r=back?.(c);if(r)put(c,from(r,s,size().width));else put(c,{x:0,y:size().height*.9,z:-500,turn:0,fade:0,sx:.4,sy:.4});});if(jarvis())tellGate('azure:mind-hand',{cards:[],lit:-1,near:-1});
      el.classList.add('is-leaving');closing=setTimeout(()=>{if(open)return;el.hidden=true;stage.textContent='';words.textContent='';spoken='';cards=[];lit=-1;waves=[];},back&&!still()?760:0);
    },
    /** The chosen poster comes up to the eye before the film starts. */
    async launch(ref){if(await this.dive(ref))return;const c=cards.find(x=>x.ref===ref);if(!open||!c||still())return;light(ref);c.el.classList.add('is-launched');put(c,{x:0,y:size().height*.45,z:720,turn:0,fade:0});await new Promise(done=>setTimeout(done,460));},
    /** In the temple the chosen film goes through the gate, and the eye goes after it. `which` is a number or a card. */
    async dive(which){
      const c=typeof which==='number'?cards.find(x=>x.ref===which):which;
      if(open&&c&&!still()&&jarvis()){clearTimeout(beat);over=true;el.classList.add('is-diving');tellGate('azure:mind-dive',{key:c.key});await new Promise(done=>setTimeout(done,620));el.classList.remove('is-diving');over=false;return true;}
     if(!open||!c||!temple())return false;births.forEach(clearTimeout);births=[];clearTimeout(beat);over=true;stage.classList.remove('is-turning');stage.style.transform='none';
      for(const o of cards){const at=getComputedStyle(o.el).transform;o.going?.cancel();if(o===c)o.el.style.transform=at;void o.el.offsetWidth;o.el.classList.add(o===c?'is-diving':'is-gone');if(o!==c){o.el.style.transitionDelay='';o.el.style.opacity=0;}}const s=c.el.style;s.transitionDelay='';s.zIndex=2000;s.transform=`translate3d(0,${(size().height*.5).toFixed(1)}px,-2600px) rotateY(0deg) scale(.6)`;
      el.classList.add('is-diving');tellGate('azure:gate-dive',{art:c.art||''});await new Promise(done=>setTimeout(done,470));el.classList.remove('is-diving');over=false;return true;
    },
    level(v){level=v;},mood(name,said){const was=mood;mood=name;if(was!==name)tellGate('azure:mind-mood',name);
      // While it speaks only its words choose the card that stands in front.
      if(open&&was!==name){if(name==='speaking'&&peek>=0){peek=-1;arrange();}turn();}el.dataset.talk=name;$('.orbit-state').textContent=said;tick();}};
}
