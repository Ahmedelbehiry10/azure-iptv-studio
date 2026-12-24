/** The page of the watch party: the film of the evening, the room itself, a vote with posters, the evenings to come and those that were.
 * The room is drawn by party/host.js and only stands here. Everything kept is on this computer: names of films and guests, never an invitation. */
const PLANS='infinity.party.plans.v1',PAST='infinity.party.past.v1',KINDS={movie:['أفلام','film'],series:['مسلسلات','series'],live:['قنوات','tv']};
const text=(v,n)=>String(v??'').replace(/[\u0000-\u001f\u202a-\u202e]/g,' ').trim().slice(0,n);
const film=f=>f&&f.id!=null&&KINDS[f.type]?{id:String(f.id).slice(0,300),type:f.type,profile:text(f.profile,100),name:text(f.name,200)}:null;
export const cleanPlans=list=>(Array.isArray(list)?list:[]).filter(p=>p&&Number.isFinite(p.at)&&text(p.id,60)).map(p=>({id:text(p.id,60),at:p.at,name:text(p.name,80),film:film(p.film),told:p.told===true})).sort((a,b)=>a.at-b.at).slice(0,40);
export const cleanPast=list=>(Array.isArray(list)?list:[]).filter(p=>p&&Number.isFinite(p.at)).map(p=>({at:p.at,minutes:Math.max(1,Math.round(Number(p.minutes)||1)),guests:(Array.isArray(p.guests)?p.guests:[]).map(g=>text(g,32)).filter(Boolean).slice(0,60),films:(Array.isArray(p.films)?p.films:[]).map(g=>text(g,80)).filter(Boolean).slice(0,20)})).slice(0,30);
/** The evening that is told about now: it begins within ten minutes and was not told before. */
export const duePlan=(plans,now)=>plans.find(p=>!p.told&&p.at-now<=600000&&p.at-now>-900000)||null;

export function createPartyPage(h){
  const {e,icon,label:t,toast,party}=h;
  let plans=cleanPlans(h.load(PLANS,[])),past=cleanPast(h.load(PAST,[]));
  let chosen=null,voting=new Map(),find={type:'movie',query:'',sources:null,rows:[],count:24,state:''},planning=null,shown=false,seq=0,timer,was={},armed='';
  const root=()=>shown?document.querySelector('#partyPage'):null,part=s=>root()?.querySelector(s);
  const keyOf=i=>[i.profile,i.type,i.id].join('|'),picture=i=>h.picture(i),lang=()=>h.lang()||'ar';
  const keep=()=>{h.save(PLANS,plans);h.save(PAST,past)};
  const when=(at,o={weekday:'long',day:'numeric',month:'long',hour:'numeric',minute:'2-digit'})=>new Intl.DateTimeFormat(lang()==='ar'?'ar-EG-u-nu-latn':lang(),o).format(at);
  const poster=(i,cls='')=>`<span class="pl-pic ${cls}" data-kind="${i.type}">${icon(KINDS[i.type][1])}${picture(i)?`<img src="${e(picture(i))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:''}</span>`;

  /* ---- the top: what is on, or what will be ---- */
  function top(s){
    if(!s.open)return `<header class="pp-top"><div><h1>المشاهدة الجماعية</h1><p>افتح الغرفة، ابعت الدعوة، واتفرجوا كلكم على نفس اللحظة وانتم بتتكلموا مع بعض.</p></div></header>`;
    const between=!s.film,phase=s.phase==='countdown'?'العد التنازلي شغال':between?'الغرفة مفتوحة، ومستنية الفيلم':s.phase==='lobby'?'في صالة الانتظار':'السهرة شغالة';
    return `<header class="pp-now${between?' is-between':''}">${s.poster?`<img class="pp-now-back" src="${e(s.poster)}" alt="">`:''}<div class="pp-now-film">${s.poster?`<img src="${e(s.poster)}" alt="">`:icon('film')}</div>
      <div class="pp-now-text"><span class="pp-phase"><i></i><span>${phase}</span></span><h1><bdi>${e(s.film?s.title:t('المشاهدة الجماعية'))}</bdi></h1><p><b class="pp-count">${h.number(s.people.length)}</b> <span>معاك</span><span class="pp-dot"></span><b class="pp-clock" dir="ltr">${clock(s.since)}</b></p>
      <div class="pp-acts">${s.film?`<button type="button" class="btn btn-primary" data-pp="watch">${icon('play')}<span>ارجع للفيلم</span></button>`:''}<button type="button" class="btn btn-secondary" data-pp="to-find">${icon('film')}<span>${s.film?'غيّر الفيلم':'اختار الفيلم'}</span></button></div></div>${s.film?'<div class="pp-dock" aria-hidden="true"></div>':''}</header>`;
  }
  const clock=since=>{const s=Math.max(0,Math.floor((Date.now()-since)/1000)),p=n=>String(n).padStart(2,'0');return `${Math.floor(s/3600)}:${p(Math.floor(s/60)%60)}:${p(s%60)}`;};

  /* ---- the finder ---- */
  const tile=i=>{const k=keyOf(i),on=chosen&&keyOf(chosen)===k,v=voting.has(k);
    return `<li class="pp-tile${on?' is-on':''}${v?' is-vote':''}"><button type="button" class="pp-pick" data-pp="pick" data-key="${e(k)}" aria-pressed="${!!on}">${poster(i)}<strong dir="auto">${e(i.name)}</strong></button>${party.state.open?`<button type="button" class="pp-ballot" data-pp="ballot" data-key="${e(k)}" aria-pressed="${v}" aria-label="ضيفه للتصويت" title="ضيفه للتصويت">${icon(v?'check':'plus')}</button>`:''}</li>`;};
  function finder(){return `<section class="pp-find" id="ppFind"><div class="pp-bar"><h2>فيلم السهرة</h2><div class="pp-kinds" role="tablist">${Object.entries(KINDS).map(([k,[name]])=>`<button type="button" role="tab" data-pp="kind:${k}" aria-selected="${find.type===k}">${name}</button>`).join('')}</div><label class="pp-search">${icon('search')}<input type="search" id="ppQuery" autocomplete="off" placeholder="دوّر على فيلم أو مسلسل أو قناة" value="${e(find.query)}"></label></div><p class="pp-hint"></p><ol class="pp-tiles"></ol><div class="pp-more"></div><div class="pp-tray" hidden></div></section>`;}
  function paintTiles(){
    const box=part('.pp-tiles');if(!box)return;
    box.innerHTML=find.state==='load'?Array.from({length:12},()=>'<li class="pp-tile is-ghost"><span class="pl-pic"></span></li>').join(''):find.rows.slice(0,find.count).map(tile).join('');
    part('.pp-hint').textContent=t(find.state==='none'?'لا توجد نتائج':find.state==='nosource'?'ضيف اشتراك الأول عشان تختار منه':find.query?'':'');
    part('.pp-more').innerHTML=find.rows.length>find.count?`<button type="button" class="btn btn-ghost" data-pp="more">ورّيني أكتر</button>`:'';paintTray();
  }
  function paintTray(){
    const box=part('.pp-tray');if(!box)return;const s=party.state,n=voting.size;box.hidden=!(s.open&&n||!s.open&&chosen);if(box.hidden)return;
    box.innerHTML=s.open?`<span class="pp-tray-pics">${[...voting.values()].map(i=>poster(i)).join('')}</span><span class="pp-tray-text"><strong>خلّي الضيوف يختاروا</strong><small>${n<2?'اختار فيلمين على الأقل':'كل واحد هيصوّت من جهازه'}</small></span><button type="button" class="btn btn-ghost" data-pp="ballot-clear">إلغاء</button><button type="button" class="btn btn-primary" data-pp="vote"${n<2?' disabled':''}>افتح التصويت</button>`
      :`<span class="pp-tray-pics">${poster(chosen)}</span><span class="pp-tray-text"><strong dir="auto">${e(chosen.name)}</strong><small>هيشتغل أول ما تفتح الغرفة</small></span><button type="button" class="btn btn-ghost" data-pp="unpick">إلغاء</button><button type="button" class="btn btn-primary" data-pp="to-room">كمّل وافتح الغرفة</button>`;
  }
  async function search(){
    const mine=++seq;find.count=24;find.state='load';paintTiles();
    try{
      if(!h.active()){find.rows=[];find.state='nosource';return paintTiles();}
      const type=find.type,all=(await h.getCatalog(type,'',h.active())).map(i=>({...i,type,profile:h.active()}));if(mine!==seq)return;
      const q=find.query.trim();if(q)find.rows=h.search(all,type,q);
      else{const first=h.familiar(type),seen=new Set(first.map(keyOf));find.rows=[...first,...all.filter(i=>!seen.has(keyOf(i)))];}
      find.state=find.rows.length?'':'none';
    }catch{if(mine===seq){find.rows=[];find.state='none';}}
    if(mine===seq)paintTiles();
  }

  /* ---- the evenings to come, and those that were ---- */
  const day=n=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+n);return d;};
  function planner(){
    const p=planning;return `<form class="pp-plan-form" data-pp-form="plan"><label><span>اسم السهرة</span><input name="name" maxlength="80" autocomplete="off" placeholder="مثال: سهرة الخميس" value="${e(p.name)}"></label>
      <div class="pp-days" role="radiogroup" aria-label="اليوم">${Array.from({length:7},(_,n)=>`<button type="button" role="radio" aria-checked="${p.day===n}" data-pp="day:${n}"><small>${n===0?'النهارده':n===1?'بكرة':e(when(day(n),{weekday:'long'}))}</small><b>${h.number(day(n).getDate())}</b></button>`).join('')}</div>
      <div class="pp-hours" role="radiogroup" aria-label="الساعة">${[17,18,19,20,21,22,23].map(x=>`<button type="button" role="radio" aria-checked="${p.time===x*60}" data-pp="hour:${x}">${e(when(new Date(2026,0,1,x),{hour:'numeric'}))}</button>`).join('')}<input type="time" name="time" aria-label="ساعة تانية" value="${String(Math.floor(p.time/60)).padStart(2,'0')}:${String(p.time%60).padStart(2,'0')}"></div>
      <p class="pp-plan-film">${icon('film')}<span dir="auto">${chosen?e(chosen.name):t('من غير فيلم. اختار واحد من فوق لو تحب')}</span></p><div class="pp-acts"><button class="btn btn-primary">احفظ الموعد</button><button type="button" class="btn btn-ghost" data-pp="plan-close">إلغاء</button></div></form>`;
  }
  const left=at=>{const m=Math.round((at-Date.now())/60000);if(m<=0)return t('دلوقتي');const f=new Intl.RelativeTimeFormat(lang()==='ar'?'ar-EG-u-nu-latn':lang(),{numeric:'always'});return m<60?f.format(m,'minute'):m<1440?f.format(Math.round(m/60),'hour'):f.format(Math.round((new Date(at).setHours(0,0,0,0)-new Date().setHours(0,0,0,0))/86400000),'day');};
  function evenings(){
    const next=plans.filter(p=>p.at>Date.now()-3*3600000);
    return `<section class="pp-next"><div class="pp-bar"><h2>السهرات الجاية</h2>${planning?'':`<button type="button" class="btn btn-ghost" data-pp="plan">${icon('plus')}<span>حدد موعد</span></button>`}</div>${planning?planner():''}
      ${next.length?`<ul class="pp-plans">${next.map(p=>`<li><time><b>${h.number(new Date(p.at).getDate())}</b><small>${e(when(p.at,{month:'short'}))}</small></time><div><strong dir="auto">${e(p.name||t('سهرة'))}</strong><small>${e(when(p.at,{weekday:'long',hour:'numeric',minute:'2-digit'}))} · ${e(left(p.at))}</small>${p.film?`<small dir="auto">${e(p.film.name)}</small>`:''}</div><span><button type="button" class="pl-small" data-pp="tell:${e(p.id)}" aria-label="انسخ رسالة الدعوة" title="انسخ رسالة الدعوة">${icon('filelist')}</button><button type="button" class="pl-small${armed===p.id?' is-armed':''}" data-pp="drop:${e(p.id)}" aria-label="${armed===p.id?'اضغط تاني للحذف':'احذف الموعد'}" title="${armed===p.id?'اضغط تاني للحذف':'احذف الموعد'}">${icon(armed===p.id?'check':'close')}</button><button type="button" class="btn btn-secondary" data-pp="begin:${e(p.id)}">افتح الغرفة</button></span></li>`).join('')}</ul>`:planning?'':'<p class="pp-none">حدد موعد، والتطبيق هيفكرك قبلها بعشر دقايق.</p>'}</section>
    <section class="pp-past"><div class="pp-bar"><h2>سهرات فاتت</h2>${past.length?`<button type="button" class="btn btn-ghost${armed==='past'?' is-armed':''}" data-pp="forget">${armed==='past'?'اضغط تاني للمسح':'امسح السجل'}</button>`:''}</div>${past.length?`<ul class="pp-pasts">${past.slice(0,8).map(p=>`<li><strong><bdi>${e(p.films.join('، ')||t('سهرة'))}</bdi></strong><small>${e(when(p.at,{day:'numeric',month:'long'}))} · ${h.number(p.minutes)} ${t('دقيقة')}</small><span class="pp-faces">${p.guests.slice(0,6).map((g,i)=>`<i data-tint="${i%6}" title="${e(g)}">${e(Array.from(g)[0]||'')}</i>`).join('')}${p.guests.length>6?`<i>+${h.number(p.guests.length-6)}</i>`:''}</span></li>`).join('')}</ul>`:'<p class="pp-none">أول سهرة هتتسجل هنا: الفيلم، والمدة، ومين حضر.</p>'}</section>`;
  }
  const paintEvenings=()=>{const box=part('.pp-evenings');if(box)box.innerHTML=evenings();h.translate(box);};

  function result(s){
    const box=part('.pp-result');if(!box)return;const v=s.votes;const top=v?.closed?Math.max(...v.options.map(o=>o.count)):0,win=top?v.options.find(o=>o.count===top):null,item=win&&ballots.get(win.text);
    const next=win&&item?`<div class="pp-win">${poster(item)}<div><small>اختيار الضيوف</small><strong><bdi>${e(win.text)}</bdi></strong></div><button type="button" class="btn btn-primary" data-pp="winner">${icon('play')}<span>شغّله للكل</span></button></div>`:'';if(box.dataset.is!==next){box.dataset.is=next;box.innerHTML=next;h.translate(box);}
    winner=item||null;
  }
  let ballots=new Map(),winner=null;

  function render(){
    const s=party.state;shown=true;document.querySelector('#mainView').innerHTML=`<section id="partyPage" class="pp"><div class="pp-head">${top(s)}</div><div class="pp-result"></div><div class="pp-spot"></div>${finder()}<div class="pp-evenings">${evenings()}</div></section>`;
    was={open:s.open,phase:s.phase,sign:sign(s)};root().classList.toggle('is-open',s.open);if(chosen&&!s.open)party.dress(picture(chosen),chosen.name);party.place(part('.pp-spot'));h.translate(root());
    clearInterval(timer);timer=setInterval(()=>{const c=part('.pp-clock');if(c)c.textContent=clock(party.state.since);dock();},1000);
    void search();result(s);dock();setTimeout(dock,400);
  }
  const sign=s=>JSON.stringify([s.open,s.film,s.title,s.phase,s.people.length,s.poster]);
  function changed(s){
    badge(s);
    if(s.over){past=cleanPast([s.over,...past]);h.save(PAST,past);paintEvenings();ballots=new Map();voting.clear();}
    // The film that was chosen starts when its room opens; at zero the picture fills the screen.
    if(s.open&&!was.open&&chosen&&!s.film){const f=chosen;chosen=null;void start(f);}
    if(was.phase==='countdown'&&s.phase==='live'&&s.film)h.full();
    const now=sign(s),opened=s.open!==!!was.open;was.open=s.open;was.phase=s.phase;
    result(s);if(!root()||was.sign===now)return;was.sign=now;
    part('.pp-head').innerHTML=top(s);root().classList.toggle('is-open',s.open);h.translate(part('.pp-head'));if(opened){paintTiles();h.translate(part('.pp-find'));}dock();
  }
  /* The small picture sits in the head of the page while that is in sight, and goes back to its corner when it is not. */
  let docked=false;
  function dock(){
    const box=part('.pp-dock'),r=box?.getBoundingClientRect(),bar=document.querySelector('.topbar')?.getBoundingClientRect().bottom||70,fits=!!r&&r.width>120&&r.top>=bar-4&&r.bottom<=innerHeight,style=document.body.style;
    if(fits){style.setProperty('--dock-x',r.left+'px');style.setProperty('--dock-y',r.top+'px');style.setProperty('--dock-w',r.width+'px');style.setProperty('--dock-h',r.height+'px');}
    if(fits!==docked){docked=fits;document.body.classList.toggle('mini-docked',fits);}
  }
  addEventListener('scroll',()=>{if(shown)dock();},{passive:true,capture:true});addEventListener('resize',()=>{if(shown)dock();});
  new MutationObserver(()=>{if(shown)setTimeout(dock,60);}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-world','data-place','dir']});
  function badge(s){const b=document.querySelector('.nav-item[data-view=party]');if(!b)return;b.classList.toggle('has-room',s.open);if(s.waiting)b.dataset.waiting=s.waiting;else delete b.dataset.waiting;}
  /** Plays for everybody. In the waiting room the picture stays small, so that the room is still in sight. */
  async function start(item){
    toast(t('بنجهّز الفيلم'));try{await h.play([{...item}]);if(party.state.open&&(party.state.wait||!party.state.people.length))h.small();}catch(error){toast(error.message||t('تعذر التشغيل'),true);}
  }
  const rowOf=key=>find.rows.find(i=>keyOf(i)===key);
  function invite(p){return [p.name||t('سهرة'),p.film?.name,when(p.at),t('هبعتلك رابط الغرفة وقتها')].filter(Boolean).join('\n');}
  function press(act,el){
    const [name,arg]=act.split(/:(.*)/s),s=party.state;if(name!=='drop'&&name!=='forget')armed='';
    if(name==='watch')h.full();
    else if(name==='to-find')part('#ppFind').scrollIntoView({behavior:'smooth',block:'start'});
    else if(name==='to-room')part('.pp-spot').scrollIntoView({behavior:'smooth',block:'center'});
    else if(name==='kind'){find.type=arg;for(const b of root().querySelectorAll('.pp-kinds button'))b.setAttribute('aria-selected',String(b.dataset.pp==='kind:'+arg));void search();}
    else if(name==='more'){find.count+=36;paintTiles();}
    else if(name==='pick'){const i=rowOf(el.dataset.key);if(!i)return;if(s.open)return void start(i);chosen=chosen&&keyOf(chosen)===keyOf(i)?null:i;party.dress(chosen?picture(chosen):'',chosen?.name||'');paintTiles();if(planning)paintEvenings();h.translate(part('.pp-find'));}
    else if(name==='unpick'){chosen=null;party.dress('','');paintTiles();}
    else if(name==='ballot'){const i=rowOf(el.dataset.key),k=el.dataset.key;if(!i)return;if(voting.has(k))voting.delete(k);else if(voting.size<5)voting.set(k,i);else return toast(t('التصويت لحد خمسة أفلام'));paintTiles();h.translate(part('.pp-find'));}
    else if(name==='ballot-clear'){voting.clear();paintTiles();}
    else if(name==='vote'){const list=[...voting.values()];ballots=new Map(list.map(i=>[text(i.name,80),i]));if(s.votes&&!s.votes.closed)return toast(t('في تصويت مفتوح. اقفله الأول'));party.say({op:'openVote',options:[...ballots.keys()]}).then(()=>{voting.clear();paintTiles();part('.pp-spot').scrollIntoView({behavior:'smooth',block:'start'});},()=>toast(t('تعذر تحديث الغرفة'),true));}
    else if(name==='winner'&&winner)void start(winner);
    else if(name==='plan'){const n=new Date();planning={name:'',day:n.getHours()<21?0:1,time:21*60};paintEvenings();part('.pp-plan-form input')?.focus();}
    else if(name==='plan-close'){planning=null;paintEvenings();}
    else if(name==='day'||name==='hour'){planning.name=part('.pp-plan-form [name=name]').value;if(name==='day')planning.day=Number(arg);else planning.time=Number(arg)*60;paintEvenings();}
    else if(name==='tell'){const p=plans.find(x=>x.id===arg);if(p)navigator.clipboard.writeText(invite(p)).then(()=>toast(t('الرسالة اتنسخت')),()=>toast(t('تعذر النسخ'),true));}
    else if(name==='drop'){if(armed!==arg){armed=arg;return paintEvenings();}armed='';plans=plans.filter(p=>p.id!==arg);keep();paintEvenings();}
    else if(name==='forget'){if(armed!=='past'){armed='past';return paintEvenings();}armed='';past=[];keep();paintEvenings();}
    else if(name==='begin')begin(arg);
  }
  async function begin(id){
    const p=plans.find(x=>x.id===id);if(!p)return;if(!root())await h.open();
    if(p.film&&!party.state.open){const all=await h.getCatalog(p.film.type,'',p.film.profile).catch(()=>[]),i=all.find(x=>String(x.id)===p.film.id);chosen=i?{...i,type:p.film.type,profile:p.film.profile}:null;party.dress(chosen?picture(chosen):'',chosen?.name||p.name);paintTiles();}
    part('.pp-spot')?.scrollIntoView({behavior:'smooth',block:'center'});
  }
  document.addEventListener('click',ev=>{const b=ev.target.closest?.('#partyPage [data-pp]');if(b)press(b.dataset.pp,b);});
  let wait;document.addEventListener('input',ev=>{if(ev.target.id!=='ppQuery')return;find.query=ev.target.value;clearTimeout(wait);wait=setTimeout(search,220);});
  document.addEventListener('change',ev=>{if(planning&&ev.target.matches?.('.pp-plan-form [name=time]')){const [a,b]=ev.target.value.split(':').map(Number);if(Number.isFinite(a+b)){planning.time=a*60+b;for(const x of root().querySelectorAll('.pp-hours button'))x.setAttribute('aria-checked',String(x.dataset.pp==='hour:'+a&&!b));}}});
  document.addEventListener('submit',ev=>{const f=ev.target.closest?.('[data-pp-form=plan]');if(!f)return;ev.preventDefault();
    const at=day(planning.day);at.setMinutes(planning.time);if(at<Date.now())return toast(t('الموعد ده فات. اختار ساعة جاية'),true);
    plans=cleanPlans([...plans.filter(p=>p.at>Date.now()-86400000),{id:globalThis.crypto?.randomUUID?.()||'p'+Date.now(),at:at.getTime(),name:f.elements.name.value,film:chosen&&{...chosen}}]);planning=null;keep();paintEvenings();toast(t('الموعد اتحفظ'));});
  document.addEventListener('error',ev=>{if(ev.target.tagName==='IMG'&&ev.target.closest?.('#partyPage'))ev.target.remove();},true);
  party.on(changed);
  setInterval(()=>{const p=duePlan(plans,Date.now());if(!p)return;p.told=true;keep();h.remind({name:p.name||t('سهرة'),when:when(p.at,{hour:'numeric',minute:'2-digit'}),open:()=>begin(p.id)});},20000);
  return {render,leave(){shown=false;dock();clearInterval(timer);party.place(null);},get plans(){return plans;}};
}
