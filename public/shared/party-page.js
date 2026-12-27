/** The page of the watch party: the film of the evening, the room itself, a vote with posters, the evenings to come and those that were.
 * The room is drawn by party/host.js and only stands here. Everything kept is on this computer: names of films and guests, never an invitation. */
import {lined} from '../party/lounge.js';
const PLANS='infinity.party.plans.v1',PAST='infinity.party.past.v1',KINDS={movie:['أفلام','film'],series:['مسلسلات','series'],live:['قنوات','tv']};
const text=(v,n)=>String(v??'').replace(/[\u0000-\u001f\u202a-\u202e]/g,' ').trim().slice(0,n);
const film=f=>f&&f.id!=null&&KINDS[f.type]?{id:String(f.id).slice(0,300),type:f.type,profile:text(f.profile,100),name:text(f.name,200)}:null;
export const cleanPlans=list=>(Array.isArray(list)?list:[]).filter(p=>p&&Number.isFinite(p.at)&&text(p.id,60)).map(p=>({id:text(p.id,60),at:p.at,name:text(p.name,80),film:film(p.film),told:p.told===true})).sort((a,b)=>a.at-b.at).slice(0,40);
export const cleanPast=list=>(Array.isArray(list)?list:[]).filter(p=>p&&Number.isFinite(p.at)).map(p=>({at:p.at,minutes:Math.max(1,Math.round(Number(p.minutes)||1)),guests:(Array.isArray(p.guests)?p.guests:[]).map(g=>text(g,32)).filter(Boolean).slice(0,60),films:(Array.isArray(p.films)?p.films:[]).map(g=>text(g,80)).filter(Boolean).slice(0,20)})).slice(0,30);
/** The evening that is told about now: it begins within ten minutes and was not told before. */
export const duePlan=(plans,now)=>plans.find(p=>!p.told&&p.at-now<=600000&&p.at-now>-900000)||null;

const LINE=60;
/** What plays after this film, in its order. */
export const moved=(list,n,to)=>{if(n<0||n>=list.length||to<0||to>=list.length)return list;const out=[...list];out.splice(to,0,...out.splice(n,1));return out;};

export function createPartyPage(h){
  const {e,icon,label:t,toast,party}=h;
  let line=[],running=null,starting=false;
  let sheet=null,theatre=false,plans=cleanPlans(h.load(PLANS,[])),past=cleanPast(h.load(PAST,[]));
  let balloting=false,chosen=null,voting=new Map(),find={type:'movie',query:'',sources:null,rows:[],count:24,state:''},planning=null,shown=false,seq=0,was={},armed='';
  const root=()=>shown?document.querySelector('#partyPage'):null,part=s=>(sheet?.isConnected&&sheet.querySelector(s))||root()?.querySelector(s);
  const keyOf=i=>[i.profile,i.type,i.id].join('|'),picture=i=>h.picture(i),lang=()=>h.lang()||'ar';
  const keep=()=>{h.save(PLANS,plans);h.save(PAST,past)};
  const when=(at,o={weekday:'long',day:'numeric',month:'long',hour:'numeric',minute:'2-digit'})=>new Intl.DateTimeFormat(lang()==='ar'?'ar-EG-u-nu-latn':lang(),o).format(at);
  const poster=(i,cls='')=>`<span class="pl-pic ${cls}" data-kind="${i.type}">${icon(KINDS[i.type][1])}${picture(i)?`<img src="${e(picture(i))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:''}</span>`;

  const top=()=>`<header class="pp-top"><div><h1>المشاهدة الجماعية</h1><p>افتح الغرفة وأرسل الدعوة، ثم شاهدوا اللحظة نفسها وأنتم تتحدثون معا.</p></div></header>`;

  /* ---- the finder ---- */
  const tile=i=>{const k=keyOf(i),on=chosen&&keyOf(chosen)===k,v=voting.has(k);
    return `<li class="pp-tile${on?' is-on':''}${v?' is-vote':''}"><button type="button" class="pp-pick" data-pp="${balloting?'ballot':'pick'}" data-key="${e(k)}" aria-pressed="${balloting?v:!!on}">${poster(i)}<strong dir="auto">${e(i.name)}</strong></button>${party.state.open?plus(i,k,balloting?v:line.some(x=>keyOf(x)===k)):''}</li>`;};
  /** Beside a poster: into the vote while one is made, otherwise behind the film that plays. */
  const plus=(i,k,on)=>{const [act,name]=balloting?['ballot','ضيفه للتصويت']:['line','إضافة إلى التالي'];return `<button type="button" class="pp-ballot" data-pp="${act}" data-key="${e(k)}" aria-pressed="${on}" aria-label="${name}" title="${name}">${icon(on?'check':'plus')}</button>`;};
  function finder(){return `<section class="pp-find" id="ppFind"><div class="pp-bar"><h2>${t(balloting?'تصويت على الفيلم التالي':'فيلم السهرة')}</h2><div class="pp-kinds" role="tablist">${Object.entries(KINDS).map(([k,[name]])=>`<button type="button" role="tab" data-pp="kind:${k}" aria-selected="${find.type===k}">${name}</button>`).join('')}</div><label class="pp-search">${icon('search')}<input type="search" id="ppQuery" autocomplete="off" placeholder="ابحث عن فيلم أو مسلسل أو قناة" value="${e(find.query)}"></label></div><p class="pp-hint"></p><ol class="pp-tiles"></ol><div class="pp-more"></div><div class="pp-tray" hidden></div></section>`;}
  function paintTiles(){
    const box=part('.pp-tiles');if(!box)return;
    box.innerHTML=find.state==='load'?Array.from({length:12},()=>'<li class="pp-tile is-ghost"><span class="pl-pic"></span></li>').join(''):find.rows.slice(0,find.count).map(tile).join('');
    part('.pp-hint').textContent=t(find.state==='none'?'لا توجد نتائج':find.state==='nosource'?'أضف اشتراكا أولا لتختار منه':find.query?'':'');
    part('.pp-more').innerHTML=find.rows.length>find.count?`<button type="button" class="btn btn-ghost" data-pp="more">عرض المزيد</button>`:'';paintTray();
  }
  function paintTray(){
    const box=part('.pp-tray');if(!box)return;const s=party.state,n=voting.size;box.hidden=!(s.open&&(n||balloting)||!s.open&&chosen);if(box.hidden)return;
    box.innerHTML=s.open?`<span class="pp-tray-pics">${[...voting.values()].map(i=>poster(i)).join('')}</span><span class="pp-tray-text"><strong>ترك الاختيار للضيوف</strong><small>${n<2?'اختر فيلمين على الأقل':'سيصوت كل ضيف من جهازه'}</small></span><button type="button" class="btn btn-ghost" data-pp="ballot-clear">إلغاء</button>${s.rounds?`<button type="button" class="btn btn-ghost" data-pp="vote:1"${n<2?' disabled':''}>مرحلة واحدة</button><button type="button" class="btn btn-primary" data-pp="vote:2"${n<2?' disabled':''}>تصويت على مرحلتين</button>`:`<button type="button" class="btn btn-primary" data-pp="vote:0"${n<2?' disabled':''}>فتح التصويت</button>`}`
      :`<span class="pp-tray-pics">${poster(chosen)}</span><span class="pp-tray-text"><strong dir="auto">${e(chosen.name)}</strong><small>سيبدأ عند فتح الغرفة</small></span><button type="button" class="btn btn-ghost" data-pp="unpick">إلغاء</button><button type="button" class="btn btn-primary" data-pp="to-room">متابعة وفتح الغرفة</button>`;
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
      <div class="pp-days" role="radiogroup" aria-label="يوم المشاهدة">${Array.from({length:7},(_,n)=>`<button type="button" role="radio" aria-checked="${p.day===n}" data-pp="day:${n}"><small>${n===0?'اليوم':n===1?'غدا':e(when(day(n),{weekday:'long'}))}</small><b>${h.number(day(n).getDate())}</b></button>`).join('')}</div>
      <div class="pp-hours" role="radiogroup" aria-label="الساعة">${[17,18,19,20,21,22,23].map(x=>`<button type="button" role="radio" aria-checked="${p.time===x*60}" data-pp="hour:${x}">${e(when(new Date(2026,0,1,x),{hour:'numeric'}))}</button>`).join('')}<input type="time" name="time" aria-label="وقت آخر" value="${String(Math.floor(p.time/60)).padStart(2,'0')}:${String(p.time%60).padStart(2,'0')}"></div>
      <p class="pp-plan-film">${icon('film')}<span dir="auto">${chosen?e(chosen.name):t('بدون فيلم. اختر واحدا من الأعلى إن أردت')}</span></p><div class="pp-acts"><button class="btn btn-primary">حفظ الموعد</button><button type="button" class="btn btn-ghost" data-pp="plan-close">إلغاء</button></div></form>`;
  }
  const left=at=>{const m=Math.round((at-Date.now())/60000);if(m<=0)return t('الآن');const f=new Intl.RelativeTimeFormat(lang()==='ar'?'ar-EG-u-nu-latn':lang(),{numeric:'always'});return m<60?f.format(m,'minute'):m<1440?f.format(Math.round(m/60),'hour'):f.format(Math.round((new Date(at).setHours(0,0,0,0)-new Date().setHours(0,0,0,0))/86400000),'day');};
  function evenings(){
    const next=plans.filter(p=>p.at>Date.now()-3*3600000);
    return `<section class="pp-next"><div class="pp-bar"><h2>السهرات القادمة</h2>${planning?'':`<button type="button" class="btn btn-ghost" data-pp="plan">${icon('plus')}<span>تحديد موعد</span></button>`}</div>${planning?planner():''}
      ${next.length?`<ul class="pp-plans">${next.map(p=>`<li><time><b>${h.number(new Date(p.at).getDate())}</b><small>${e(when(p.at,{month:'short'}))}</small></time><div><strong dir="auto">${e(p.name||t('سهرة'))}</strong><small>${e(when(p.at,{weekday:'long',hour:'numeric',minute:'2-digit'}))} ${e(left(p.at))}</small>${p.film?`<small dir="auto">${e(p.film.name)}</small>`:''}</div><span><button type="button" class="pl-small" data-pp="tell:${e(p.id)}" aria-label="نسخ رسالة الدعوة" title="نسخ رسالة الدعوة">${icon('filelist')}</button><button type="button" class="pl-small${armed===p.id?' is-armed':''}" data-pp="drop:${e(p.id)}" aria-label="${armed===p.id?'اضغط مجددا للحذف':'حذف الموعد'}" title="${armed===p.id?'اضغط مجددا للحذف':'حذف الموعد'}">${icon(armed===p.id?'check':'close')}</button><button type="button" class="btn btn-secondary" data-pp="begin:${e(p.id)}">فتح الغرفة</button></span></li>`).join('')}</ul>`:planning?'':'<p class="pp-none">حدد موعدا، وسيذكرك التطبيق قبله بعشر دقائق.</p>'}</section>
    <section class="pp-past"><div class="pp-bar"><h2>سهرات سابقة</h2>${past.length?`<button type="button" class="btn btn-ghost${armed==='past'?' is-armed':''}" data-pp="forget">${armed==='past'?'اضغط مجددا للمسح':'مسح السجل'}</button>`:''}</div>${past.length?`<ul class="pp-pasts">${past.slice(0,8).map(p=>`<li><strong><bdi>${e(p.films.join('، ')||t('سهرة'))}</bdi></strong><small>${e(when(p.at,{day:'numeric',month:'long'}))} ${h.number(p.minutes)} ${t('دقيقة')}</small><span class="pp-faces">${p.guests.slice(0,6).map((g,i)=>`<i data-tint="${i%6}" title="${e(g)}">${e(Array.from(g)[0]||'')}</i>`).join('')}${p.guests.length>6?`<i>+${h.number(p.guests.length-6)}</i>`:''}</span></li>`).join('')}</ul>`:'<p class="pp-none">ستسجل أول سهرة هنا: الفيلم والمدة والحاضرون.</p>'}</section>`;
  }
  const paintEvenings=()=>{const box=root()?.querySelector('.pp-evenings');if(box)box.innerHTML=evenings();h.translate(box);};

  function result(s){
    if(s.result&&settled!==s.result.id){settled=s.result.id;void settle(s.result.items);}
    const v=s.votes;if(!v?.closed||v.many||offered===v.id)return;const top=Math.max(...v.options.map(o=>o.count)),win=top?v.options.find(o=>o.count===top):null,item=win&&ballots.get(win.text);
    offered=v.id;if(item)party.offer({name:win.text,play:()=>void start(item),skip(){}});
  }
  /** The result of a vote goes into the playlist by itself. A title that somebody else named is looked for in the library. */
  async function settle(names){
    const same=i=>text(i.name,80),have=new Map(names.map(n=>[n,ballots.get(n)]));
    for(const type of ['movie','series'])if(h.active()&&names.some(n=>!have.get(n)&&!line.some(i=>same(i)===n))){const all=await h.getCatalog(type,'',h.active()).catch(()=>[]);for(const n of names)if(!have.get(n)){const i=all.find(i=>same(i)===n);if(i)have.set(n,{...i,type,profile:h.active()});}}
    if(!party.state.open)return;const out=lined(line,names,i=>i.name,n=>{const i=have.get(n);return i&&{...i};}),free=!party.state.film&&!starting;line=out.list.slice(0,LINE);
    if(free&&line.length)void take(0);else told();party.room?.note(t(out.missing.length?'غير موجود في مكتبتك':'رتبت قائمة التشغيل بالتصويت')+(out.missing.length?': '+out.missing.join('، '):''));
  }
  let ballots=new Map(),offered=0,settled=0;

  function render(){
    const s=party.state;shown=true;document.querySelector('#mainView').innerHTML=`<section id="partyPage" class="pp"><div class="pp-head">${top()}</div><div class="pp-spot"></div>${s.open?'':finder()}<div class="pp-evenings">${evenings()}</div></section>`;
    was={open:s.open,phase:s.phase};if(chosen&&!s.open)party.dress(picture(chosen),chosen.name);party.place(part('.pp-spot'));h.translate(root());
    if(s.open)enter();else void search();
  }
  function changed(s){
    badge(s);
    if(s.over){past=cleanPast([s.over,...past]);h.save(PAST,past);ballots=new Map();voting.clear();offered=settled=0;line=[];running=null;}
    if(s.open&&!was.open){
      was.open=true;was.phase=s.phase;
      // The film that was chosen starts when its room opens. Whatever plays already moves into the room.
      if(shown){part('.pp-find')?.remove();enter();}else void h.open();
      if(chosen&&!s.film){const f=chosen;chosen=null;void start(f);}else if(s.film)h.small();
    }else if(!s.open&&was.open){was.open=false;exit();sheet=null;if(shown)render();}
    was.open=s.open;was.phase=s.phase;result(s);if(theatre)dock();
  }

  /* ---- the room: the film fills the window, and the player lies under it at the size of the picture ---- */
  function enter(){
    if(!party.room)return;theatre=true;const style=document.documentElement;style.classList.add('party-theatre');party.room.show(true);h.small();dock();party.room.el.addEventListener('party-frame',dock);h.focus();
  }
  function exit(){theatre=false;pick(false);document.documentElement.classList.remove('party-theatre');document.body.classList.remove('mini-docked');party.room?.show(false);h.focus();}
  /** `vote` opens the same films, but a press adds one to the vote instead of playing it. */
  function pick(on,vote=false){
    if(on&&balloting!==vote){balloting=vote;if(sheet?.isConnected){sheet.querySelector('.pp-find h2').textContent=t(vote?'تصويت على الفيلم التالي':'فيلم السهرة');paintTiles();h.translate(sheet);}}
    if(!on){sheet?.classList.remove('is-up');return;}
    if(!sheet?.isConnected){
      sheet=document.createElement('div');sheet.id='partySheet';sheet.className='pp';sheet.innerHTML=`<button type="button" class="pp-shut" data-pp="shut" aria-label="إغلاق">${icon('close')}</button>${finder()}`;party.room.stage.append(sheet);h.translate(sheet);void search();
    }
    void sheet.offsetWidth;sheet.classList.add('is-up');setTimeout(()=>part('#ppQuery')?.focus({preventScroll:true}),350);
  }
  /** The player is a window of its own above the page: it is laid exactly over the picture of the room. */
  function dock(){
    if(!theatre||!party.room)return;const r=party.room.frame,style=document.body.style;
    style.setProperty('--dock-x',r.left+'px');style.setProperty('--dock-y',r.top+'px');style.setProperty('--dock-w',r.width+'px');style.setProperty('--dock-h',r.height+'px');document.body.classList.add('mini-docked');
  }
  addEventListener('resize',dock);
  function badge(s){const b=document.querySelector('.nav-item[data-view=party]');if(!b)return;b.classList.toggle('has-room',s.open);if(s.waiting)b.dataset.waiting=s.waiting;else delete b.dataset.waiting;}
  /* ---- what comes after the film ---- */
  const told=()=>{party.say({op:'queue',items:line.map(i=>({t:text(i.name,100)}))}).catch(()=>{});party.room?.next?.();if(sheet?.classList.contains('is-up')&&!balloting)paintTiles();};
  function put(items){const add=items.filter(i=>i?.id!=null).slice(0,LINE-line.length),free=!party.state.film&&!starting;if(!add.length)return 0;line=[...line,...add.map(i=>({...i}))];if(free)void take(0);else told();return add.length;}
  async function take(n=0){const i=line[n];if(!i)return false;line=line.filter((_,k)=>k!==n);told();await start(i,true);return true;}
  /** Plays for everybody, inside the room. `inLine` tells that it came from the line of the evening. */
  async function start(item,inLine=false){
    running=inLine?item:null;starting=true;
    pick(false);party.room?.note(t('جار تجهيز الفيلم'));party.room?.art(picture(item));const keep=setInterval(()=>theatre&&h.small(),40);
    try{await h.play([{...item}]);}catch(error){toast(error.message||t('تعذر التشغيل'),true);}finally{if(theatre)h.small();clearInterval(keep);starting=false;}
  }
  const rowOf=key=>find.rows.find(i=>keyOf(i)===key);
  function invite(p){return [p.name||t('سهرة'),p.film?.name,when(p.at),t('سأرسل إليك رابط الغرفة وقتها')].filter(Boolean).join('\n');}
  function press(act,el){
    const [name,arg]=act.split(/:(.*)/s),s=party.state;if(name!=='drop'&&name!=='forget')armed='';
    if(name==='shut')pick(false);
    else if(name==='to-room')part('.pp-spot').scrollIntoView({behavior:'smooth',block:'center'});
    else if(name==='kind'){find.type=arg;for(const b of part('.pp-kinds').querySelectorAll('button'))b.setAttribute('aria-selected',String(b.dataset.pp==='kind:'+arg));void search();}
    else if(name==='more'){find.count+=36;paintTiles();}
    else if(name==='pick'){const i=rowOf(el.dataset.key);if(!i)return;if(s.open)return void start(i);chosen=chosen&&keyOf(chosen)===keyOf(i)?null:i;party.dress(chosen?picture(chosen):'',chosen?.name||'');paintTiles();if(planning)paintEvenings();h.translate(part('.pp-find'));}
    else if(name==='unpick'){chosen=null;party.dress('','');paintTiles();}
    else if(name==='ballot'){const i=rowOf(el.dataset.key),k=el.dataset.key;if(!i)return;if(voting.has(k))voting.delete(k);else if(voting.size<most())voting.set(k,i);else return toast(t(most()>5?'الحد الأقصى للتصويت 12 خيارا':'الحد الأقصى للتصويت خمسة أفلام'));paintTiles();h.translate(part('.pp-find'));}
    else if(name==='line'){const i=rowOf(el.dataset.key),n=line.findIndex(x=>keyOf(x)===el.dataset.key);if(!i)return;if(n>=0){line=line.filter((_,k)=>k!==n);told();}else if(put([i]))party.room?.note(t('أضيف إلى التالي')+': '+i.name);h.translate(part('.pp-find'));}
    else if(name==='ballot-clear'){voting.clear();paintTiles();}
    else if(name==='vote')void openVote(Number(arg));
    else if(name==='plan'){const n=new Date();planning={name:'',day:n.getHours()<21?0:1,time:21*60};paintEvenings();part('.pp-plan-form input')?.focus();}
    else if(name==='plan-close'){planning=null;paintEvenings();}
    else if(name==='day'||name==='hour'){planning.name=part('.pp-plan-form [name=name]').value;if(name==='day')planning.day=Number(arg);else planning.time=Number(arg)*60;paintEvenings();}
    else if(name==='tell'){const p=plans.find(x=>x.id===arg);if(p)navigator.clipboard.writeText(invite(p)).then(()=>toast(t('نسخت الرسالة')),()=>toast(t('تعذر النسخ'),true));}
    else if(name==='drop'){if(armed!==arg){armed=arg;return paintEvenings();}armed='';plans=plans.filter(p=>p.id!==arg);keep();paintEvenings();}
    else if(name==='forget'){if(armed!=='past'){armed='past';return paintEvenings();}armed='';past=[];keep();paintEvenings();}
    else if(name==='begin')begin(arg);
  }
  const most=()=>party.state.rounds?12:5;
  async function openVote(steps=2){
    const s=party.state,list=[...voting.values()];if(s.busy){toast(t('يوجد تصويت مفتوح. أغلقه أولا'));return {ok:false,error:'A vote is already open. It has to be closed first.'};}
    ballots=new Map([...ballots,...list.filter(i=>i.id!=null).map(i=>[text(i.name,80),i])]);const options=[...new Set(list.map(i=>text(i.name,80)))];
    try{const r=await party.say(s.rounds?{op:'openRounds',options,steps}:{op:'openVote',options});if(r?.error)return {ok:false,error:r.error};voting.clear();paintTiles();pick(false);return {ok:true,started:options};}catch{toast(t('تعذر تحديث الغرفة'),true);return {ok:false,error:'The room did not answer.'};}
  }
  /** What the assistant does in the room. `items` are titles of the library, `names` plain words. */
  async function act(what,items=[],names=[]){
    const s=party.state,choices=()=>[...voting.values()].map(i=>i.name);if(!s.open)return {ok:false,error:'No watch party is open. The page party opens one.'};
    if(what==='next_play')return await take(0)?{ok:true}:{ok:false,error:'Nothing waits after this film.'};
    if(what==='next_add'){if(!items.length)return {ok:false,error:'Give the refs of the titles in "text", such as 1,3. Use find first.'};put(items);return {ok:true,after_this_film:line.map(i=>i.name)};}
    if(what==='next_vote'&&!s.busy){if(!s.rounds)return {ok:false,error:'The server of this room does not know votes on an order yet.'};if(line.length<2)return {ok:false,error:'Fewer than two titles wait after this film.'};await party.say({op:'openOrder'});return {ok:true,voting_on:line.map(i=>i.name)};}
    if(s.busy)return {ok:false,error:'A vote is already open in the room. It has to be closed first.'};
    if(what==='vote_start')return voting.size<2?{ok:false,error:'A vote needs at least two choices.',choices:choices()}:openVote();
    const rows=[...items,...names.map(n=>({id:null,type:'movie',profile:'',name:text(n,80)}))],full=[];if(!rows.length)return {ok:false,error:'Give the refs of the titles in "text", such as 1,3, or plain names split by |.'};
    for(const i of rows){const same=[...voting].find(([,x])=>text(x.name,80)===text(i.name,80))?.[0];if(what==='vote_remove')voting.delete(same);else if(!same){if(voting.size<most())voting.set(i.id==null?'name|'+i.name:keyOf(i),i);else full.push(i.name);}}
    pick(true,true);paintTiles();return {ok:full.length<rows.length,choices:choices(),...(full.length?{not_added:full,note:`A vote has ${most()} choices at most.`}:{}),...(voting.size<2?{note:'At least two choices are needed.'}:{})};
  }
  async function begin(id){
    const p=plans.find(x=>x.id===id);if(!p)return;if(!root())await h.open();
    if(p.film&&!party.state.open){const all=await h.getCatalog(p.film.type,'',p.film.profile).catch(()=>[]),i=all.find(x=>String(x.id)===p.film.id);chosen=i?{...i,type:p.film.type,profile:p.film.profile}:null;party.dress(chosen?picture(chosen):'',chosen?.name||p.name);paintTiles();}
    part('.pp-spot')?.scrollIntoView({behavior:'smooth',block:'center'});
  }
  document.addEventListener('click',ev=>{const b=ev.target.closest?.(':is(#partyPage,#partySheet) [data-pp]');if(b)press(b.dataset.pp,b);});
  let wait;document.addEventListener('input',ev=>{if(ev.target.id!=='ppQuery')return;find.query=ev.target.value;clearTimeout(wait);wait=setTimeout(search,220);});
  document.addEventListener('change',ev=>{if(planning&&ev.target.matches?.('.pp-plan-form [name=time]')){const [a,b]=ev.target.value.split(':').map(Number);if(Number.isFinite(a+b)){planning.time=a*60+b;for(const x of root().querySelectorAll('.pp-hours button'))x.setAttribute('aria-checked',String(x.dataset.pp==='hour:'+a&&!b));}}});
  document.addEventListener('submit',ev=>{const f=ev.target.closest?.('[data-pp-form=plan]');if(!f)return;ev.preventDefault();
    const at=day(planning.day);at.setMinutes(planning.time);if(at<Date.now())return toast(t('مضى هذا الموعد. اختر وقتا لاحقا'),true);
    plans=cleanPlans([...plans.filter(p=>p.at>Date.now()-86400000),{id:globalThis.crypto?.randomUUID?.()||'p'+Date.now(),at:at.getTime(),name:f.elements.name.value,film:chosen&&{...chosen}}]);planning=null;keep();paintEvenings();toast(t('حفظ الموعد بنجاح'));});
  document.addEventListener('error',ev=>{if(ev.target.tagName==='IMG'&&ev.target.closest?.(':is(#partyPage,#partySheet)'))ev.target.remove();},true);
  party.connect({now:h.now,toggle:h.toggle,seek:h.seek,home:h.home,player:h.full,tracks:h.tracks&&(()=>{const all=h.tracks();return {...all,groups:all.groups.map(g=>({...g,set(id){
    // Another source may open the large player for a moment: the film stays in the room.
    const keep=setInterval(()=>theatre&&h.small(),40);setTimeout(()=>clearInterval(keep),6000);g.set(id);}}))};}),away:()=>!theatre||h.covered(),pick:wanted=>{pick(true);if(typeof wanted==='string'&&wanted){const q=part('#ppQuery');if(q){q.value=wanted;q.dispatchEvent(new Event('input',{bubbles:true}));}}},vote:()=>pick(true,true),
    next:{get list(){return line.map(i=>i.name);},play:n=>void take(n),move(n,to){line=moved(line,n,to);told();},drop(n){line=line.filter((_,k)=>k!==n);told();},add:()=>pick(true),
      get saved(){return h.lists().filter(p=>p.rows.length).map(p=>({name:p.name,count:p.rows.length,go:()=>put(p.rows)}));}},show(){void h.open();},place:()=>plans.find(p=>Math.abs(p.at-Date.now())<3*3600000)?.name||(h.lang()==='en'?when(Date.now(),{weekday:'long'})+' '+t('سهرة').toLowerCase():t('سهرة')+' '+when(Date.now(),{weekday:'long'})).replace(/^يوم /,'')});
  party.on(changed);
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&sheet?.classList.contains('is-up')){ev.preventDefault();ev.stopImmediatePropagation();pick(false);}},true);
  setInterval(()=>{const p=duePlan(plans,Date.now());if(!p)return;p.told=true;keep();h.remind({name:p.name||t('سهرة'),when:when(p.at,{hour:'numeric',minute:'2-digit'}),open:()=>begin(p.id)});},20000);
  return {render,act,
    /** The film is over. True when the line of the evening goes on; `more` plays the next episode of a show that came from it. */
    over(more){if(!party.state.open||!line.length)return false;if(running?.type==='series'&&more())return true;void take(0);return true;},
    get told(){const s=party.state;return s.open?{party:{after_this_film:line.slice(0,10).map(i=>i.name),vote_choices:[...voting.values()].map(i=>i.name),vote_open:s.busy}}:null;},
    leave(){if(theatre)exit();shown=false;party.place(null);},get plans(){return plans;}};
}
