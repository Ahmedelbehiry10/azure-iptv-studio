// The sports section and the choice of what to follow (the same list in the control centre). The server brings the matches;
// this file sorts them into the day, the week and the month of the person, and keeps the scores moving while they look.
import {sortChannels,channelsFor,firstChoice,nameHas,readChannel} from './sports-channels.js';
import {sportsStage} from './sports-stage.js';
import {sportsTablesView,roundName,groupName,noteName} from './sports-tables-view.js';
import {crestFlight,matchSheet} from './sports-match.js';
import {matchPoster} from './match-poster.js';
import {matchAlerts} from './match-alert.js';
import {askedFor,plainWords,wantedWords,fill,findTable,tableText,treeText} from './sports-ask.js';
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
export function sportsView({request,label:L,icon,e,toast,lang,profiles=()=>[],liveOf,playChannel,openView=()=>{},onPage=()=>false,leavePlayer=()=>false}){
  let menu=null,data=null,root=null,range='day',picked='',league='',everything=false,timer=0,turn=0,choosing=false,seen=new Map(),drawn='',today='',own=new Map(),lists=[],loadedOwn=false,kb=null,ownJob=null,stage=null,trail=[],landOn='';const flight=crestFlight();const LIKED='azure.sports.quality';
  const loc=()=>lang()==='ar'?'ar-EG-u-nu-latn':lang(),fmt=(ms,o)=>new Intl.DateTimeFormat(loc(),o).format(ms),clock=ms=>fmt(ms,{hour:'numeric',minute:'2-digit'}),name=l=>lang()==='ar'?l.name:l.en||l.name,first=()=>lang()==='ar'?6:1;
  const call=(path,body)=>request('/api/sports/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined);
  const dayName=ms=>{const d=Math.round((dayStart(ms)-dayStart(Date.now()))/DAY);return d===0?L('اليوم'):d===1?L('غدا'):d===-1?L('أمس'):fmt(ms,{weekday:'long'});};
  const badge=t=>`<span class="sp-badge" data-letter="${e((t.name||'?').replace(/^ال/,'').trim()[0]||'?')}">${t.logo?`<img src="${e(t.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:''}</span>`;
  const who=t=>lang()==='ar'?t.name:t.en||t.name;
  const find=f=>{const l=lists.find(l=>l.profile===f.profile);return l?.items.find(i=>String(i.id)===f.id)||l?.items.find(i=>i.name===f.name)||null;},liked=()=>{try{return localStorage.getItem(LIKED)||'';}catch{return '';}};
  const tvOf=m=>m.state==='over'||m.state==='off'?[]:channelsFor(m,own,{fixes:(data||kb)?.fixes,seen:(data||kb)?.seen,find});
  /** The channel beside a match: a button when the person has it, words when they do not. */
  function channel(m){
    const list=tvOf(m);if(!list.length)return plain(m);if(!loadedOwn)return m.channels.length?plain(m):`<span class="sp-tv">${icon('tv')}${e(L('متوقعة'))}: <b dir="auto">${e(list[0].name)}</b></span>`;
    return list.map((c,i)=>{const at=`data-id="${e(m.id)}" data-n="${i}"`,said=c.sure?'':`<small>${e(L(c.fixed?'اختيارك':'متوقعة'))}</small>`;
      if(c.group)return `<span class="sp-play ${c.sure||c.fixed?'is-sure':''}"><button type="button" data-sp="play" ${at} aria-label="${e(L('تشغيل'))} ${e(c.group.name)}">${icon('play')}<b dir="auto">${e(c.sure&&!c.fixed?c.name:c.group.name)}</b>${said}</button><button type="button" data-sp="tv" ${at} aria-label="${e(L('الجودات والقنوات'))}">${icon('chevrondown')}</button></span>`;
      if(c.choices.length)return `<span class="sp-play"><button type="button" data-sp="tv" ${at}>${icon('tv')}<b dir="auto">${e(c.name)}</b>${said||`<small>${e(L('اختر الرقم'))}</small>`}${icon('chevrondown')}</button></span>`;
      return `<span class="sp-tv ${c.sure?'is-sure':''}">${icon('tv')}${c.sure?'':e(L('متوقعة'))+': '}<b dir="auto">${e(c.name)}</b></span><button type="button" class="sp-link" data-sp="tv" ${at}>${e(L('ليست ضمن قنواتك؟ اختر بنفسك'))}</button>`;}).join('');
  }
  /** The bell of a match that has not begun. */
  const bell=m=>m.state!=='soon'?'':`<button type="button" class="sp-bell" data-sp="bell" data-id="${e(m.id)}" aria-pressed="${Boolean(m.bell)}">${icon('bell')}<span>${e(L(m.bell?'سأذكرك':'تذكير'))}</span></button>`,foot=m=>channel(m)+bell(m),
    more=m=>m.home&&m.away?`<button type="button" class="sp-bell" data-sp="match" data-id="${e(m.id)}">${icon('ball')}<span>${e(L('التفاصيل والترتيب'))}</span></button>`:'';
  async function remind(m,on){
    const r=await call('remind',{id:m.id,on});if(menu)menu.remind=r;for(const box of [data,kb])for(const x of box?.matches||[])if(x.id===m.id)x.bell=on;draw();void window.novaDesktop?.matches?.('plan');
    return on?m.unsure?L('سأذكرك عند تأكيد الموعد.'):fill(L('سأذكرك قبل المباراة بـ {n} دقيقة.'),{n:r.before}):L('لن أذكرك بهذه المباراة.');
  }
  /** The standings are of what the person follows, or of every competition when the switch is on. */
  const tables=sportsTablesView({call,L,icon,e,lang,badge,who,name:l=>name(l),fmt,clock,toast,redraw:()=>draw(),matches:()=>data?.matches||[],every:()=>(menu?.leagues||[]).filter(l=>l.table),arrive:els=>flight.to(els),
    leagues:()=>{const all=(menu?.leagues||[]).filter(l=>l.table),near=new Set(everything?[]:(data?.matches||[]).map(m=>m.league));return everything?all:all.filter(l=>menu.mine.leagues.includes(l.id)||near.has(l.id));},
    // A chosen club belongs to its own country's league, and to every cup of more than one country.
    followed:id=>{const land=info(id).country,lands=new Set((menu?.teams||[]).map(t=>t.land)),names=(menu?.mine.teams||[]).map(x=>x.split('~')).filter(([,at])=>!at||at===land||!lands.has(land)).map(x=>x[0]);return r=>names.includes(r.name);}});
  const hasTable=id=>Boolean(menu?.leagues.find(l=>l.id===id)?.table);
  const sheet=matchSheet({e,L,icon,lang,badge,who,middle:m=>middle(m),foot,leagueName:id=>name(info(id)),when:m=>`${dayName(m.start)} ${fmt(m.start,{day:'numeric',month:'long'})}`,tables,count:id=>(data?.matches||[]).filter(m=>m.league===id).length});
  /** The ways inside the section: every step remembers where it left from, and the button at the bottom goes back there. */
  const here=(b)=>({range,league,picked,everything,y:scrollY,tables:tables.state(),match:b?.closest('[data-id]')?.dataset.id||''}),box=()=>root?.querySelector('.sp-body');
  function go(b,change,only){
    trail=[...trail,here(b)].slice(-12);flight.from(b?.closest('.sp-match,.sp-sheet')||(range==='table'?tables.crests():null),only);sheet.close();change();enter();
  }
  function enter(y){
    drawn='';draw();if(y!==undefined)scrollTo({top:y,behavior:'instant'});
    if(landOn&&range!=='table'){const li=box()?.querySelector(`.sp-match[data-id="${CSS.escape(landOn)}"]`);if(li){if(y===undefined)li.scrollIntoView({block:'center',behavior:'instant'});li.classList.add('is-arrived');flight.to([...li.querySelectorAll('.sp-side .sp-badge')]);}}
    landOn='';if(document.documentElement.dataset.motion!=='off'&&!matchMedia('(prefers-reduced-motion:reduce)').matches)box()?.animate([{opacity:0},{opacity:1}],{duration:360,easing:'ease-out'});
    if(range==='table')beat(200);
  }
  function back(){const s=trail.pop();if(!s)return false;if(range==='table')flight.from(tables.crests());sheet.close();({range,league,picked}=s);tables.restore(s.tables);landOn=s.match;enter(s.y);return true;}
  const toTable=(b,m,o)=>go(b,()=>{range='table';tables.goto(m,o);},o.n);
  /** The matches of one competition: the week when it plays within it, or the first day of the month that has some. */
  function toMatches(b,id,match=''){
    const list=(data?.matches||[]).filter(m=>m.league===id),m=list.find(m=>m.id===match)||list.find(m=>m.state==='live')||list.find(m=>m.state==='soon')||list.at(-1);if(!m)return false;
    go(b,()=>{league=id;range=m.start>=dayStart(Date.now())&&m.start<dayStart(Date.now(),7)?'week':m.state==='live'?'day':'month';if(range==='month')picked=dayKey(m.start);landOn=m.id;});return true;
  }
  const show=m=>{if(!m?.home||!m.away||!root?.isConnected)return;sheet.open(m,id=>matchOf(id),root.querySelector('.sp-view'));void tables.need([m.league].filter(hasTable));};
  /** The person's live channels, read again after a while or when the subscriptions changed. */
  function ownReady(){
    const ids=profiles().map(p=>p.id).sort().join('|');if(ownJob&&ownJob.ids===ids&&Date.now()-ownJob.at<6e5)return ownJob.job;
    const mine=ownJob={ids,at:Date.now()};mine.job=(async()=>{const got=await Promise.allSettled(profiles().map(p=>liveOf(p.id)));if(ownJob!==mine)return;lists=got.filter(x=>x.status==='fulfilled').map(x=>x.value);own=sortChannels(lists);loadedOwn=lists.length>0;if(!loadedOwn)ownJob=null;})();return mine.job;
  }
  async function loadOwn(mine){await ownReady();if(mine===turn)draw();}
  const start=(o,keep)=>{if(keep)try{localStorage.setItem(LIKED,o.quality);}catch{}return Promise.resolve(playChannel(o.profile,o.item)).catch(err=>toast(err.message));};
  async function correct(key,channel){const fixes=await call('fix',{key,channel});for(const box of [data,kb])if(box)box.fixes=fixes;draw();}
  /** Every quality of the channel, the other channels it may be on, and a way to say which one it really is. */
  function tvMenu(m,n){
    const c=tvOf(m)[n];if(!c)return;const from=document.activeElement,box=Object.assign(document.createElement('dialog'),{className:'sp-dialog'}),many=profiles().length>1,named=id=>profiles().find(p=>p.id===id)?.name||'',groups=c.group?[c.group]:c.choices;let shownRows=[];
    // Two copies of one quality are told apart by a number.
    const labelled=(g,o)=>{const same=g.options.filter(x=>x.profile===o.profile&&x.quality===o.quality),q=o.quality||L('تشغيل');return same.length>1?`${q} ${same.indexOf(o)+1}`:q;};
    const buttons=g=>{const best=firstChoice(g.options,c.fixed?g.options[0].quality:liked()),one=o=>{shownRows.push({o,g});return `<button type="button" data-row="${shownRows.length-1}" ${o===best?'class="is-first"':''} title="${e(o.item.name)}">${icon('play')}<bdi>${e(labelled(g,o))}</bdi></button>`;};
      // With several subscriptions each has its own row under its name.
      return [...new Set(g.options.map(o=>o.profile))].map(id=>`${many?`<p class="sp-from"><bdi>${e(named(id))}</bdi></p>`:''}<div>${g.options.filter(o=>o.profile===id).map(one).join('')}</div>`).join('');};
    box.setAttribute('aria-labelledby','spTvTitle');box.innerHTML=`<header><div><h2 id="spTvTitle" dir="auto">${e(m.home?`${who(m.home)} - ${who(m.away)}`:m.title)}</h2><p>${e(c.fixed?L('هذه القناة من اختيارك.'):c.sure?`${L('القناة المعلنة')}: ${c.name}`:L('لم تعلن القناة بعد. هذه القنوات تنقل هذه البطولة عادة.'))}</p></div><button type="button" class="icon-btn" data-row="close" aria-label="${e(L('إغلاق'))}">×</button></header>
      <div class="sp-options">${groups.map(g=>`<section><h3><bdi>${e(g.name)}</bdi></h3>${buttons(g)}</section>`).join('')||`<p class="sp-none">${e(L('هذه القناة غير ظاهرة في اشتراكك. إذا كانت لديك باسم آخر فاخترها من هنا.'))}</p>`}</div>
      <section class="sp-own"><h3>${e(L('ليست هذه القناة؟ اختر بنفسك'))}</h3><p>${e(L(c.fix.startsWith('tv:')?'سيحفظ اختيارك لكل مباراة على هذه القناة.':'سيحفظ اختيارك لهذه المباراة.'))}</p><label class="sp-search">${icon('search')}<input class="sp-in" type="search" placeholder="${e(L('ابحث في قنواتك'))}" aria-label="${e(L('ابحث في قنواتك'))}"></label><div class="sp-hits"></div>${c.fixed?`<button type="button" class="btn btn-ghost" data-row="auto">${e(L('عاد الاختيار التلقائي'))}</button>`:''}</section>`;
    const hits=box.querySelector('.sp-hits'),remember=channel=>correct(c.fix,channel),base=shownRows.length;
    box.querySelector('input').addEventListener('input',ev=>{const typed=ev.target.value.trim();shownRows.length=base;hits.innerHTML='';if(!typed)return;const found=lists.flatMap(l=>l.items.map(item=>({profile:l.profile,item,quality:''}))).filter(o=>nameHas(o.item.name,typed)).slice(0,40);hits.innerHTML=found.map(o=>{shownRows.push({o,pick:true});return `<button type="button" data-row="${shownRows.length-1}"><span dir="auto">${e(o.item.name)}</span>${many?`<small dir="auto">${e(named(o.profile))}</small>`:''}</button>`;}).join('')||`<p class="sp-none">${e(L('لا توجد قناة بهذا الاسم'))}</p>`;});
    box.addEventListener('click',async ev=>{if(ev.target===box)return box.close();const b=ev.target.closest('[data-row]');if(!b)return;if(b.dataset.row==='close')return box.close();
      try{if(b.dataset.row==='auto'){await remember(null);return box.close();}const {o,g,pick}=shownRows[Number(b.dataset.row)];
        // A number chosen from the usual channels of a match is also an answer to "which one is it".
        if(pick||!c.group||c.fixed)await remember({profile:o.profile,id:String(o.item.id),name:o.item.name});box.close();await start(o,!pick&&Boolean(g));}catch(err){toast(err.message);}});
    box.addEventListener('close',()=>{box.remove();if(from?.isConnected)from.focus();});document.body.append(box);box.showModal();
  }
  const plain=m=>m.channels.length?`<span class="sp-tv is-sure" title="${e(L('القناة معلنة'))}">${icon('tv')}<b dir="auto">${e(m.channels.join(' '))}</b></span>`:m.state==='over'||m.state==='off'?'':`<span class="sp-tv">${icon('tv')}${e(L(m.state==='live'?'القناة غير معلنة':'لم تعلن القناة بعد'))}</span>`;
  function middle(m){
    const goals=m.score.every(n=>n!=null)?`<b class="sp-score" dir="ltr"><i>${m.score[lang()==='ar'?1:0]}</i><em>-</em><i>${m.score[lang()==='ar'?0:1]}</i></b>`:'';
    if(m.state==='live')return `${goals||`<b class="sp-score">${e(clock(m.start))}</b>`}<small class="sp-now">${m.minute?`<bdi>${m.minute}′</bdi>`:e(/استراحة/.test(m.said)?L('استراحة'):L('مباشر'))}</small>`;
    if(m.state==='over')return `${goals}<small>${e(L('انتهت'))}</small>`;if(m.state==='off')return `<b class="sp-hour">${e(clock(m.start))}</b><small class="is-off">${e(L('تأجلت أو ألغيت'))}</small>`;
    return m.unsure?`<b class="sp-hour is-open">${e(L('لم يتأكد الموعد بعد'))}</b>`:`<b class="sp-hour">${e(clock(m.start))}</b>`;
  }
  const side=(m,n)=>{const t=n?m.away:m.home,inner=`${badge(t)}<span class="sp-name"><strong dir="auto">${e(who(t))}</strong>${hasTable(m.league)&&tables.rank(m,n)?`<small class="sp-rank">${tables.rank(m,n)}</small>`:''}</span>`;return hasTable(m.league)?`<button type="button" class="sp-side ${n?'is-away':''}" data-sp="totable" data-id="${e(m.id)}" data-n="${n}" data-key="${e('m'+m.id+n)}" title="${e(L('موقعه في الترتيب'))}">${inner}</button>`:`<span class="sp-side ${n?'is-away':''}">${inner}</span>`;};
  const row=m=>`<li class="sp-match is-${m.state}" data-id="${e(m.id)}">${m.home&&m.away?`${side(m,0)}<button type="button" class="sp-mid" data-sp="match" data-id="${e(m.id)}" data-key="${e('m'+m.id)}" title="${e(L('تفاصيل المباراة'))}">${middle(m)}</button>${side(m,1)}`:`<span class="sp-side is-event"><strong dir="auto">${e(m.title||'')}</strong></span><span class="sp-mid">${middle(m)}</span><span></span>`}<span class="sp-foot"><span class="sp-acts">${foot(m)}</span>${m.ground?`<span class="sp-ground" dir="auto">${e(m.ground)}</span>`:''}</span></li>`;
  const order=()=>(menu?.leagues||[]).map(l=>l.id),info=id=>data?.leagues?.[id]||kb?.leagues?.[id]||menu?.leagues?.find(l=>l.id===id)||{name:id};
  const dayBlock=list=>byLeague(list,order()).map(([id,ms])=>`<section class="sp-league"><h3>${e(name(info(id)))}<small>${e(info(id).country||'')}</small>${hasTable(id)?`<button type="button" class="sp-totable" data-sp="leaguetable" data-id="${e(id)}">${icon('list')}${e(L(tables.kept(id)&&!tables.kept(id).groups.length&&tables.kept(id).rounds.length?'المخطط':'الترتيب'))}</button>`:''}</h3><ul>${ms.map(row).join('')}</ul></section>`).join('');
  const empty=(title,text,button='')=>`<div class="sp-empty">${icon('ball')}<h2>${e(title)}</h2><p>${e(text)}</p>${button}</div>`;
  const shown=()=>(data?.matches||[]).filter(m=>!league||m.league===league);
  function body(){
    if(range==='table')return tables.html();
    const all=shown(),now=Date.now();
    if(!data?.matches.length&&data?.busy)return empty(L('جار جمع مباريات الشهر'),L('تستغرق المرة الأولى دقيقة أو اثنتين، ثم تتجدد القائمة تلقائيا.'));
    if(!data?.matches.length)return empty(L('لا توجد مباريات لما تتابعه'),data?.trouble?L('مواقع المباريات لا تستجيب الآن. ستعاد المحاولة تلقائيا.'):L('أضف بطولات أخرى من اهتماماتك.'),`<button type="button" class="btn btn-primary" data-sp="choose">${e(L('اهتماماتي الرياضية'))}</button>`);
    if(range==='day'){
      const list=all.filter(m=>m.state==='live'||dayKey(m.start)===dayKey(now)),next=all.find(m=>m.start>now&&dayKey(m.start)!==dayKey(now)),live=list.filter(m=>m.state==='live'),rest=list.filter(m=>m.state!=='live');
      return (live.length?`<section class="sp-live"><h2><i></i>${e(L('جارية الآن'))}</h2><ul>${live.map(m=>row(m).replace('<span class="sp-foot">',`<span class="sp-foot">${hasTable(m.league)?`<button type="button" class="sp-of" data-sp="leaguetable" data-id="${e(m.league)}">${e(name(info(m.league)))}</button>`:`<span class="sp-of">${e(name(info(m.league)))}</span>`}`)).join('')}</ul></section>`:'')+(rest.length?`<div class="sp-day">${dayBlock(rest)}</div>`:live.length?'':empty(L('لا توجد مباريات اليوم'),next?`${L('أقرب مباراة')}: ${dayName(next.start)} ${clock(next.start)}`:''));
    }
    if(range==='week'){const end=dayStart(now,7),days=byDay(all.filter(m=>m.start>=dayStart(now)&&m.start<end));return days.map(([k,list])=>`<section class="sp-day" id="sp-${k}"><h2>${e(dayName(list[0].start))}<small>${e(fmt(list[0].start,{day:'numeric',month:'long'}))}</small></h2>${dayBlock(list)}</section>`).join('')||empty(L('لا توجد مباريات هذا الأسبوع'),'');}
    const cells=monthGrid(now,all,first()),want=cells.find(c=>c.key===picked&&!c.past)||cells.find(c=>!c.past&&c.matches.length)||cells.find(c=>c.today);picked=want.key;
    return `<div class="sp-month" role="grid" aria-label="${e(L('الشهر'))}">${cells.slice(0,7).map(c=>`<span class="sp-wd">${e(fmt(c.at,{weekday:'short'}))}</span>`).join('')}${cells.map(c=>`<button type="button" data-sp="date" data-key="${c.key}" ${c.past||c.beyond?'disabled':''} aria-pressed="${c.key===picked}" class="${c.today?'is-today':''} ${c.matches.length?'has':''}"><b>${new Date(c.at).getDate()}</b>${c.matches.length&&!c.past?`<small>${c.matches.length} ${e(L('مباراة'))}</small><span class="sp-dots">${[...new Map(c.matches.flatMap(m=>[m.home,m.away]).filter(t=>t?.logo).map(t=>[t.logo,t])).values()].slice(0,4).map(badge).join('')}</span>`:''}</button>`).join('')}</div>
      <section class="sp-day"><h2>${e(dayName(want.at))}<small>${e(fmt(want.at,{day:'numeric',month:'long'}))}</small></h2>${want.matches.length?dayBlock(want.matches):`<p class="sp-none">${e(L('لا توجد مباريات في هذا اليوم'))}</p>`}</section>`;
  }
  function chips(){const n=new Map();for(const m of data?.matches||[])n.set(m.league,(n.get(m.league)||0)+1);if(n.size<2)return '';return `<button type="button" data-sp="league" data-id="" aria-pressed="${!league}">${e(L('الكل'))}</button>`+[...n].sort((a,b)=>order().indexOf(a[0])-order().indexOf(b[0])).map(([id])=>`<button type="button" data-sp="league" data-id="${e(id)}" aria-pressed="${league===id}">${e(name(info(id)))}</button>`).join('');}
  function said(){if(!data)return '';if(data.trouble&&!data.busy)return L('مواقع المباريات لا تستجيب الآن. ستعاد المحاولة تلقائيا.');if(data.busy)return L('جار تحديث المباريات…');return data.at?`${L('آخر تحديث')} ${clock(data.at)}`:'';}
  function draw(){
    today=dayKey(Date.now());    if(!root?.isConnected)return;const box=root.querySelector('.sp-body');if(!box)return;stage?.update(data?.matches||[],{order:order()});
    for(const b of root.querySelectorAll('[data-sp=range]'))b.setAttribute('aria-pressed',b.dataset.id===range);root.querySelector('[data-sp=all]').checked=everything;root.querySelector('.sp-said').textContent=said();
    const inTables=range==='table';root.querySelector('.sp-view').classList.toggle('is-tables',inTables);const c=inTables?'':chips(),strip=root.querySelector('.sp-chips');if(strip.dataset.was!==c){strip.dataset.was=c;strip.innerHTML=c;}
    const last=trail.at(-1),way=root.querySelector('.sp-back');way.hidden=!last;if(last)way.lastChild.textContent=L(last.range==='table'?'العودة إلى الترتيب':'العودة إلى المباريات');sheet.draw();const html=body();if(html===drawn)return;drawn=html;const at=scrollY,held=box.contains(document.activeElement)?document.activeElement:null,focus=held?.dataset.key||'',caret=held?.selectionStart;if(inTables)tables.before(box);box.innerHTML=html;if(focus){const back=box.querySelector(`[data-key="${CSS.escape(focus)}"]`);back?.focus({preventScroll:true});if(back?.type==='search'&&caret!=null)back.setSelectionRange(caret,caret);}scrollTo(0,at);if(inTables)tables.after(box);
    // A goal is felt: the number that changed lights up once.
    const next=new Map();for(const m of data?.matches||[]){const s=m.score.join('-');next.set(m.id,s);if(m.state==='live'&&seen.has(m.id)&&seen.get(m.id)!==s&&!seen.get(m.id).startsWith('-'))box.querySelector(`[data-id="${CSS.escape(m.id)}"]`)?.classList.add('is-goal');if(m.state==='live'&&m.home&&m.away&&seen.has(m.id)&&/^\d+-\d+$/.test(seen.get(m.id))&&seen.get(m.id)!==s&&m.score[0]+m.score[1]>seen.get(m.id).split('-').reduce((a,b)=>a+Number(b),0))stage?.goal(m);}seen=next;
  }
  async function load(now=turn){const got=await call('matches'+(everything?'?all=1':''));if(now!==turn)return;data=got;if(range==='table')tables.fresh();draw();const near=dayStart(Date.now(),2);void tables.need([...new Set([...got.matches].filter(m=>m.start<near).sort((a,b)=>(b.state==='live')-(a.state==='live')).map(m=>m.league))].filter(hasTable).slice(0,8));}
  function beat(ms){clearTimeout(timer);const mine=turn;timer=setTimeout(async()=>{
    if(mine!==turn||!root?.isConnected)return;let wait=30000;
    if(!document.hidden)try{if(data?.busy||!data?.matches.length)wait=6000;const shown=range==='table'?tables.shown():'',live=await call('live'+(shown?'?league='+encodeURIComponent(shown):''));if(mine!==turn)return;if(live.hot||live.busy||data?.busy||live.at!==data?.at)await load(mine);if(range==='table')tables.fresh();if(!live.hot&&!live.busy)wait=60000;else if(range==='table')wait=Math.min(wait,12000);if(today!==dayKey(Date.now()))draw();}catch{wait=60000;}
    if(mine===turn)beat(wait);},ms);}
  const head=()=>`<div class="sp-head"><div><h1 class="sp-title">${e(L('الرياضة'))}</h1><p class="sp-said" role="status"></p></div>
    <div class="sp-range" role="group" aria-label="${e(L('المدة'))}">${[['day','اليوم'],['week','الأسبوع'],['month','الشهر'],['table','الترتيب']].map(([id,t])=>`<button type="button" data-sp="range" data-id="${id}">${e(L(t))}</button>`).join('')}</div>
    <label class="sp-all"><input type="checkbox" class="studio-switch" data-sp="all"><span>${e(L('كل البطولات'))}</span></label>
    <button type="button" class="btn btn-secondary" data-sp="choose">${icon('sliders')}${e(L('اهتماماتي الرياضية'))}</button></div>`;
  async function open(target){
    const mine=++turn;clearTimeout(timer);root=target;league='';drawn='';data=null;choosing=false;trail=[];sheet.close();
    root.innerHTML=`<div class="sp-view">${head()}<div class="sp-chips"></div><div class="sp-body" aria-busy="true"><p class="sp-none">${e(L('جار التحميل…'))}</p></div><button type="button" class="sp-back" data-sp="back" hidden>${icon('arrow')}<span></span></button></div>`;const view=root.querySelector('.sp-view');stage?.stop();stage||=sportsStage({escape:e,icon,label:L,lang,clock,dayName,who,league:id=>name(info(id)),channel:m=>foot(m)+more(m),tvOf,badge,poster});view.prepend(stage.el);stage.el.hidden=true;stage.start();wire(view);
    try{menu=await call('menu');if(mine!==turn)return;if(!menu.mine.picked)return choose();await load(mine);beat(2500);loadOwn(mine);}
    catch(err){if(mine===turn)root.querySelector('.sp-body').innerHTML=empty(L('تعذر تحميل المباريات'),err.message,`<button type="button" class="btn btn-primary" data-sp="again">${e(L('أعد المحاولة'))}</button>`);}
  }
  function choose(){
    const mine=++turn;clearTimeout(timer);choosing=true;stage?.stop();const box=root.querySelector('.sp-view');box.innerHTML=`<div class="sp-head"><div><h1>${e(L('اهتماماتي الرياضية'))}</h1><p>${e(L('اختر ما تحب متابعته. تتضمن القائمة البطولات الجارية أو التي ستبدأ خلال شهر، وتتجدد تلقائيا.'))}</p></div><button type="button" class="btn btn-primary" data-sp="done">${e(L('عرض المباريات'))}</button></div><div class="sp-picker"></div>`;
    picker(box.querySelector('.sp-picker'),()=>mine===turn);
  }
  const matchOf=id=>data?.matches.find(m=>m.id===id)||kb?.matches.find(m=>m.id===id);
  function wire(view){
    // A crest that does not load leaves the first letter of the team.
    view.addEventListener('error',ev=>{if(ev.target.tagName==='IMG')ev.target.remove();},true);
    view.addEventListener('input',ev=>{if(ev.target.dataset.sp==='rowfind')tables.typed(ev.target.value);});
    view.addEventListener('change',ev=>{if(ev.target.dataset.sp==='all'){everything=ev.target.checked;league='';load().catch(err=>toast(err.message));}});
    view.addEventListener('mouseup',ev=>{if(ev.button===3&&trail.length){ev.preventDefault();back();}});
    view.addEventListener('click',ev=>{const b=ev.target.closest('button[data-sp]');if(!b)return;const w=b.dataset.sp;
      if(w==='range'){trail=[];if(b.dataset.id==='table'&&range!=='table'&&league&&hasTable(league))tables.show(league);range=b.dataset.id;if(range==='table'){tables.fresh();beat(200);}draw();}else if(range==='table'&&tables.press(w,b)){if(w==='tableof')beat(200);return;}else if(w==='back')back();else if(w==='match')show(matchOf(b.dataset.id));else if(w==='rowmatch')show(tables.rowMatch(b));else if(w==='unmatch')sheet.close();
      else if(w==='totable')toTable(b,matchOf(b.dataset.id),{n:b.dataset.n===undefined?undefined:Number(b.dataset.n),to:b.dataset.tab||''});else if(w==='torow')go(b,()=>{range='table';tables.goRow(b.dataset.id,b.dataset.row);});else if(w==='leaguetable')go(b,()=>{range='table';tables.show(b.dataset.id);});else if(w==='ofleague')toMatches(b,b.dataset.id,b.dataset.match);
      else if(w==='league'){league=b.dataset.id;draw();}else if(w==='date'){picked=b.dataset.key;draw();}
      else if(w==='play'){const c=tvOf(matchOf(b.dataset.id))[Number(b.dataset.n)];if(c?.group)start(c.fixed?c.group.options[0]:firstChoice(c.group.options,liked()));}else if(w==='tv')tvMenu(matchOf(b.dataset.id),Number(b.dataset.n));
      else if(w==='bell'){const m=matchOf(b.dataset.id);b.disabled=true;remind(m,!m.bell).then(words=>toast(words)).catch(err=>toast(err.message,true)).finally(()=>{b.disabled=false;});}
      else if(w==='front'){if(range==='table'){range='week';draw();}stage.show(matchOf(b.dataset.id));scrollTo({top:0,behavior:'smooth'});}else if(w==='choose')choose();else if(w==='again')open(root);else if(w==='done'){(menu?.mine.picked?Promise.resolve():call('interests',{leagues:menu?.mine.leagues||[]})).then(()=>open(root)).catch(err=>toast(err.message));}});
  }
  /** The list of competitions: sport, then part of the world, then country. Each tick is kept at once. */
  async function picker(box,alive=()=>box.isConnected){
    let find='',sport='',last='';const opened=new Set(),fold=s=>String(s||'').normalize('NFKD').replace(/[\u064b-\u065f\u0300-\u036f]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase(),SPORTS={football:'كرة القدم',basketball:'كرة السلة',handball:'كرة اليد',volleyball:'الكرة الطايرة',tennis:'تنس',race:'سباقات',fight:'فنون قتالية'};
    box.innerHTML=`<div class="sp-find"><label class="sp-search">${icon('search')}<input class="sp-in" type="search" placeholder="${e(L('ابحث عن بطولة أو بلد أو فريق'))}" aria-label="${e(L('ابحث عن بطولة أو بلد أو فريق'))}"></label><div class="sp-chips"></div></div><p class="sp-said" role="status"></p><div class="sp-list"></div>`;
    const row=(title,note,control)=>`<label class="setting-row"><span class="setting-copy"><strong>${e(L(title))}</strong>${note?`<small>${e(L(note))}</small>`:''}</span>${control}</label>`,pick=(key,list,now)=>`<select class="studio-select" data-remind="${key}">${list.map(([v,t])=>`<option value="${v}" ${v===now?'selected':''}>${e(t)}</option>`).join('')}</select>`,flip=(key,on)=>`<input type="checkbox" class="studio-switch" data-remind="${key}" ${on?'checked':''}>`;
    /** When and about what the app speaks up. */
    function reminders(){
      if(!menu?.remind||box.querySelector('.sp-remind'))return;const r=menu.remind,part=document.createElement('section');part.className='sp-remind';
      part.innerHTML=`<h3>${icon('bell')}${e(L('تذكير المباريات'))}</h3><div class="settings-fields">`+row('التذكير تلقائيا','ويفعل الجرس بجوار أي مباراة تذكيرها أو يوقفه.',pick('auto',[['teams',L('بمباريات فرقي المفضلة')],['all',L('بكل المباريات التي أتابعها')],['none',L('بما أختاره بالجرس فقط')]],r.auto))+row('قبل المباراة بـ','',pick('before',[5,10,15,30,60].map(n=>[n,fill(L('{n} دقيقة'),{n})]),r.before))+row('الأهداف والنتيجة النهائية','تصلك فور حدوثها ما دام التطبيق مفتوحا.',flip('goals',r.goals))+row('التذكير عند إغلاق التطبيق','يشغل ويندوز التطبيق لحظات في موعد التذكير بدون فتح نافذته.',flip('closed',r.closed))+'</div>';
      box.prepend(part);
    }
    // National teams have a section of their own, after the Arab one. The order of the matches is still that of their part of the world.
    const part=l=>l.nations?'nations':l.group,sections=()=>{const all=[...menu.groups];all.splice(1,0,{id:'nations',name:'المنتخبات'});return all;},unfolded=new Set(['arab']);
    const nations=teams=>`<div class="sp-zones">${(menu.zones||[]).map(([id,title])=>{const list=menu.teams.filter(t=>t.zone===id),on=list.filter(t=>teams.has(t.id)).length;return `<details data-zone="${id}" ${unfolded.has(id)?'open':''}><summary>${e(L('منتخبات'))} ${e(L(title))}<small>${on?`${on} / `:''}${list.length}</small></summary><div class="sp-teams">${list.map(t=>`<label class="sp-team"><input type="checkbox" data-team="${e(t.id)}" ${teams.has(t.id)?'checked':''}>${badge(t)}<span dir="auto">${e(lang()==='ar'?t.name:t.en)}</span></label>`).join('')}</div></details>`;}).join('')}</div>`;
    const put=()=>{
      reminders();
      const has=new Set(menu.mine.leagues),teams=new Set(menu.mine.teams),q=fold(find).trim(),hit=l=>(!sport||l.sport===sport)&&(!q||[l.name,l.en,l.country].some(x=>fold(x).includes(q))),kinds=[...new Set(menu.leagues.map(l=>l.sport))];
      const chosen=menu.leagues.filter(l=>has.has(l.id)).length;box.querySelector('.sp-said').textContent=menu.busy?`${L('جار جمع البطولات')} ${menu.progress}%`:`${L('تتابع')} ${chosen} ${L('بطولة')}${teams.size?` ${teams.size} ${L('فريق')}`:''}`;
      const chipsHtml=kinds.length>1?[['','الكل'],...kinds.map(k=>[k,SPORTS[k]||k])].map(([k,t])=>`<button type="button" data-kind="${k}" aria-pressed="${k===sport}">${e(L(t))}</button>`).join(''):'';box.querySelector('.sp-chips').innerHTML=chipsHtml;
      const found=menu.teams.filter(t=>teams.has(t.id)||q.length>1&&[t.name,t.en||''].some(x=>fold(x).includes(q))).sort((a,b)=>teams.has(b.id)-teams.has(a.id)||fold(b.name).startsWith(q)-fold(a.name).startsWith(q)||a.name.length-b.name.length).slice(0,24);
      const html=(found.length?`<section class="sp-group"><h3>${e(L('الفرق'))}</h3><div class="sp-teams">${found.map(t=>`<label class="sp-team"><input type="checkbox" data-team="${e(t.id)}" ${teams.has(t.id)?'checked':''}>${badge(t)}<span dir="auto">${e(t.name)}</span>${t.zone||t.land&&menu.teams.some(x=>x!==t&&x.name===t.name)?`<small>${e(L(t.land))}</small>`:''}</label>`).join('')}</div></section>`:'')+sections().map(g=>{
        const list=menu.leagues.filter(l=>part(l)===g.id&&hit(l)),flags=g.id==='nations'&&!q&&(!sport||sport==='football')?nations(teams):'';if(!list.length&&!flags)return '';const lands=[...new Set(list.map(l=>l.country))];
        return `<section class="sp-group"><h3>${e(L(g.name))}</h3>${flags}<div class="sp-lands">${lands.map(land=>{const mine=list.filter(l=>l.country===land),on=mine.filter(l=>has.has(l.id)).length;return `<fieldset><legend><label><input type="checkbox" data-land="${e(g.id+'|'+land)}" ${on===mine.length?'checked':''} ${on&&on<mine.length?'data-some':''}><strong>${e(L(land))}</strong></label></legend>${mine.map(l=>`<label class="sp-pick"><input type="checkbox" data-league="${e(l.id)}" ${has.has(l.id)?'checked':''}><span dir="auto">${e(name(l))}${l.fresh?`<mark>${e(L('جديدة'))}</mark>`:''}</span><small>${l.live?`<em>${e(L('جارية الآن'))}</em>`:l.count?`${l.count} ${e(L('مباراة'))} ${e(dayKey(l.next)===dayKey(Date.now())?L('اليوم'):fmt(l.next,{day:'numeric',month:'short'}))}`:l.next?`${e(L('التالي'))}: ${e(fmt(l.next,{month:'long',year:'numeric'}))}`:e(L('لا توجد مباريات هذا الشهر'))}</small></label>`).join('')}</fieldset>`;}).join('')}</div></section>`;}).join('')||`<p class="sp-none">${e(menu.busy?L('تستغرق المرة الأولى دقيقة أو اثنتين، ثم تتجدد القائمة تلقائيا.'):L('لا نتائج بهذا الاسم'))}</p>`;
      if(html===last)return;last=html;const list=box.querySelector('.sp-list'),f=list.contains(document.activeElement)?document.activeElement.dataset:null,key=f&&Object.entries(f)[0];list.innerHTML=html;
      list.querySelectorAll('[data-some]').forEach(x=>x.indeterminate=true);if(key)list.querySelector(`[data-${key[0]}="${CSS.escape(key[1])}"]`)?.focus({preventScroll:true});
    };
    const watch=async()=>{if(!alive()||!box.isConnected)return;try{const was=menu?.mine;menu=await call('menu');if(was&&saving)menu.mine=was;put();}catch{}if(alive()&&box.isConnected)setTimeout(watch,menu?.busy?4000:60000);};
    let saving=0;const keep=()=>{const n=++saving;put();call('interests',{leagues:menu.mine.leagues,teams:menu.mine.teams}).then(m=>{if(n===saving){saving=0;menu.mine=m;}}).catch(err=>{saving=0;toast(err.message);});};
    box.addEventListener('error',ev=>{if(ev.target.tagName==='IMG')ev.target.remove();},true);
    box.addEventListener('toggle',ev=>{const z=ev.target.dataset?.zone;if(z)ev.target.open?unfolded.add(z):unfolded.delete(z);},true);
    box.addEventListener('input',ev=>{if(ev.target.type==='search'){find=ev.target.value;put();}});
    box.addEventListener('click',ev=>{const b=ev.target.closest('[data-kind]');if(b){sport=b.dataset.kind;put();}});
    box.addEventListener('change',ev=>{const x=ev.target;if(x.dataset.remind){const k=x.dataset.remind,v=x.type==='checkbox'?x.checked:k==='before'?Number(x.value):x.value;call('remind',{[k]:v}).then(r=>{if(menu)menu.remind=r;void window.novaDesktop?.matches?.('plan');}).catch(err=>toast(err.message,true));return;}const set=(list,ids,on)=>on?[...new Set([...list,...ids])]:list.filter(i=>!ids.includes(i));if(!menu)return;
      if(x.dataset.league)menu.mine.leagues=set(menu.mine.leagues,[x.dataset.league],x.checked);else if(x.dataset.team)menu.mine.teams=set(menu.mine.teams,[x.dataset.team],x.checked);
      else if(x.dataset.land){const [g,land]=x.dataset.land.split('|');menu.mine.leagues=set(menu.mine.leagues,menu.leagues.filter(l=>part(l)===g&&l.country===land&&(!sport||l.sport===sport)).map(l=>l.id),x.checked);}else return;keep();});
    if(menu)put();await watch();
  }
  // --- what the assistant asks of this section
  const pairOf=m=>m.home&&m.away?`${who(m.home)} - ${who(m.away)}`:m.title,poster=(m,wide)=>matchPoster(m,{home:who(m.home),away:who(m.away),top:m.state==='live'||m.state==='over'?(m.score.every(n=>n!=null)?`${m.score[0]} - ${m.score[1]}`:L('مباشر')):clock(m.start),bottom:`${dayName(m.start)} ${name(info(m.league))}`},{wide,rtl:lang()==='ar'});
  let knew=0;
  async function know(){
    if(!menu||Date.now()-knew>6e4||kb?.busy){const [a,b]=await Promise.all([call('menu'),call('matches?all=1&past=1')]);menu=a;kb=b;knew=Date.now();}
    await Promise.race([ownReady(),new Promise(ok=>setTimeout(ok,9000))]);
  }
  const plainDay=ms=>{const d=Math.round((dayStart(ms)-dayStart(Date.now()))/DAY);return d===0?'today':d===1?'tomorrow':d===-1?'yesterday':new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long'}).format(ms);};
  /** What the assistant is told about a match. */
  function brief(m){
    const tv=tvOf(m),t=tv.find(c=>c.group)||tv[0],goals=m.score.every(n=>n!=null),can=t?t.group?true:t.choices.length?'the channel has to be chosen':false:false;
    return {type:'match',name:pairOf(m),competition:name(info(m.league)),when:`${plainDay(m.start)} ${dayKey(m.start)===dayKey(Date.now())||!m.unsure?new Date(m.start).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'time not confirmed'}`,state:{live:'on now',over:'finished',off:'postponed or cancelled',soon:'not started'}[m.state],...(goals&&m.home?{score:`${who(m.home)} ${m.score[0]}, ${who(m.away)} ${m.score[1]}`}:{}),...(m.state==='live'&&m.minute?{minute:m.minute}:{}),...(t?{channel:t.fixed&&t.group?t.group.name:t.name,channel_is:t.fixed?'chosen by the person':t.sure?'announced':'only expected, not announced yet'}:m.state==='over'||m.state==='off'?{}:{channel:'not announced'}),...(m.state==='over'||m.state==='off'?{}:{can_play:can,...(t&&!t.group&&!t.choices.length?{why_not:'the channel was not found in the subscriptions'}:{})})};
  }
  const card=async m=>({type:'match',key:m.id,match:m,name:pairOf(m),also:[m.home,m.away].filter(Boolean).map(who),about:`${dayName(m.start)} ${clock(m.start)} ${name(info(m.league))}`,art:m.home&&m.away?await Promise.race([poster(m,false).catch(()=>''),new Promise(ok=>setTimeout(()=>ok(''),5000))]):'',sources:[{match:m.id}],facts:{}});
  async function look({when='today',text=''}={}){
    await know();if(!menu.mine.picked&&!wantedWords(text).length)return {ok:false,error:'The person has not chosen any competitions yet. Ask which leagues or teams they like, then use app with follow_sport for each.'};
    const list=askedFor(kb.matches,{when,text,leagues:kb.leagues,order:order(),follows:m=>Boolean(m.mine)}),rows=await Promise.all(list.slice(0,10).map(card));let next=null;
    if(!list.length)next=askedFor(kb.matches.filter(m=>m.start>Date.now()),{when:'month',text,leagues:kb.leagues,order:order(),follows:m=>Boolean(m.mine)}).sort((a,b)=>a.start-b.start)[0];
    return {ok:true,total:list.length,rows,...(next?{next:brief(next),near:next}:{}),busy:kb.busy,trouble:Boolean(kb.trouble)};
  }
  /** Finds what to play for a match. `go` plays it; without it the result says what is missing. */
  async function ready(m,words=''){
    await know();m=kb.matches.find(x=>x.id===m.id)||m;if(m.state==='over'||m.state==='off')return {ok:false,error:m.state==='over'?'This match is over.':'This match was postponed or cancelled.'};
    const tv=tvOf(m),all=tv.flatMap(c=>c.group?[{c,g:c.group}]:c.choices.map(g=>({c,g})));if(!tv.length)return {ok:false,error:'No channel is known for this match. The person can choose one of their channels in the sports section.'};
    if(!all.length)return {ok:false,error:'The channel is not in the subscriptions.',channel:tv.map(c=>c.name)};
    const w=plainWords(words),asked=w&&readChannel(words),fit=w&&(asked&&all.find(x=>x.g.key===asked.key)||all.find(x=>nameHas(x.g.name,words))||/^\d{1,2}$/.test(w)&&all.find(x=>x.g.no===Number(w)&&!x.g.kind)),hit=fit||all.find(x=>x.c.group);
    if(!hit)return {ok:false,choice_needed:'Which channel? The match is not announced on a certain one.',channels:all.slice(0,14).map(x=>x.g.name),ask:true};
    const options=hit.g.options,q=options.find(o=>o.quality&&(' '+w+' ').includes(' '+plainWords(o.quality)+' ')),o=q||(hit.c.fixed?options[0]:firstChoice(options,liked()));
    return {ok:true,channel:hit.g.name,...(o.quality?{quality:o.quality}:{}),...(m.start-Date.now()>9e5?{note:`The match begins ${plainDay(m.start)} at ${new Date(m.start).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}; the channel shows something else until then.`}:{}),go:async()=>{if(!hit.c.group)await correct(hit.c.fix,{profile:o.profile,id:String(o.item.id),name:o.item.name}).catch(()=>{});await start(o,Boolean(q));}};
  }
  /** What the assistant asks of the tables and the trees: told in words, and shown on the screen when it is wanted. */
  async function standings({view='read',text='',by='',match=null}={}){
    await know();const on=onPage()&&!choosing,all=(menu.leagues||[]).filter(l=>l.table);
    if(view==='back')return on&&back()?{ok:true}:{ok:false,error:'There is nothing to go back to in the sports section.'};
    let id='',side='',m=match||(!text&&on?sheet.now():null);
    if(m){id=m.league;if(text){const w=wantedWords(text);side=w.length?[m.home,m.away].find(t=>w.every(x=>[t.name,t.en].some(n=>wantedWords(n).includes(x)))):'';side=side?who(side):'';}}
    else{
      const r=await findTable(text,{leagues:all,matches:kb.matches,shown:on&&range==='table'?tables.shown():league,mine:menu.mine.leagues,fits:x=>view!=='tree'||Boolean(tables.kept(x)?.rounds.length),rowsOf:async x=>{const k=tables.kept(x),t=k&&!k.bad?k:await tables.get(x);return t?[...t.groups.flatMap(g=>g.rows),...t.rounds.flatMap(q=>q.ties.flatMap(y=>y.teams))]:[];}});
      if(!r.id)return {ok:false,...(r.choices?{choice_needed:'Which competition?',choices:r.choices.map(x=>name(x))}:{error:'No competition or team with that name has a table here.',competitions:all.slice(0,40).map(l=>name(l))})};id=r.id;side=r.team;
    }
    if(!all.some(l=>l.id===id))return {ok:false,error:'This competition has no table here.'};const t=await tables.get(id);if(!t||t.bad||!t.groups.length&&!t.rounds.length)return {ok:false,error:'No table of this competition is published now, or its source does not answer.'};
    const group=side?t.groups.find(g=>g.rows.some(r=>who(r)===side)):null,r=group?.rows.find(r=>who(r)===side),tied=side&&t.rounds.flatMap(x=>x.ties).flatMap(x=>x.teams).find(s=>s.id&&who(s)===side),next=side?kb.matches.filter(x=>x.home&&x.away&&x.start>Date.now()-3*36e5&&['live','soon'].includes(x.state)&&[x.home,x.away].some(s=>who(s)===side)).sort((a,b)=>a.start-b.start)[0]:null;
    if(m)m=kb.matches.find(x=>x.id===m.id)||m;
    if(view!=='read'){
      if(!on)await openView('sports');if(choosing||!root?.isConnected)return {ok:false,error:'The person has first to choose what to follow in the sports section, which is open now.'};
      for(let i=0;i<60&&!data;i++)await new Promise(ok=>setTimeout(ok,150));
      if(view==='matches'){if(!(data?.matches||[]).some(x=>x.league===id)&&kb.matches.some(x=>x.league===id&&x.start>=dayStart(Date.now()))){everything=true;await load();}if(!toMatches(null,id))return {ok:false,error:'This competition has no matches within the month.'};}
      else if(view==='match'){const x=m||next;if(!x)return {ok:false,error:'Which match? Use matches first and give its ref, or name a team.'};show(x);}
      else if(view==='tree'&&!t.rounds.length)return {ok:false,error:'This competition has no knockout rounds now. Its table can be shown.'};
      else if(view==='table'&&!t.groups.length)return {ok:false,error:'This competition has no table, only knockout rounds: use tree.'};
      else go(null,()=>{range='table';if(m&&(view!=='team'||!side))tables.goto(m,{to:view==='tree'?'tree':'table'});else if(r&&view!=='tree')tables.goRow(id,group.name+'|'+(r.id||r.name));else if(tied&&view!=='table')tables.goPath(id,tied.id);else tables.show(id);});
      if(range==='table'&&['table','team'].includes(view)&&!m&&!r&&!tied)tables.tab('table');if(view==='tree'&&!m&&!tied)tables.tab('tree');if(by&&range==='table'&&view==='table')tables.sortBy(by);
    }
    const tell=view==='tree'||!t.groups.length?{rounds:treeText(t.rounds,{who,team:side,roundName:x=>roundName(x,lang()==='ar')})}:{tables:tableText(t.groups,{who,team:side,by,groupName:x=>groupName(x,lang()==='ar'),noteName:x=>noteName(x,lang()==='ar')}),...(side&&tied?{knockout:treeText(t.rounds,{who,team:side,roundName:x=>roundName(x,lang()==='ar')})}:t.rounds.length?{also:'It has knockout rounds too: view tree.'}:{})};
    return {ok:true,competition:name(info(id)),season:t.season||'',...(t.on?{live:'matches are on now; places count the present scores'}:{}),...(t.trouble?{note:'The source does not answer; this is the last table that was kept.'}:{}),...tell,...(next?{next_match:brief(next)}:{}),...(view==='read'?{}:{on_screen:view})};
  }
  /** Adds a competition or a team to what the person follows, or takes it away. */
  async function follow(text,on){
    menu=await call('menu');const words=wantedWords(text);if(!words.length)return {ok:false,error:'Say which competition or team.'};
    const score=(...names)=>{let best=0;for(const n of names.map(plainWords).filter(Boolean)){const parts=wantedWords(n);if(words.every(w=>parts.some(p=>p===w||w.length>3&&p.startsWith(w))))best=Math.max(best,parts.length===words.length?3:1);}return best;};
    const all=[...menu.leagues.map(l=>({kind:'leagues',id:l.id,name:name(l),n:score(l.name,l.en)})),...menu.teams.map(t=>({kind:'teams',id:t.id,name:menu.teams.some(x=>x!==t&&x.name===t.name)&&t.land?`${t.name} (${t.land})`:t.name,n:Math.max(score(t.name),t.land?score(t.name+' '+t.land):0)}))].filter(x=>x.n).sort((a,b)=>b.n-a.n||a.name.length-b.name.length),best=all.filter(x=>x.n===all[0].n);
    if(!all.length)return {ok:false,error:'No competition or team with that name is playing within the month.'};if(best.length>1)return {ok:false,choice_needed:'Several have this name.',choices:best.slice(0,8).map(x=>x.name)};
    const hit=best[0],had=menu.mine[hit.kind].includes(hit.id);if(had!==on){menu.mine=await call('interests',{leagues:menu.mine.leagues,teams:menu.mine.teams,[hit.kind]:on?[...menu.mine[hit.kind],hit.id]:menu.mine[hit.kind].filter(x=>x!==hit.id)});knew=0;if(root?.isConnected&&onPage()&&!choosing)await open(root);}
    return {ok:true,[on?'following':'no_longer_following']:hit.name};
  }
  /** What the app tells while the person is in front of it. The section itself already shows a goal large. */
  const alertOf=matchAlerts({escape:e,icon,label:L,badge,score:n=>`<i>${n.score[lang()==='ar'?1:0]}</i><em>-</em><i>${n.score[lang()==='ar'?0:1]}</i>`,onPlay:r=>r.play().catch(err=>toast(err.message,true)),onShow:id=>openMatch(id)});
  function news(n){
    if(n.kind!=='before'&&onPage()&&!choosing&&!document.hidden&&(document.querySelector('#playerModal')?.classList.contains('hidden')??true))return;
    alertOf(n,know().then(async()=>{const m=matchOf(n.id),r=m&&await ready(m);return r?.ok?{name:r.channel,play:r.go}:null;}));
  }
  async function openMatch(id){leavePlayer();await know().catch(()=>{});const m=kb?.matches.find(x=>x.id===id);await openView('sports');if(m)stage?.show(m);}
  const desk=window.novaDesktop;if(desk?.onMatch){desk.onMatch(news);desk.onOpenMatch(id=>void openMatch(id));setTimeout(async()=>{call('remind',{lang:lang()}).catch(()=>{});const id=await desk.matches('open').catch(()=>'');if(id)void openMatch(id);},2500);}
  const line=m=>{stage||=sportsStage({escape:e,icon,label:L,lang,clock,dayName,who,league:id=>name(info(id)),channel:m=>foot(m)+more(m),tvOf,badge,poster});return stage.line(m);};
  /** Why a match cannot be played, in the person's words. */
  const whyNot=m=>m.state==='over'?L('انتهت'):m.state==='off'?L('تأجلت أو ألغيت'):L(tvOf(m).length?'هذه القناة غير ظاهرة في اشتراكك.':'القناة غير معلنة');
  return {open,look,ready,standings,
    /** What stands in the tables on the screen, for the assistant to know what "this" means. */
    onTables(){if(!onPage()||choosing)return null;const m=sheet.now();return m?{match_window:pairOf(m),competition:name(info(m.league))}:range==='table'&&tables.shown()?{table_of:name(info(tables.shown()))}:null;},sheetMatch:()=>sheet.now(),
    tableName(){const l=(menu?.leagues||[]).find(l=>l.table&&menu.mine.leagues.includes(l.id));return l?name(l):'';},
    follow,remind,brief,whyNot,nameOf:pairOf,isOn:()=>onPage()&&!choosing,fronts:async()=>Promise.all((stage?.all()||[]).map(card)),tell:m=>line(m).replace(/[\u2068\u2069]/g,''),front:()=>onPage()&&range!=='table'?stage?.front()||null:null,choose:m=>{const n=tvOf(m).findIndex(c=>!c.group);tvMenu(m,Math.max(0,n));},
    async present(m){await openView('sports');stage?.show(m);},
    section:()=>`<section class="studio-section" id="azureSports"><div class="studio-section-head"><span class="studio-section-icon">${icon('ball')}</span><div><h2>${e(L('اهتماماتي الرياضية'))}</h2><p>${e(L('اختر ما تحب متابعته. تتضمن القائمة البطولات الجارية أو التي ستبدأ خلال شهر، وتتجدد تلقائيا.'))}</p></div></div><div class="sp-picker"></div></section>`,
    /** In the control centre the list is asked for only when the person gets to it. */
    mount(section){const box=section?.querySelector('.sp-picker');if(!box)return;const eye=new IntersectionObserver(seen=>{if(seen.some(x=>x.isIntersecting)){eye.disconnect();picker(box);}},{rootMargin:'200px'});eye.observe(section);}};
}
