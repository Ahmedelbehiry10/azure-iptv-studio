// Where the people of the room watch from: the country and nothing nearer. The outlines come only when the map is opened.
const NS='http://www.w3.org/2000/svg',node=(tag,cls)=>{const x=document.createElement(tag);if(cls)x.className=cls;return x;};
/** The people under their countries, the largest first; those whose country is not known stand apart. */
export function byCountry(people,spots){
 const lands=new Map(),unknown=[];for(const p of people){const c=p.country;if(!c||!spots[c]){unknown.push(p);continue;}if(!lands.has(c))lands.set(c,{code:c,at:spots[c],people:[]});lands.get(c).people.push(p);}
 return {lands:[...lands.values()].sort((a,b)=>b.people.length-a.people.length||(a.code<b.code?-1:1)),unknown};
}
/** The part of the map that shows all of the places, in the shape of the window, and never closer than a few countries. */
export function frame(places,shape,height,width=1000){
 const least=170;let [l,t,r,b]=places.length?[Math.min(...places.map(p=>p[0])),Math.min(...places.map(p=>p[1])),Math.max(...places.map(p=>p[0])),Math.max(...places.map(p=>p[1]))]:[0,0,width,height];
 let w=places.length?Math.max(least,(r-l)*1.5,(b-t)*1.7*shape):width;w=Math.min(w,Math.max(width,height*shape));const h=w/shape,x=(l+r)/2-w/2,y=(t+b)/2-h/2,hold=(v,size,all)=>size>=all?(all-size)/2:Math.max(0,Math.min(all-size,v));
 return [hold(x,w,width),hold(y,h,height),w,h];
}
/** Signs that would cover each other step aside; a thread leads each one back to its place. */
export function apart(rows,gap=6){
 const out=rows.map(r=>({...r,y:r.y-34}));for(let turn=0;turn<60;turn++){let moved=false;for(let i=0;i<out.length;i++)for(let j=i+1;j<out.length;j++){const a=out[i],b=out[j],dx=b.x-a.x,dy=b.y-a.y,ox=(a.w+b.w)/2+gap-Math.abs(dx),oy=(a.h+b.h)/2+gap-Math.abs(dy);if(ox<=0||oy<=0)continue;moved=true;if(ox<oy){const s=(dx<0?-1:1)*ox/2;a.x-=s;b.x+=s;}else{const s=(dy<0?-1:1)*oy/2;a.y-=s;b.y+=s;}}if(!moved)break;}
 return out;
}
export async function roomMap(root,{say,land,initial,online}){
 const {OUTLINES,SPOTS,HEIGHT}=await import('./world.js'),view=node('div','pm-view'),signs=node('div','pm-signs'),list=node('div','pm-list'),said=node('p','pm-said'),svg=document.createElementNS(NS,'svg'),ways=document.createElementNS(NS,'g'),threads=document.createElementNS(NS,'svg');
 view.tabIndex=0;view.setAttribute('role','group');view.setAttribute('aria-label',say('خريطة العالم. اسحبها أو قرّبها بعجلة الماوس.','World map. Drag it, or zoom with the wheel.'));svg.setAttribute('class','pm-world');svg.setAttribute('aria-hidden','true');svg.setAttribute('preserveAspectRatio','none');threads.setAttribute('class','pm-threads');threads.setAttribute('aria-hidden','true');ways.setAttribute('class','pm-ways');
 const paths=new Map();for(const [code,d] of Object.entries(OUTLINES)){const p=document.createElementNS(NS,'path');p.setAttribute('d',d);svg.append(p);paths.set(code,p);}svg.append(ways);
 const whole=node('button','pm-whole');whole.type='button';whole.textContent=say('كلنا','All of us');view.append(svg,threads,signs,whole);root.append(view,list,said);
 let box=[0,0,1000,HEIGHT],goal=null,run=0,now={lands:[],unknown:[]},own=false,key='',dead=false;const pins=new Map(),still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches||document.documentElement.dataset.motion==='off',shape=()=>view.clientWidth/Math.max(1,view.clientHeight);
 function place(){
  const W=view.clientWidth,H=view.clientHeight;if(!W)return;svg.setAttribute('viewBox',box.map(n=>n.toFixed(2)).join(' '));threads.setAttribute('viewBox',`0 0 ${W} ${H}`);
  const rows=now.lands.map(l=>{const el=pins.get(l.code);return {code:l.code,x:(l.at[0]-box[0])/box[2]*W,y:(l.at[1]-box[1])/box[3]*H,w:el.offsetWidth,h:el.offsetHeight};}),spots=new Map(rows.map(r=>[r.code,[r.x,r.y]]));threads.replaceChildren();
  for(const r of apart(rows)){const [x,y]=spots.get(r.code),el=pins.get(r.code),out=x<-20||y<-20||x>W+20||y>H+20;el.hidden=out;if(out)continue;const cx=Math.max(r.w/2+4,Math.min(W-r.w/2-4,r.x)),cy=Math.max(r.h/2+4,Math.min(H-r.h/2-4,r.y));el.style.transform=`translate(${(cx-r.w/2).toFixed(1)}px,${(cy-r.h/2).toFixed(1)}px)`;
   const line=document.createElementNS(NS,'path'),dot=document.createElementNS(NS,'circle');line.setAttribute('d',`M${x.toFixed(1)} ${y.toFixed(1)}L${cx.toFixed(1)} ${cy.toFixed(1)}`);dot.setAttribute('cx',x);dot.setAttribute('cy',y);dot.setAttribute('r',4);threads.append(line,dot);}
 }
 function go(to){
  goal=to;cancelAnimationFrame(run);if(still()||!view.clientWidth){box=to;return place();}const from=box,t0=performance.now(),step=t=>{const k=Math.min(1,(t-t0)/900),s=1-(1-k)**3;box=from.map((v,i)=>v+(to[i]-v)*s);place();if(k<1&&!dead)run=requestAnimationFrame(step);};run=requestAnimationFrame(step);
 }
 const all=()=>go(frame(now.lands.map(l=>l.at),shape(),HEIGHT));
 const free=(x,y,w)=>{const h=w/shape(),hold=(v,size,max)=>size>=max?(max-size)/2:Math.max(0,Math.min(max-size,v));own=true;whole.hidden=false;cancelAnimationFrame(run);box=[hold(x,w,1000),hold(y,h,HEIGHT),w,h];place();};
 whole.hidden=true;whole.onclick=()=>{own=false;whole.hidden=true;all();};
 const zoom=(k,px=.5,py=.5)=>{const w=Math.max(90,Math.min(Math.max(1000,HEIGHT*shape()),box[2]*k));free(box[0]+(box[2]-w)*px,box[1]+(box[3]-w/shape())*py,w);};
 view.addEventListener('wheel',ev=>{ev.preventDefault();const r=view.getBoundingClientRect();zoom(ev.deltaY>0?1.18:.85,(ev.clientX-r.left)/r.width,(ev.clientY-r.top)/r.height);},{passive:false});
 view.addEventListener('keydown',ev=>{const s=box[2]*.12,m={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,-s],ArrowDown:[0,s]}[ev.key];if(ev.target===view&&m)free(box[0]+m[0],box[1]+m[1],box[2]);else if(ev.key==='+'||ev.key==='=')zoom(.8);else if(ev.key==='-')zoom(1.25);else return;ev.preventDefault();ev.stopPropagation();});
 // One finger or the mouse moves it, two fingers bring it nearer.
 let held=null;const tips=new Map(),grip=()=>{const all=[...tips.values()],r=view.getBoundingClientRect(),x=all.reduce((n,p)=>n+p[0],0)/all.length-r.left,y=all.reduce((n,p)=>n+p[1],0)/all.length-r.top;return {x,y,apart:all.length>1?Math.max(20,Math.hypot(all[0][0]-all[1][0],all[0][1]-all[1][1])):0,box};};
 view.addEventListener('pointerdown',ev=>{if(ev.button||ev.target.closest('button')||tips.size>1)return;tips.set(ev.pointerId,[ev.clientX,ev.clientY]);held=grip();view.setPointerCapture(ev.pointerId);});
 view.addEventListener('pointermove',ev=>{if(!held||!tips.has(ev.pointerId))return;tips.set(ev.pointerId,[ev.clientX,ev.clientY]);const at=grip(),k=held.apart&&at.apart?held.apart/at.apart:1,w=Math.max(90,Math.min(Math.max(1000,HEIGHT*shape()),held.box[2]*k)),W=view.clientWidth,H=view.clientHeight;free(held.box[0]+held.x/W*held.box[2]-at.x/W*w,held.box[1]+held.y/H*held.box[3]-at.y/H*w/shape(),w);});
 for(const n of ['pointerup','pointercancel'])view.addEventListener(n,ev=>{tips.delete(ev.pointerId);held=tips.size?grip():null;});
 const near=l=>{own=true;whole.hidden=now.lands.length<2;go(frame([l.at],shape(),HEIGHT));};
 function update(people){
  const next=byCountry(people,SPOTS),was=key;key=JSON.stringify([next.lands.map(l=>[l.code,l.people.map(p=>[p.number,p.name,p.avatar])]),next.unknown.map(p=>p.name)]);if(key===was)return;const places=now.lands.map(l=>l.code).join();now=next;
  for(const [code,p] of paths)p.classList.toggle('is-on',now.lands.some(l=>l.code===code));
  for(const [code,el] of pins)if(!now.lands.some(l=>l.code===code)){el.remove();pins.delete(code);}
  list.replaceChildren();for(const l of now.lands){
   let el=pins.get(l.code);if(!el){el=node('button','pm-sign');el.type='button';el.onclick=()=>near(l);signs.append(el);pins.set(l.code,el);}el.replaceChildren();el.setAttribute('aria-label',`${land(l.code)}: ${l.people.map(p=>p.name).join('، ')}`);
   for(const p of l.people.slice(0,3)){const f=node('i');f.dataset.tint=p.avatar;f.textContent=initial(p.name);el.append(f);}if(l.people.length>3){const n=node('small');n.textContent='+'+(l.people.length-3);el.append(n);}const t=node('span');t.textContent=land(l.code);el.append(t);
   const row=node('button'),a=node('b'),b=node('span');row.type='button';a.textContent=land(l.code);b.dir='auto';b.textContent=l.people.map(p=>p.name).join(say('، ',', '));row.append(a,b);row.onclick=()=>near(l);list.append(row);}
  // Light goes from the host's country to every other one, as the film does.
  ways.replaceChildren();const home=now.lands.find(l=>l.people.some(p=>!p.number));if(home)for(const l of now.lands){if(l===home)continue;const [x,y]=home.at,[a,b]=l.at,d=Math.hypot(a-x,b-y),p=document.createElementNS(NS,'path');p.setAttribute('d',`M${x} ${y}Q${(x+a)/2} ${(y+b)/2-d*.28} ${a} ${b}`);p.setAttribute('pathLength',100);const light=p.cloneNode();light.setAttribute('class','pm-light');ways.append(p,light);}
  const names=now.unknown.map(p=>p.name).join(say('، ',', '));said.textContent=!online?say('الغرفة دي على شبكة البيت، يعني كلكم في مكان واحد. الخريطة بتبيّن الدول في الغرفة اللي على النت.','This room is on the home network, so you are all in one place. The map shows countries in a room over the internet.'):now.lands.length?(names?say('دولتهم مش معروفة: ','Country not known: ')+names+'. ':'')+say('بنعرف الدولة بس، مش المكان. واللي فاتح VPN بيظهر في دولة الـ VPN.','Only the country is known, not the place. A VPN shows its own country.'):say('الدول هتظهر أول ما سيرفر الغرفة يتحدّث.','Countries will show once the server of the room is updated.');
  if(places!==now.lands.map(l=>l.code).join()&&!own)all();else place();
 }
 const seen=new ResizeObserver(()=>{if(!view.clientWidth)return;if(own)free(box[0],box[1],box[2]);else{box=frame(now.lands.map(l=>l.at),shape(),HEIGHT);place();}});seen.observe(view);
 return {update,stop(){dead=true;cancelAnimationFrame(run);seen.disconnect();}};
}
