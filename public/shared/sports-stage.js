// The front of the sports section: the assistant itself presents the matches one after the other. In the workshop and in the temple
// the theme's own scene holds the picture of the match; in the other themes a sphere of light does. The words are put together
// here from what is known about the match, so nothing is sent anywhere until the person speaks to it.
import {inFront,untilStart,fill} from './sports-ask.js';
import {lightCore} from './light-core.js';
export function sportsStage({escape:e,icon,label:L,lang,clock,dayName,who,league,channel,tvOf,badge,poster}){
  const el=document.createElement('section'),root=document.documentElement,still=()=>root.dataset.motion==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches,rtl=()=>root.dir!=='ltr';
  el.className='sp-stage';el.hidden=true;el.innerHTML='<div class="sp-figure" aria-hidden="true"><canvas class="sp-core"></canvas><div class="sp-held"></div></div><img class="sp-wide" alt="" hidden><div class="sp-lead"><button type="button" class="sp-voice" data-talk="orb"><span class="talk-orb" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span></span></button><p class="sp-line" dir="auto" aria-live="polite"></p><h2 class="sp-pair"></h2><p class="sp-meta"></p><div class="sp-clock"></div><div class="sp-foot"></div><div class="sp-line-up" role="group"></div><div class="sp-says"></div></div>';
  const $=s=>el.querySelector(s),held=$('.sp-held'),wide=$('.sp-wide'),canvas=$('.sp-core');let list=[],at='',greeted=false,facts={},beat=0,tick=0,seen=true,over=false,spoken='',drawn='',art=0,shownArt='';
  /** The sphere stands at the outer side, the picture before it; the threads end at the picture's near edge. */
  function goal(){const a=canvas.getBoundingClientRect(),b=held.getBoundingClientRect();if(!a.width)return null;const left=(b.left-a.left)/a.width,right=(b.right-a.left)/a.width,near=rtl()?left:right;return {x:rtl()?.39:.61,y:.5,r:.31,to:[near,(b.top-a.top)/a.height+.04,near+(rtl()?.03:-.03),(b.bottom-a.top)/a.height-.04]};}
  const core=lightCore(canvas,{still,goal});
  const now=()=>list.find(m=>m.id===at)||list[0]||null;
  function line(m){
    // Names in another script than the sentence keep their own direction, and do not pull the score with them.
    const own=s=>'\u2068'+s+'\u2069',a=own(who(m.home)),b=own(who(m.away)),[x,y]=m.score,values={a,b,x,y,t:clock(m.start),when:dayName(m.start),n:m.minute};let words;
    if(m.state==='live'&&x!=null&&y!=null)words=fill(L(x===y?'{a} و{b} متعادلين {x} - {y}.':'{a} متقدم {x} - {y} على {b}.'),x<y?{...values,a:b,b:a,x:y,y:x}:values)+(m.minute?' '+fill(L('الدقيقة {n}.'),values):'');
    else if(m.state==='over'&&x!=null&&y!=null)words=fill(L('{a} و{b} خلصوا {x} - {y}.'),values);
    else words=fill(L(m.state==='live'?'{a} و{b} بيلعبوا دلوقتي.':'{a} و{b}، {when} الساعة {t}.'),values);
    const tv=tvOf(m)[0];if(tv)words+=' '+fill(L(!tv.sure&&!tv.fixed?'المتوقع يكون على {c}، ولسه ماتأكدش.':tv.group||tv.choices.length?'هتلاقيه على {c}.':'على {c}، بس القناة دي مش ظاهرة في اشتراكك.'),{c:own(tv.group&&tv.fixed?tv.group.name:tv.name)});
    return words;
  }
  function greeting(){const h=new Date().getHours(),live=facts.live||0,soon=facts.soon||0;return L(h>=5&&h<12?'صباح الخير.':'مساء الخير.')+' '+fill(L(live?'شغال دلوقتي: {n}، ولسه جاي النهارده: {m}.':soon?'لسه جاي النهارده: {m}.':'دي أقرب المباريات.'),{n:live,m:soon})+' ';}
  /** Words come one after the other, as they are said. */
  function say(words,strong=false){
    words=words.replace(/(\d) - (\d)/g,'$1\u00a0-\u00a0$2');    if(words===spoken)return;spoken=words;const p=$('.sp-line');p.classList.toggle('is-strong',strong);if(still()){p.textContent=words;return;}
    p.replaceChildren(...words.split(/( +)/).filter(Boolean).map((w,i)=>{if(/^\s+$/.test(w))return document.createTextNode(' ');const s=document.createElement('span');s.textContent=w;s.style.animationDelay=i*28+'ms';return s;}));
    if(core)core.level(.55);clearTimeout(say.t);say.t=setTimeout(()=>core.level(0),Math.min(5200,words.length*46));
  }
  function count(){
    const m=now(),box=$('.sp-clock');if(!m||el.hidden)return;let html;
    if(m.state==='live')html=`<b class="sp-score" dir="ltr"><i>${m.score[rtl()?1:0]??0}</i><em>-</em><i>${m.score[rtl()?0:1]??0}</i></b><small class="sp-now">${m.minute?`<bdi>${m.minute}′</bdi>`:e(/استراحة/.test(m.said)?L('استراحة'):L('مباشر'))}</small>`;
    else{const u=untilStart(m.start-Date.now());html=u.over?`<b>${e(L('بتبدأ دلوقتي'))}</b>`:`<small>${e(L('فاضل على البداية'))}</small><b class="sp-left" dir="ltr">${u.days?`<i>${u.days}</i><em>${e(L('يوم'))}</em>`:''}<i>${u.clock}</i></b>`;}
    if(box.dataset.was!==html){box.dataset.was=html;box.innerHTML=html;}
  }
  async function picture(m){
    const mine=++art,make=w=>poster(m,w).catch(()=>'');const [tall,flat]=await Promise.all([make(false),root.dataset.world==='gate'?make(true):'']);if(mine!==art||!tall)return;
    el.dataset.tall=tall;if(flat&&wide.src!==flat)wide.src=flat;if(shownArt===tall)return;shownArt=tall;
    const i=new Image();i.alt='';i.className='sp-tall';i.src=tall;await i.decode().catch(()=>{});if(mine!==art)return;const old=[...held.children];held.append(i);if(still()){old.forEach(o=>o.remove());return;}
    // It is born in the sphere and comes to its place; the one before goes back into the light.
    const side=rtl()?-1:1,home=`translate3d(${side*78}%,4%,-260px) rotateY(${side*-68}deg) scale(.18)`;i.animate([{transform:home,opacity:0},{opacity:1,offset:.35},{transform:'none',opacity:1}],{duration:1050,easing:'cubic-bezier(.16,.8,.3,1)'});
    for(const o of old){const go=o.animate([{transform:'none',opacity:1},{transform:home,opacity:0}],{duration:620,easing:'cubic-bezier(.6,.05,.8,.4)',fill:'forwards'});go.finished.catch(()=>{}).finally(()=>o.remove());}
  }
  function draw(fresh=false){
    const m=now();el.hidden=!m;if(!m){run();return;}at=m.id;const day=`${dayName(m.start)} ${clock(m.start)}`,html=[`<bdi>${e(who(m.home))}</bdi><i>–</i><bdi>${e(who(m.away))}</bdi>`,[league(m.league),day,m.ground].filter(Boolean).map(x=>`<span dir="auto">${e(x)}</span>`).join(''),channel(m),
      list.length>1?list.map(x=>`<button type="button" data-sp="front" data-id="${e(x.id)}" aria-pressed="${x.id===at}" aria-label="${e(who(x.home)+' - '+who(x.away))}">${badge(x.home)}<b>${x.state==='live'?`<u></u>${x.score.every(n=>n!=null)?`<bdi dir="ltr">${rtl()?x.score[1]+'-'+x.score[0]:x.score[0]+'-'+x.score[1]}</bdi>`:''}`:e(clock(x.start))}</b>${badge(x.away)}</button>`).join(''):'',
      [L('إيه الماتشات الشغالة دلوقتي؟'),L('ماتشات بكرة'),fill(L('شغّل ماتش {a}'),{a:who(m.home)})].map(q=>`<button type="button" data-talk-say="${e(q)}">${e(q)}</button>`).join('')],key=html.join('\n');
    if(key!==drawn){drawn=key;['.sp-pair','.sp-meta','.sp-foot','.sp-line-up','.sp-says'].forEach((s,i)=>{const n=$(s);if(n.dataset.was===html[i])return;n.dataset.was=html[i];const f=n.contains(document.activeElement)?document.activeElement.dataset.id:'';n.innerHTML=html[i];if(f)n.querySelector(`[data-id="${CSS.escape(f)}"]`)?.focus({preventScroll:true});});$('.sp-line-up').setAttribute('aria-label',L('المباريات'));const v=$('.sp-voice');v.lastChild.textContent=L('كلّم المساعد');}
    say((greeted?'':greeting())+line(m));if(fresh&&!still())for(const s of ['.sp-pair','.sp-meta','.sp-clock'])$(s).animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:520,easing:'cubic-bezier(.16,.8,.3,1)'});
    count();void picture(m);run();
  }
  const awake=()=>seen&&!document.hidden&&!el.hidden&&el.isConnected&&root.dataset.orbit!=='on'&&(document.querySelector('#playerModal')?.classList.contains('hidden')??true);
  function run(){core.run(awake()&&canvas.offsetWidth>0);}
  function turn(){clearTimeout(beat);beat=setTimeout(()=>{if(!el.isConnected)return;if(awake()&&!over&&!still()&&list.length>1&&!el.contains(document.activeElement)&&!document.querySelector('dialog[open]'))step(1);turn();},9500);}
  function step(n){greeted=true;const i=list.findIndex(m=>m.id===at);at=list[(i+n+list.length)%list.length].id;draw(true);}
  const eye=new IntersectionObserver(x=>{seen=x.at(-1).isIntersecting;run();}),watch=new MutationObserver(()=>{core.recolor();if(!el.hidden&&el.isConnected)draw();});
  el.addEventListener('pointerenter',()=>over=true);el.addEventListener('pointerleave',()=>over=false);
  const level=ev=>core.level(ev.detail),wake=()=>run();
  return {el,all:()=>el.isConnected&&!el.hidden?list:[],front:()=>el.isConnected&&!el.hidden?now():null,line,
    start(){this.stop();eye.observe(el);watch.observe(root,{attributes:true,attributeFilter:['data-theme','data-world','data-motion','data-orbit','data-stark-off','data-gate-off']});root.addEventListener('azure:voice-level',level);document.addEventListener('visibilitychange',wake);greeted=false;at='';drawn=spoken=shownArt='';held.replaceChildren();tick=setInterval(()=>{if(!el.isConnected)return this.stop();if(awake())count();run();},1000);turn();},
    stop(){eye.disconnect();watch.disconnect();clearInterval(tick);clearTimeout(beat);core.stop();root.removeEventListener('azure:voice-level',level);document.removeEventListener('visibilitychange',wake);},
    update(matches,{order,teams}={}){const t=Date.now(),end=new Date().setHours(24,0,0,0);facts={live:matches.filter(m=>m.state==='live').length,soon:matches.filter(m=>m.state==='soon'&&m.start>t&&m.start<end).length};const was=now();list=inFront(matches,{order,teams,now:t});if(was&&!list.some(m=>m.id===was.id)&&matches.some(m=>m.id===was.id&&m.pinned))list=[was,...list];draw();},
    show(m){greeted=true;if(!list.some(x=>x.id===m.id))list=[m,...list].slice(0,7);at=m.id;draw(true);},
    /** A goal: that match comes to the front at once. */
    goal(m){this.show(m);const words=fill(L('جووول! {a} {x} - {y} {b}.'),{a:'\u2068'+who(m.home)+'\u2069',b:'\u2068'+who(m.away)+'\u2069',x:m.score[0],y:m.score[1]});say(words,true);core.burst();if(!still())$('.sp-clock').animate([{transform:'scale(1)'},{transform:'scale(1.22)',offset:.25},{transform:'scale(1)'}],{duration:900,easing:'cubic-bezier(.2,.9,.3,1)'});turn();}};
}
