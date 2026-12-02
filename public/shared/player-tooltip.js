export function playerTooltip(shell,toolbar){
 const tip=document.createElement('span');tip.id='playerHint';tip.setAttribute('role','tooltip');tip.hidden=true;shell.append(tip);const events=new AbortController(),opts={signal:events.signal};let active;
 const control=t=>{const el=t?.closest?.('.art-control');return el&&toolbar.contains(el)?el:null;};
 function hide(){active?.removeAttribute('aria-describedby');active=null;tip.hidden=true;}
 function place(){if(!active)return;const r=active.getBoundingClientRect(),b=tip.getBoundingClientRect();tip.style.left=Math.max(6,Math.min(innerWidth-b.width-6,r.left+(r.width-b.width)/2))+'px';tip.style.top=Math.max(6,r.top-b.height-8)+'px';}
 function show(el){hide();if(!el)return;const btn=el.querySelector('button')||el,name=btn.ariaLabel||el.ariaLabel||el.dataset.hint;if(!name)return;active=btn;tip.textContent=name;tip.hidden=false;btn.setAttribute('aria-describedby',tip.id);place();}
 for(const [on,off] of [['pointerover','pointerout'],['focusin','focusout']]){toolbar.addEventListener(on,e=>show(control(e.target)),opts);toolbar.addEventListener(off,e=>{if(control(e.relatedTarget)!==control(e.target))hide();},opts);}
 window.addEventListener('resize',place,opts);document.addEventListener('keydown',e=>{if(e.key==='Escape')hide();},opts);return ()=>{events.abort();hide();tip.remove();};
}
