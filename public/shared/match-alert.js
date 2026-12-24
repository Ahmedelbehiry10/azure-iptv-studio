// What is told inside the app while the person is in front of it: the match is about to begin, a goal, the end. It stands above
// everything, also above a film, says its piece and leaves by itself unless the pointer or the focus is on it.
export function matchAlerts({escape:e,icon,label:L,badge,score,onPlay,onShow}){
  let box=null;const STAY=14000;
  function host(){if(!box){box=document.createElement('div');box.className='sp-alerts';box.setAttribute('role','status');if('popover' in box)box.popover='manual';}
    const home=document.fullscreenElement&&document.fullscreenElement.tagName!=='VIDEO'?document.fullscreenElement:document.body;if(box.parentElement!==home)home.append(box);
    try{if(box.matches(':popover-open'))box.hidePopover();box.showPopover?.();}catch{}return box;}
  function leave(el){clearTimeout(el.timer);if(!el.isConnected||el.classList.contains('is-gone'))return;el.classList.add('is-gone');setTimeout(()=>{el.remove();if(!box?.children.length)try{box?.hidePopover?.();}catch{}},320);}
  /** `ready` resolves to {name,play} when the person has the channel, or to nothing. */
  return function show(n,ready){
    const el=document.createElement('section');el.className='sp-alert is-'+n.kind;el.dataset.id=n.id;const goals=n.home&&n.away&&n.kind!=='before'&&n.score.every(x=>x!=null);
    el.innerHTML=`<div class="sp-alert-top">${n.home&&n.away?`${badge(n.home)}${goals?`<b class="sp-score" dir="ltr">${score(n)}</b>`:'<i aria-hidden="true">–</i>'}${badge(n.away)}`:icon('ball')}<div><strong>${e(n.heading)}</strong><p>${e(n.body)}</p></div><button type="button" class="sp-alert-x" aria-label="${e(L('إغلاق'))}">${icon('close')}</button></div><div class="sp-alert-do"><button type="button" class="btn btn-secondary" data-do="show">${e(L('ورّيني الماتش'))}</button></div><span class="sp-alert-time" aria-hidden="true"></span>`;
    el.addEventListener('error',ev=>{if(ev.target.tagName==='IMG')ev.target.remove();},true);el.querySelector('.sp-alert-x').addEventListener('click',()=>leave(el));el.querySelector('[data-do=show]').addEventListener('click',()=>{leave(el);void onShow(n.id);});
    const wait=()=>{clearTimeout(el.timer);el.timer=setTimeout(()=>leave(el),STAY);},hold=()=>{clearTimeout(el.timer);el.classList.add('is-held');},go=()=>{if(el.matches(':hover,:focus-within'))return;el.classList.remove('is-held');wait();};
    el.addEventListener('pointerenter',hold);el.addEventListener('pointerleave',go);el.addEventListener('focusin',hold);el.addEventListener('focusout',()=>setTimeout(go));
    const b=host();for(const old of [...b.children])if(old.dataset.id===n.id||b.children.length>2)leave(old);b.append(el);wait();
    if(n.kind!=='over')Promise.resolve(ready).then(r=>{if(!r||!el.isConnected)return;const p=document.createElement('button');p.type='button';p.className='btn btn-primary';p.innerHTML=`${icon('play')}<bdi>${e(r.name)}</bdi>`;p.addEventListener('click',()=>{leave(el);void onPlay(r);});el.querySelector('.sp-alert-do').prepend(p);}).catch(()=>{});
    return el;
  };
}
