/** The remote for a film that plays on the television. It covers the player here, which stays quiet meanwhile. */
const TYPES={'Google Cast':['cast','Google Cast · أندرويد وجوجل','Google Cast · Android and Google'],DLNA:['tv','DLNA · سامسونج وLG وغيرها','DLNA · Samsung, LG and others'],AirPlay:['volume2','AirPlay','AirPlay'],Browser:['pip','متصفح التلفزيون · برمز','TV browser · with a code']};
export const typeInfo=(type,ar=true)=>{const t=TYPES[type]||['tv',type,type];return {icon:t[0],name:ar?t[1]:t[2]};};
const clock=s=>{const n=Math.max(0,Math.floor(s||0)),h=Math.floor(n/3600),m=Math.floor(n/60)%60,x=String(n%60).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+x:m+':'+x;};
/** Where it is now, between two answers of the television. */
export function placeNow(now,at,time=Date.now()){
  if(!now)return 0;const p=(now.position||0)+(now.phase==='playing'?Math.max(0,Math.min(5,(time-at)/1000)):0);return now.duration?Math.min(now.duration,p):p;
}
export function tvRemote({art=()=>'',host,request,icon,text,escape:e,toast,onChange=()=>{},onEnded,onStopped,onStep,onDevices}){
  let el=null,info=null,now=null,at=0,timer=null,frame=null,serial=0,dragging=false,asking=0,captions=true;
  const can=a=>info?.can?.includes(a),call=(action,value)=>request('/api/tv/control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,value})});
  const button=(act,name,ic,cls='')=>`<button type="button" class="tv-key ${cls}" data-tv-key="${act}" aria-label="${e(name)}" title="${e(name)}">${icon(ic)}</button>`;
  function build(){
    el=document.createElement('section');el.id='tvRemote';el.setAttribute('aria-label',text('ريموت التلفزيون','TV remote'));
    el.innerHTML=`<img class="tv-back" alt="" hidden><div class="tv-show"><span class="hub-set is-on" aria-hidden="true"><span class="hub-screen"><img alt="" referrerpolicy="no-referrer"><i></i></span></span><span class="tv-waves" aria-hidden="true"><i></i><i></i><i></i></span></div><div class="tv-card"><p class="tv-where">${icon(typeInfo(info.type).icon)}<span></span></p><h2 dir="auto"></h2><p class="tv-phase" role="status"></p>
      <div class="tv-line" dir="ltr"><span data-tv-now>0:00</span><input type="range" min="0" max="1000" value="0" step="1" aria-label="${e(text('مكان المشاهدة','Position'))}"><span data-tv-all></span></div>
      <div class="tv-keys" dir="ltr">${button('previous',text('السابق','Previous'),'prev')}${button('back',text('10 ثواني لورا','Back 10 seconds'),'back10')}${button('toggle',text('تشغيل أو إيقاف مؤقت','Play or pause'),'pause','is-main')}${button('forward',text('10 ثواني لقدام','Forward 10 seconds'),'fwd10')}${button('next',text('التالي','Next'),'next')}</div>
      <div class="tv-sound" dir="ltr">${button('mute',text('كتم الصوت','Mute'),'volume')}<input type="range" min="0" max="100" value="50" aria-label="${e(text('صوت التلفزيون','TV volume'))}">${button('captions',text('الترجمة','Subtitles'),'captions')}</div>
      <div class="tv-end"><button type="button" class="btn btn-primary" data-tv-key="here">${e(text('كمّل على الكمبيوتر','Continue on the computer'))}</button><button type="button" class="btn btn-ghost" data-tv-key="devices">${e(text('تلفزيون تاني','Another TV'))}</button></div></div>`;
    const src=art(),pictures=el.querySelectorAll('img');for(const i of pictures){if(!src){i.remove();continue;}i.onerror=()=>i.remove();i.src=src;i.hidden=false;}
    const [line,sound]=el.querySelectorAll('input');
    line.addEventListener('input',()=>{dragging=true;el.querySelector('[data-tv-now]').textContent=clock(line.value/1000*(now?.duration||0));});
    line.addEventListener('change',()=>{dragging=false;void act('seek',line.value/1000*(now?.duration||0));});
    sound.addEventListener('change',()=>void act('volume',Number(sound.value)));
    el.addEventListener('click',ev=>{const k=ev.target.closest('[data-tv-key]')?.dataset.tvKey;if(!k)return;
      if(k==='here')void end();else if(k==='devices')onDevices();else if(k==='next'||k==='previous'){if(!onStep(k==='next'?1:-1))toast(text('مفيش حاجة تانية في الاتجاه ده','There is nothing in that direction'));}
      else if(k==='captions'){captions=!captions;void act('captions',captions);}else if(k==='mute')void act('mute',!now?.muted);else if(k==='toggle')void act(now?.phase==='paused'?'play':'pause');else void act('seek',place()+(k==='back'?-10:10));});
    host.append(el);
  }
  const place=()=>placeNow(now,at);
  function draw(){
    if(!el||!info)return;const q=s=>el.querySelector(s),[line,sound]=el.querySelectorAll('input'),live=!now?.duration,set=(n,v)=>{if(n.textContent!==v)n.textContent=v;};
    const phase=now?.phase||'loading';if(el.dataset.phase!==phase)el.dataset.phase=phase;line.style.setProperty('--at',(now?.duration?place()/now.duration*100:0).toFixed(1)+'%');
    set(q('.tv-where span'),text('شغال على ','Playing on ')+info.device);set(q('h2'),info.title||'');
    set(q('.tv-phase'),!now?text('التلفزيون ده مش بيقول هو فين، والتحكم فيه من الريموت بتاعه.','This television does not tell where it is. Use its own remote.'):now.phase==='paused'?text('متوقف مؤقتًا','Paused'):now.phase==='playing'?(info.converted?text('بيتحوّل لصيغة التلفزيون وهو شغال','Converted for the TV while it plays'):''):text('لحظة…','One moment…'));
    q('.tv-line').hidden=live||!now;if(!dragging&&now?.duration){line.value=String(Math.round(place()/now.duration*1000));set(q('[data-tv-now]'),clock(place()));set(q('[data-tv-all]'),clock(now.duration));}line.disabled=!can('seek');
    for(const [k,a] of [['back','seek'],['forward','seek'],['toggle','pause'],['mute','mute'],['captions','captions']])q(`[data-tv-key=${k}]`).hidden=!can(a)||a==='seek'&&live;
    sound.hidden=!can('volume');if(document.activeElement!==sound&&Number.isFinite(now?.volume))sound.value=String(now.volume);
    const main=q('[data-tv-key=toggle]'),want=now?.phase==='paused'?'play':'pause';if(main.dataset.icon!==want){main.dataset.icon=want;main.innerHTML=icon(want);}
    const mute=q('[data-tv-key=mute]'),m=now?.muted?'muted':'volume';if(mute.dataset.icon!==m){mute.dataset.icon=m;mute.innerHTML=icon(m);}
    q('[data-tv-key=captions]').setAttribute('aria-pressed',String(captions));
  }
  function take(r){info={...info,...r};if(r.now){now=r.now;at=Date.now();}onChange(now);draw();}
  async function look(){
    clearTimeout(timer);const mine=serial,asked=asking;let r;try{r=await request('/api/tv/session');}catch{}
    if(mine!==serial)return;
    if(r&&asked===asking){
      if(!r.device)return over('stopped');take(r);if(['ended','stopped','lost'].includes(r.now?.phase))return over(r.now.phase,r.now.error);
    }
    timer=setTimeout(look,document.hidden?4000:now?.phase==='paused'?2000:1000);
  }
  function over(phase,why){const last=now;close();if(phase==='ended')onEnded(last);else{onStopped(last,phase);if(phase==='lost')toast(why||text('انقطع الاتصال بالتلفزيون','The TV is no longer connected'),true);}}
  /** Orders are shown at once, and corrected by what the television says. */
  async function act(action,value){
    if(!info)return false;if(!can(action)){toast(text('التلفزيون ده مش بيدعم الأمر ده','This TV does not support that'),true);return false;}
    const mine=serial,n=++asking;if(action==='seek')value=Math.max(0,Math.min((now?.duration||value+2)-2,value));
    if(now){now={...now,position:action==='seek'?value:place(),...(action==='play'?{phase:'playing'}:action==='pause'?{phase:'paused'}:action==='volume'?{volume:value,muted:false}:action==='mute'?{muted:value}:{})};at=Date.now();onChange(now);draw();}
    try{const r=await call(action,value);if(mine===serial&&n===asking&&['seek','captions'].includes(action))take({...r,now:r.now&&action==='seek'?{...r.now,position:value}:r.now});return true;}
    catch(error){if(mine===serial)toast(error.message,true);return false;}
  }
  function close(){serial++;clearTimeout(timer);clearInterval(frame);frame=null;el?.remove();el=null;info=null;now=null;onChange(null);}
  async function end(){const last=now&&{...now,position:place()};close();await request('/api/tv/session',{method:'DELETE'}).catch(()=>{});onStopped(last,'here');}
  return {act,end,close,place,get now(){return now;},get on(){return Boolean(info);},get device(){return info?.id||'';},get type(){return info?.type||'';},
    open(r){serial++;clearInterval(frame);el?.remove();captions=true;now=null;info={...r};build();draw();frame=setInterval(draw,500);void look();}};
}
