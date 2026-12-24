// The sports section and the choice of what to follow (the same list in the control centre). The server brings the matches;
// this file sorts them into the day, the week and the month of the person, and keeps the scores moving while they look.
const DAY=864e5,two=n=>String(n).padStart(2,'0');
export const dayKey=ms=>{const d=new Date(ms);return `${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}`;};
export const dayStart=(ms,add=0)=>{const d=new Date(ms);return new Date(d.getFullYear(),d.getMonth(),d.getDate()+add).getTime();};
/** Days in order, each with its matches. */
export function byDay(matches){const map=new Map();for(const m of matches){const k=dayKey(m.start);if(!map.has(k))map.set(k,[]);map.get(k).push(m);}return [...map].sort((a,b)=>a[0]<b[0]?-1:1);}
/** The matches of one day under their competitions, in the order the person's list has them; what is on now goes first. */
export function byLeague(matches,order){
  const map=new Map();for(const m of matches){if(!map.has(m.league))map.set(m.league,[]);map.get(m.league).push(m);}const place=id=>{const i=order.indexOf(id);return i<0?1e4:i;};
  return [...map].sort((a,b)=>place(a[0])-place(b[0]));
}
/** Six weeks at most, from the first day of the week of today (Saturday for Arabic, Monday elsewhere). */
export function monthGrid(now,matches,first=6){
  const count=new Map(byDay(matches)),today=dayStart(now),back=(new Date(today).getDay()-first+7)%7,cells=[];
  for(let i=-back;cells.length<35||cells.length%7;i++){const at=dayStart(today,i),k=dayKey(at);cells.push({key:k,at,past:i<0,beyond:i>31,today:i===0,matches:count.get(k)||[]});}
  return cells;
}
export function sportsView({request,label:L,icon,e,toast,lang,openView}){
  let menu=null,data=null,root=null,range='day',picked='',league='',everything=false,timer=0,turn=0,choosing=false,seen=new Map(),drawn='';
  const loc=()=>lang()==='ar'?'ar-EG-u-nu-latn':lang(),fmt=(ms,o)=>new Intl.DateTimeFormat(loc(),o).format(ms),clock=ms=>fmt(ms,{hour:'numeric',minute:'2-digit'}),name=l=>lang()==='ar'?l.name:l.en||l.name,first=()=>lang()==='ar'?6:1;
  const call=(path,body)=>request('/api/sports/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined);
  const dayName=ms=>{const d=Math.round((dayStart(ms)-dayStart(Date.now()))/DAY);return d===0?L('النهارده'):d===1?L('بكرة'):d===-1?L('امبارح'):fmt(ms,{weekday:'long'});};
  const badge=t=>`<span class="sp-badge" data-letter="${e((t.name||'?').replace(/^ال/,'').trim()[0]||'?')}">${t.logo?`<img src="${e(t.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:''}</span>`;
  const who=t=>lang()==='ar'?t.name:t.en||t.name;
  const channel=m=>m.channels.length?`<span class="sp-tv is-sure" title="${e(L('القناة معلنة'))}">${icon('tv')}<b dir="auto">${e(m.channels.join(' · '))}</b></span>`:m.state==='over'||m.state==='off'?'':`<span class="sp-tv">${icon('tv')}${e(L(m.state==='live'?'القناة مش معلنة':'القناة لسه ماتعلنتش'))}</span>`;
  function middle(m){
    const goals=m.score.every(n=>n!=null)?`<b class="sp-score" dir="ltr"><i>${m.score[lang()==='ar'?1:0]}</i><em>-</em><i>${m.score[lang()==='ar'?0:1]}</i></b>`:'';
    if(m.state==='live')return `${goals||`<b class="sp-score">${e(clock(m.start))}</b>`}<small class="sp-now">${m.minute?`<bdi>${m.minute}′</bdi>`:e(/استراحة/.test(m.said)?L('استراحة'):L('مباشر'))}</small>`;
    if(m.state==='over')return `${goals}<small>${e(L('انتهت'))}</small>`;if(m.state==='off')return `<b class="sp-hour">${e(clock(m.start))}</b><small class="is-off">${e(L('اتأجلت أو اتلغت'))}</small>`;
    return m.unsure?`<b class="sp-hour is-open">${e(L('الموعد لسه ماتأكدش'))}</b>`:`<b class="sp-hour">${e(clock(m.start))}</b>`;
  }
  const row=m=>`<li class="sp-match is-${m.state}" data-id="${e(m.id)}">${m.home&&m.away?`<span class="sp-side">${badge(m.home)}<strong dir="auto">${e(who(m.home))}</strong></span><span class="sp-mid">${middle(m)}</span><span class="sp-side is-away">${badge(m.away)}<strong dir="auto">${e(who(m.away))}</strong></span>`:`<span class="sp-side is-event"><strong dir="auto">${e(m.title||'')}</strong></span><span class="sp-mid">${middle(m)}</span><span></span>`}<span class="sp-foot">${channel(m)}${m.ground?`<span class="sp-ground" dir="auto">${e(m.ground)}</span>`:''}</span></li>`;
  const order=()=>(menu?.leagues||[]).map(l=>l.id),info=id=>data?.leagues?.[id]||menu?.leagues?.find(l=>l.id===id)||{name:id};
  const dayBlock=list=>byLeague(list,order()).map(([id,ms])=>`<section class="sp-league"><h3>${e(name(info(id)))}<small>${e(info(id).country||'')}</small></h3><ul>${ms.map(row).join('')}</ul></section>`).join('');
  const empty=(title,text,button='')=>`<div class="sp-empty">${icon('ball')}<h2>${e(title)}</h2><p>${e(text)}</p>${button}</div>`;
  const shown=()=>(data?.matches||[]).filter(m=>!league||m.league===league);
  function body(){
    const all=shown(),now=Date.now();
    if(!data?.matches.length&&data?.busy)return empty(L('بيجمع مباريات الشهر'),L('أول مرة بتاخد دقيقة أو اتنين، وبعدها القائمة بتتجدد لوحدها.'));
    if(!data?.matches.length)return empty(L('مفيش مباريات للي بتتابعه'),data?.trouble?L('مواقع المباريات مش بترد دلوقتي. هيجرّب تاني لوحده.'):L('ضيف بطولات تانية من اهتماماتك.'),`<button type="button" class="btn btn-primary" data-sp="choose">${e(L('اهتماماتي الرياضية'))}</button>`);
    if(range==='day'){
      const list=all.filter(m=>m.state==='live'||dayKey(m.start)===dayKey(now)),next=all.find(m=>m.start>now&&dayKey(m.start)!==dayKey(now)),live=list.filter(m=>m.state==='live'),rest=list.filter(m=>m.state!=='live');
      return (live.length?`<section class="sp-live"><h2><i></i>${e(L('شغالة دلوقتي'))}</h2><ul>${live.map(m=>row(m).replace('<span class="sp-foot">',`<span class="sp-foot"><span class="sp-of">${e(name(info(m.league)))}</span>`)).join('')}</ul></section>`:'')+(rest.length?`<div class="sp-day">${dayBlock(rest)}</div>`:live.length?'':empty(L('مفيش مباريات النهارده'),next?`${L('أقرب مباراة')}: ${dayName(next.start)} ${clock(next.start)}`:''));
    }
    if(range==='week'){const end=dayStart(now,7),days=byDay(all.filter(m=>m.start>=dayStart(now)&&m.start<end));return days.map(([k,list])=>`<section class="sp-day" id="sp-${k}"><h2>${e(dayName(list[0].start))}<small>${e(fmt(list[0].start,{day:'numeric',month:'long'}))}</small></h2>${dayBlock(list)}</section>`).join('')||empty(L('مفيش مباريات الأسبوع ده'),'');}
    const cells=monthGrid(now,all,first()),want=cells.find(c=>c.key===picked&&!c.past)||cells.find(c=>!c.past&&c.matches.length)||cells.find(c=>c.today);picked=want.key;
    return `<div class="sp-month" role="grid" aria-label="${e(L('الشهر'))}">${cells.slice(0,7).map(c=>`<span class="sp-wd">${e(fmt(c.at,{weekday:'short'}))}</span>`).join('')}${cells.map(c=>`<button type="button" data-sp="date" data-key="${c.key}" ${c.past||c.beyond?'disabled':''} aria-pressed="${c.key===picked}" class="${c.today?'is-today':''} ${c.matches.length?'has':''}"><b>${new Date(c.at).getDate()}</b>${c.matches.length&&!c.past?`<small>${c.matches.length} ${e(L('مباراة'))}</small><span class="sp-dots">${[...new Map(c.matches.flatMap(m=>[m.home,m.away]).filter(t=>t?.logo).map(t=>[t.logo,t])).values()].slice(0,4).map(badge).join('')}</span>`:''}</button>`).join('')}</div>
      <section class="sp-day"><h2>${e(dayName(want.at))}<small>${e(fmt(want.at,{day:'numeric',month:'long'}))}</small></h2>${want.matches.length?dayBlock(want.matches):`<p class="sp-none">${e(L('مفيش مباريات في اليوم ده'))}</p>`}</section>`;
  }
  function chips(){const n=new Map();for(const m of data?.matches||[])n.set(m.league,(n.get(m.league)||0)+1);if(n.size<2)return '';return `<button type="button" data-sp="league" data-id="" aria-pressed="${!league}">${e(L('الكل'))}</button>`+[...n].sort((a,b)=>order().indexOf(a[0])-order().indexOf(b[0])).map(([id])=>`<button type="button" data-sp="league" data-id="${e(id)}" aria-pressed="${league===id}">${e(name(info(id)))}</button>`).join('');}
  function said(){if(!data)return '';if(data.trouble&&!data.busy)return L('مواقع المباريات مش بترد دلوقتي. هيجرّب تاني لوحده.');if(data.busy)return L('بيحدّث المباريات…');return data.at?`${L('آخر تحديث')} ${clock(data.at)}`:'';}
  function draw(){
    if(!root?.isConnected)return;const box=root.querySelector('.sp-body');if(!box)return;
    for(const b of root.querySelectorAll('[data-sp=range]'))b.setAttribute('aria-pressed',b.dataset.id===range);root.querySelector('[data-sp=all]').checked=everything;root.querySelector('.sp-said').textContent=said();
    const c=chips(),strip=root.querySelector('.sp-chips');if(strip.dataset.was!==c){strip.dataset.was=c;strip.innerHTML=c;}
    const html=body();if(html===drawn)return;drawn=html;const at=scrollY,focus=box.contains(document.activeElement)?document.activeElement.dataset.key:'';box.innerHTML=html;if(focus)box.querySelector(`[data-key="${focus}"]`)?.focus();scrollTo(0,at);
    // A goal is felt: the number that changed lights up once.
    const next=new Map();for(const m of data?.matches||[]){const s=m.score.join('-');next.set(m.id,s);if(m.state==='live'&&seen.has(m.id)&&seen.get(m.id)!==s&&!seen.get(m.id).startsWith('-'))box.querySelector(`[data-id="${CSS.escape(m.id)}"]`)?.classList.add('is-goal');}seen=next;
  }
  async function load(now=turn){const got=await call('matches'+(everything?'?all=1':''));if(now!==turn)return;data=got;draw();}
  function beat(ms){clearTimeout(timer);const mine=turn;timer=setTimeout(async()=>{
    if(mine!==turn||!root?.isConnected)return;let wait=30000;
    if(!document.hidden)try{if(data?.busy||!data?.matches.length)wait=6000;const live=await call('live');if(mine!==turn)return;if(live.hot||live.busy||data?.busy||live.at!==data?.at)await load(mine);if(!live.hot&&!live.busy)wait=60000;}catch{wait=60000;}
    if(mine===turn)beat(wait);},ms);}
  const head=()=>`<div class="sp-head"><div><h1 class="sp-title">${e(L('الرياضة'))}</h1><p class="sp-said" role="status"></p></div>
    <div class="sp-range" role="group" aria-label="${e(L('المدة'))}">${[['day','اليوم'],['week','الأسبوع'],['month','الشهر']].map(([id,t])=>`<button type="button" data-sp="range" data-id="${id}">${e(L(t))}</button>`).join('')}</div>
    <label class="sp-all"><input type="checkbox" class="studio-switch" data-sp="all"><span>${e(L('كل البطولات'))}</span></label>
    <button type="button" class="btn btn-secondary" data-sp="choose">${icon('sliders')}${e(L('اهتماماتي الرياضية'))}</button></div>`;
  async function open(target){
    const mine=++turn;clearTimeout(timer);root=target;league='';drawn='';data=null;choosing=false;
    root.innerHTML=`<div class="sp-view">${head()}<div class="sp-chips"></div><div class="sp-body" aria-busy="true"><p class="sp-none">${e(L('جاري التحميل…'))}</p></div></div>`;wire(root.querySelector('.sp-view'));
    try{menu=await call('menu');if(mine!==turn)return;if(!menu.mine.picked)return choose();await load(mine);beat(2500);}
    catch(err){if(mine===turn)root.querySelector('.sp-body').innerHTML=empty(L('تعذّر تحميل المباريات'),err.message,`<button type="button" class="btn btn-primary" data-sp="again">${e(L('جرّب تاني'))}</button>`);}
  }
  function choose(){
    const mine=++turn;clearTimeout(timer);choosing=true;const box=root.querySelector('.sp-view');box.innerHTML=`<div class="sp-head"><div><h1>${e(L('اهتماماتي الرياضية'))}</h1><p>${e(L('اختار اللي بتحب تتابعه. القائمة فيها البطولات الشغالة أو اللي هتبدأ خلال شهر، وبتتجدد لوحدها.'))}</p></div><button type="button" class="btn btn-primary" data-sp="done">${e(L('ورّيني المباريات'))}</button></div><div class="sp-picker"></div>`;
    picker(box.querySelector('.sp-picker'),()=>mine===turn);
  }
  function wire(view){
    // A crest that does not load leaves the first letter of the team.
    view.addEventListener('error',ev=>{if(ev.target.tagName==='IMG')ev.target.remove();},true);
    view.addEventListener('change',ev=>{if(ev.target.dataset.sp==='all'){everything=ev.target.checked;league='';load().catch(err=>toast(err.message));}});
    view.addEventListener('click',ev=>{const b=ev.target.closest('button[data-sp]');if(!b)return;const w=b.dataset.sp;
      if(w==='range'){range=b.dataset.id;draw();}else if(w==='league'){league=b.dataset.id;draw();}else if(w==='date'){picked=b.dataset.key;draw();}
      else if(w==='choose')choose();else if(w==='again')open(root);else if(w==='done'){(menu?.mine.picked?Promise.resolve():call('interests',{leagues:menu?.mine.leagues||[]})).then(()=>open(root)).catch(err=>toast(err.message));}});
  }
  /** The list of competitions: sport, then part of the world, then country. Each tick is kept at once. */
  async function picker(box,alive=()=>box.isConnected){
    let find='',sport='',last='';const opened=new Set(),fold=s=>String(s||'').normalize('NFKD').replace(/[\u064b-\u065f\u0300-\u036f]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase(),SPORTS={football:'كرة القدم',basketball:'كرة السلة',handball:'كرة اليد',volleyball:'الكرة الطايرة',tennis:'تنس',race:'سباقات',fight:'فنون قتالية'};
    box.innerHTML=`<div class="sp-find"><label class="sp-search">${icon('search')}<input class="sp-in" type="search" placeholder="${e(L('دوّر على بطولة أو بلد أو فريق'))}" aria-label="${e(L('دوّر على بطولة أو بلد أو فريق'))}"></label><div class="sp-chips"></div></div><p class="sp-said" role="status"></p><div class="sp-list"></div>`;
    const put=()=>{
      const has=new Set(menu.mine.leagues),teams=new Set(menu.mine.teams),q=fold(find).trim(),hit=l=>(!sport||l.sport===sport)&&(!q||[l.name,l.en,l.country].some(x=>fold(x).includes(q))),kinds=[...new Set(menu.leagues.map(l=>l.sport))];
      const chosen=menu.leagues.filter(l=>has.has(l.id)).length;box.querySelector('.sp-said').textContent=menu.busy?`${L('بيجمع البطولات')} ${menu.progress}%`:`${L('بتتابع')} ${chosen} ${L('بطولة')}${teams.size?` · ${teams.size} ${L('فريق')}`:''}`;
      const chipsHtml=kinds.length>1?[['','الكل'],...kinds.map(k=>[k,SPORTS[k]||k])].map(([k,t])=>`<button type="button" data-kind="${k}" aria-pressed="${k===sport}">${e(L(t))}</button>`).join(''):'';box.querySelector('.sp-chips').innerHTML=chipsHtml;
      const found=menu.teams.filter(t=>teams.has(t.name)||q.length>1&&fold(t.name).includes(q)).sort((a,b)=>teams.has(b.name)-teams.has(a.name)||fold(b.name).startsWith(q)-fold(a.name).startsWith(q)||a.name.length-b.name.length).slice(0,24);
      const html=(found.length?`<section class="sp-group"><h3>${e(L('الفرق'))}</h3><div class="sp-teams">${found.map(t=>`<label class="sp-team"><input type="checkbox" data-team="${e(t.name)}" ${teams.has(t.name)?'checked':''}>${badge(t)}<span dir="auto">${e(t.name)}</span></label>`).join('')}</div></section>`:'')+menu.groups.map(g=>{
        const list=menu.leagues.filter(l=>l.group===g.id&&hit(l));if(!list.length)return '';const lands=[...new Set(list.map(l=>l.country))];
        return `<section class="sp-group"><h3>${e(L(g.name))}</h3><div class="sp-lands">${lands.map(land=>{const mine=list.filter(l=>l.country===land),on=mine.filter(l=>has.has(l.id)).length;return `<fieldset><legend><label><input type="checkbox" data-land="${e(g.id+'|'+land)}" ${on===mine.length?'checked':''} ${on&&on<mine.length?'data-some':''}><strong>${e(L(land))}</strong></label></legend>${mine.map(l=>`<label class="sp-pick"><input type="checkbox" data-league="${e(l.id)}" ${has.has(l.id)?'checked':''}><span dir="auto">${e(name(l))}</span><small>${l.live?`<em>${e(L('شغالة دلوقتي'))}</em>`:l.count?`${l.count} ${e(L('مباراة'))} · ${e(dayKey(l.next)===dayKey(Date.now())?L('النهارده'):fmt(l.next,{day:'numeric',month:'short'}))}`:e(L('مفيش مباريات الشهر ده'))}</small></label>`).join('')}</fieldset>`;}).join('')}</div></section>`;}).join('')||`<p class="sp-none">${e(menu.busy?L('أول مرة بتاخد دقيقة أو اتنين، وبعدها القائمة بتتجدد لوحدها.'):L('مفيش نتيجة بالاسم ده'))}</p>`;
      if(html===last)return;last=html;const list=box.querySelector('.sp-list'),f=list.contains(document.activeElement)?document.activeElement.dataset:null,key=f&&Object.entries(f)[0];list.innerHTML=html;
      list.querySelectorAll('[data-some]').forEach(x=>x.indeterminate=true);if(key)list.querySelector(`[data-${key[0]}="${CSS.escape(key[1])}"]`)?.focus({preventScroll:true});
    };
    const watch=async()=>{if(!alive()||!box.isConnected)return;try{const was=menu?.mine;menu=await call('menu');if(was&&saving)menu.mine=was;put();}catch{}if(alive()&&box.isConnected)setTimeout(watch,menu?.busy?4000:60000);};
    let saving=0;const keep=()=>{const n=++saving;put();call('interests',{leagues:menu.mine.leagues,teams:menu.mine.teams}).then(m=>{if(n===saving){saving=0;menu.mine=m;}}).catch(err=>{saving=0;toast(err.message);});};
    box.addEventListener('error',ev=>{if(ev.target.tagName==='IMG')ev.target.remove();},true);
    box.addEventListener('input',ev=>{if(ev.target.type==='search'){find=ev.target.value;put();}});
    box.addEventListener('click',ev=>{const b=ev.target.closest('[data-kind]');if(b){sport=b.dataset.kind;put();}});
    box.addEventListener('change',ev=>{const x=ev.target,set=(list,ids,on)=>on?[...new Set([...list,...ids])]:list.filter(i=>!ids.includes(i));if(!menu)return;
      if(x.dataset.league)menu.mine.leagues=set(menu.mine.leagues,[x.dataset.league],x.checked);else if(x.dataset.team)menu.mine.teams=set(menu.mine.teams,[x.dataset.team],x.checked);
      else if(x.dataset.land){const [g,land]=x.dataset.land.split('|');menu.mine.leagues=set(menu.mine.leagues,menu.leagues.filter(l=>l.group===g&&l.country===land&&(!sport||l.sport===sport)).map(l=>l.id),x.checked);}else return;keep();});
    if(menu)put();await watch();
  }
  return {open,
    section:()=>`<section class="studio-section" id="azureSports"><div class="studio-section-head"><span class="studio-section-icon">${icon('ball')}</span><div><h2>${e(L('اهتماماتي الرياضية'))}</h2><p>${e(L('اختار اللي بتحب تتابعه. القائمة فيها البطولات الشغالة أو اللي هتبدأ خلال شهر، وبتتجدد لوحدها.'))}</p></div></div><div class="sp-picker"></div></section>`,
    /** In the control centre the list is asked for only when the person gets to it. */
    mount(section){const box=section?.querySelector('.sp-picker');if(!box)return;const eye=new IntersectionObserver(seen=>{if(seen.some(x=>x.isIntersecting)){eye.disconnect();picker(box);}},{rootMargin:'200px'});eye.observe(section);}};
}
