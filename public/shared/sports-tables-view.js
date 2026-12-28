// The standings of the sports section: the table of a league, the groups of a cup, and the tree of its knockout rounds.
const ROUNDS={'round-of-64':'دور الـ 64','round-of-32':'دور الـ 32','round-of-16':'دور الـ 16','rd-of-16':'دور الـ 16','quarterfinals':'ربع النهائي','semifinals':'نصف النهائي','final':'النهائي','finals':'النهائي','3rd-place-match':'تحديد المركز الثالث','third-place-match':'تحديد المركز الثالث','bronze-medal-match':'الميدالية البرونزية','gold-medal-match':'الميدالية الذهبية','bronze-final':'تحديد المركز الثالث','knockout-round-playoffs':'ملحق الأدوار الإقصائية','playoff-round':'الدور الفاصل','first-round':'الدور الأول','second-round':'الدور الثاني','third-round':'الدور الثالث','fourth-round':'الدور الرابع','fifth-round':'الدور الخامس','sixth-round':'الدور السادس','seventh-round':'الدور السابع','eighth-round':'الدور الثامن','1st-round':'الدور الأول','2nd-round':'الدور الثاني','3rd-round':'الدور الثالث','4th-round':'الدور الرابع','5th-round':'الدور الخامس','round-one':'الدور الأول','playoff-semifinals':'نصف نهائي الملحق','playoff-final':'نهائي الملحق','playoff-finals':'نهائي الملحق','playoffs':'الملحق','playoff':'الملحق','preliminary':'الدور التمهيدي','preliminary-1':'التمهيدي الأول','preliminary-2':'التمهيدي الثاني','preliminary-3':'التمهيدي الثالث','preliminary-4':'التمهيدي الرابع','preliminary-5':'التمهيدي الخامس'};
const NOTES={'Champions League':'دوري الأبطال','Europa League':'الدوري الأوروبي','Champions League qualifying':'تصفيات دوري الأبطال','Europa League qualifying':'تصفيات الدوري الأوروبي','Conference League qualifying':'تصفيات دوري المؤتمر','Relegation':'هبوط','Relegated':'هبوط','Relegation playoff':'ملحق الهبوط','Relegation playoffs':'ملحق الهبوط','Promotion':'صعود','Promotion playoffs':'ملحق الصعود','Promotion Playoffs':'ملحق الصعود','Championship playoffs':'مرحلة اللقب','European playoffs':'الملحق الأوروبي','Eliminated':'خرج','Qualifies for round of 16':'دور الـ 16','Qualifies for Round of 16':'دور الـ 16','Advance to Round of 32':'دور الـ 32','Qualifies for quarterfinals':'ربع النهائي','Knockout phase playoffs - seeded':'الملحق (مصنف)','Knockout phase playoffs - unseeded':'الملحق (غير مصنف)','Qualifies for World Cup':'كأس العالم','Qualifies for World Cup playoffs':'ملحق كأس العالم','Inter-confederation playoffs':'الملحق العالمي','AFC playoff':'الملحق الآسيوي'};
const TONES={up:'تأهل',second:'مقعد قاري',maybe:'ملحق أو تأهل محتمل',risk:'ملحق الهبوط',down:'هبوط',out:'خرج'};
export const roundName=(slug,ar)=>ar&&ROUNDS[slug]||String(slug).replace(/-/g,' ').replace(/^./,c=>c.toUpperCase());
export const noteName=(r,ar)=>ar?NOTES[r.note]||TONES[r.tone]||'':r.note;
/** "2026-27 CAF Champions League - Group B" is group B; the name of a league that has one table says nothing new. */
export function groupName(name,ar){
  const s=String(name||''),g=s.match(/Group (\w+)/i)?.[1],l=s.match(/Lea(?:gue|uge) ([A-D])\b/)?.[1],half=/^(East|West)/.exec(s)?.[1];
  if(g)return (l?(ar?`المستوى ${l} `:`League ${l} `):'')+(ar?'مجموعة ':'Group ')+g;if(half)return ar?{East:'الشرق',West:'الغرب'}[half]:s;return '';
}
/** The order in which a column was asked for; places decide between equals. */
export function sortRows(rows,by){if(!by||by==='place')return [...rows].sort((a,b)=>a.place-b.place);const v=r=>by==='diff'?r.goals-r.against:r[by];return [...rows].sort((a,b)=>by==='against'||by==='lost'?v(a)-v(b)||a.place-b.place:v(b)-v(a)||a.place-b.place);}
/** Rounds small enough to be a tree, and the ones before them. */
export function treeOf(rounds){
  const side=r=>/3rd|third|bronze/.test(r.slug),third=rounds.find(side),main=rounds.filter(r=>!side(r));let from=main.length;while(from>0&&main[from-1].ties.length<=16&&(from===main.length||main[from-1].ties.length>=main[from].ties.length))from--;
  return {early:main.slice(0,from),tree:main.slice(from),third};
}
// A match and the leg of a tie are the same when they are less than a day and a half apart.
const NEAR=36*36e5;
const COLS=[['played','لعب'],['won','فاز'],['drawn','تعادل'],['lost','خسر'],['goals','له'],['against','عليه'],['diff','الفارق'],['points','النقاط']];
export function sportsTablesView({call,L,icon,e,lang,badge,who,name,fmt,clock,toast,leagues,every=()=>[],followed,matches,redraw,arrive=()=>{},bring=(top)=>scrollTo({top:scrollY+top,behavior:'instant'})}){
  const kept=new Map(),results=new Map(),loading=new Set();let league='',tab='',open='',sort='place',find='',path='',places=null,failed='',guest='',aim=null,needing=false;
  const ar=()=>lang()==='ar',bdi=n=>`<bdi>${n}</bdi>`,signed=n=>n>0?'+'+n:String(n),key=r=>r.id||r.name;
  const minute=x=>x.minute?`<bdi>${x.minute}′</bdi>`:e(/استراحة/.test(x.said||'')?L('استراحة'):L('مباشر'));
  /** A league that was opened from a match or by the assistant stands with the others even when it is not followed. */
  const pick=()=>{let list=leagues();const g=guest&&!list.some(l=>l.id===guest)&&every().find(l=>l.id===guest);if(g)list=[g,...list];if(!list.some(l=>l.id===league)){league=list[0]?.id||'';open='';tab='';}return list;};
  async function load(id=league){
    if(!id||loading.has(id))return;loading.add(id);failed='';
    try{const t=await call('table?league='+encodeURIComponent(id));kept.set(id,{...t,got:Date.now()});}catch(err){if(id===league)failed=err.message;if(!kept.has(id))kept.set(id,{got:Date.now(),bad:true,groups:[],rounds:[]});}
    finally{loading.delete(id);}
    redraw();
  }
  /** The tables of the matches that are looked at, one after the other, so that their places stand beside the names. */
  async function need(ids){if(needing)return;needing=true;try{for(const id of ids){const t=kept.get(id);if(!t||Date.now()-t.got>(t.on||matches().some(m=>m.league===id&&m.state==='live')?45e3:6e5))await load(id);}}finally{needing=false;}}
  /** A table for the assistant: what is kept when it is new enough, or read now. */
  async function get(id){const t=kept.get(id);if(!t||t.bad||Date.now()-t.got>(t.on?1e4:6e4)){await load(id);for(let i=0;i<80&&loading.has(id);i++)await new Promise(ok=>setTimeout(ok,250));}return kept.get(id);}
  const playing=()=>matches().some(m=>m.league===league&&m.state==='live');
  /** Asked at every beat of the section: a table with a match on follows its goals, and another is read again after a while. */
  function fresh(){pick();const t=kept.get(league);if(league&&(!t||Date.now()-t.got>(t.on||playing()?8e3:t.live||t.bad?6e4:6e5)))void load();}
  async function team(id,at=league){
    const k=at+'/'+id;if(!/^\d+$/.test(id)||results.has(k)&&Date.now()-results.get(k).got<6e5)return;results.set(k,{got:Date.now(),busy:true,list:[]});
    try{results.set(k,{got:Date.now(),list:(await call(`team?league=${encodeURIComponent(at)}&team=${id}`)).results});}catch{results.set(k,{got:0,list:[],bad:true});}
    redraw();
  }
  const same=(r,t)=>t&&(r.en&&t.en===r.en||t.name===r.name);
  const result=(m,own)=>`<li class="is-${m.end}"><i>${e(L({won:'فوز',drawn:'تعادل',lost:'خسارة'}[m.end]))}</i><span>${badge(m.home)}<b dir="auto" ${m.home.id===own?'class="is-own"':''}>${e(who(m.home))}</b></span><strong dir="ltr">${ar()?`${m.away.goals??''} - ${m.home.goals??''}`:`${m.home.goals??''} - ${m.away.goals??''}`}</strong><span>${badge(m.away)}<b dir="auto" ${m.away.id===own?'class="is-own"':''}>${e(who(m.away))}</b></span><time>${e(fmt(m.start,{day:'numeric',month:'short'}))}</time></li>`;
  function details(r){
    const got=results.get(league+'/'+r.id),own=matches().filter(m=>m.league===league&&(same(r,m.home)||same(r,m.away))),next=own.filter(m=>m.state==='soon'||m.state==='live').slice(0,3),old=got?.list.length?got.list:own.filter(m=>m.state==='over'&&m.score.every(n=>n!=null)).reverse().slice(0,5).map(m=>{const home=same(r,m.home),d=(m.score[0]-m.score[1])*(home?1:-1);return {start:m.start,end:d>0?'won':d<0?'lost':'drawn',home:{...m.home,goals:m.score[0],id:home?key(r):''},away:{...m.away,goals:m.score[1],id:home?'':key(r)}};});
    const rate=r.played?Math.round((r.won*3+r.drawn)/(r.played*3)*100):0;
    return `<div class="sp-more"><div class="sp-sum"><span>${bdi(rate+'%')}<small>${e(L('من النقاط الممكنة'))}</small></span><span>${bdi(r.played?(r.goals/r.played).toFixed(1):'0')}<small>${e(L('هدف في المباراة'))}</small></span><span>${bdi(r.played?(r.against/r.played).toFixed(1):'0')}<small>${e(L('عليه في المباراة'))}</small></span></div>
      <section><h4>${e(L('آخر النتائج'))}</h4>${old.length?`<ul class="sp-old">${old.map(m=>result(m,got?.list.length?r.id:key(r))).join('')}</ul>`:`<p class="sp-none">${e(L(got?.busy?'جار التحميل…':'لا توجد نتائج محفوظة لهذا الفريق.'))}</p>`}</section>
      <section><h4>${e(L('المباريات القادمة'))}</h4>${next.length?`<ul class="sp-next">${next.map(m=>`<li><button type="button" data-sp="match" data-id="${e(m.id)}">${badge(m.home)}<b dir="auto">${e(who(m.home))}</b><em>${m.state==='live'?e(L('مباشر')):e(m.unsure?fmt(m.start,{day:'numeric',month:'short'}):fmt(m.start,{day:'numeric',month:'short'})+' '+clock(m.start))}</em><b dir="auto">${e(who(m.away))}</b>${badge(m.away)}</button></li>`).join('')}</ul>`:`<p class="sp-none">${e(L('لا توجد مباريات قادمة لهذا الفريق خلال الشهر.'))}</p>`}</section></div>`;
  }
  function table(g,many,live){
    const top=Math.max(1,...g.rows.map(r=>r.points)),title=groupName(g.name,ar()),mine=followed(league),hit=r=>!find||[r.name,r.en].some(x=>String(x||'').toLowerCase().includes(find.toLowerCase()));
    const head=([k,t])=>`<th scope="col" class="is-${k}" ${sort===k?'aria-sort="descending"':''}><button type="button" data-sp="sort" data-id="${k}">${e(L(t))}</button></th>`;
    return `<section class="sp-table ${many?'is-group':''}">${title?`<h3>${e(title)}</h3>`:''}<table><thead><tr><th scope="col" class="is-place"><button type="button" data-sp="sort" data-id="place" aria-label="${e(L('المركز'))}">#</button></th><th scope="col" class="is-team">${e(L('الفريق'))}</th>${COLS.map(head).join('')}</tr></thead><tbody>${sortRows(g.rows,sort).map(r=>{const on=open===g.name+'|'+key(r),now=!r.live&&live.some(m=>same(r,m.home)||same(r,m.away)),x=r.live,step=r.was?r.was-r.place:0;
      return `<tr class="${r.tone?'t-'+r.tone:''} ${on?'is-open':''} ${mine(r)?'is-mine':''} ${aimed(g,r)?'is-aim':''} ${hit(r)?'':'is-dim'}" data-row="${e(g.name+'|'+key(r))}" ${r.note?`data-note="${e(noteName(r,ar()))}"`:''}><td class="is-place">${r.place}${step?`<i class="sp-step ${step>0?'is-up':'is-less'}" aria-label="${e(L(step>0?'صاعد':'هابط'))} ${Math.abs(step)}">${step>0?'▲':'▼'}${Math.abs(step)}</i>`:''}</td><th scope="row" class="is-team"><button type="button" data-sp="team" data-key="${e('t'+g.name+'|'+key(r))}" data-group="${e(g.name)}" data-id="${e(key(r))}" aria-expanded="${on}">${badge(r)}<span dir="auto">${e(who(r))}</span>${now?`<i class="sp-on">${e(L('يلعب الآن'))}</i>`:''}</button>${x?`<button type="button" data-sp="rowmatch" data-id="${e(key(r))}" data-group="${e(g.name)}" class="sp-on is-${x.score[0]>x.score[1]?'won':x.score[0]<x.score[1]?'lost':'drawn'}" title="${e(L('ضد')+' '+x.with+' '+L('تفاصيل المباراة'))}"><b dir="ltr">${ar()?`${x.score[1]} - ${x.score[0]}`:`${x.score[0]} - ${x.score[1]}`}</b><small>${minute(x)}</small></button>`:''}</th>${COLS.map(([k])=>`<td class="is-${k}" data-col="${k}" ${k==='points'?`data-part="${(r.points/top).toFixed(3)}"`:''}>${bdi(k==='diff'?signed(r.goals-r.against):r[k])}</td>`).join('')}</tr>${on?`<tr class="sp-row-more"><td colspan="10">${details(r)}</td></tr>`:''}`;}).join('')}</tbody></table></section>`;
  }
  function legend(t){const seen=new Map();for(const g of t.groups)for(const r of g.rows)if(r.note&&!seen.has(noteName(r,ar())))seen.set(noteName(r,ar()),r.tone);return seen.size?`<div class="sp-legend">${[...seen].map(([n,tone])=>`<button type="button" data-sp="note" data-id="${e(n)}" class="t-${tone}"><i></i>${e(n)}</button>`).join('')}</div>`:'';}
  /** The match of the board that is a leg of this tie. */
  const matchIn=(t,at=league)=>{const list=matches().filter(m=>m.league===at&&pairs(t,m)&&t.legs.some(l=>Math.abs(l.start-m.start)<NEAR));return list.find(m=>m.state==='live')||list.find(m=>m.state==='soon')||list.at(-1);};
  function tie(t,at=league){
    const two=t.legs.length>1,over=t.legs.every(l=>l.state==='over'),live=t.legs.find(l=>l.state==='live'),last=t.legs.at(-1),sum=n=>{const s=t.legs.map(l=>l.score[n]).filter(x=>x!==null);return s.length?s.reduce((a,b)=>a+b,0):null;};
    const line=n=>{const s=t.teams[n],won=t.winner===n;return `<button type="button" data-sp="path" data-id="${e(s.id)}" ${s.id?'':'disabled'} class="${won?'is-won':t.winner!==null?'is-lost':''} ${path&&s.id===path?'is-path':''}">${s.id?badge(s):'<span class="sp-badge is-blank"></span>'}<span dir="auto">${s.id?e(who(s)):e(L('لم يحدد بعد'))}</span>${two?t.legs.map(l=>`<small>${l.score[n]??''}</small>`).join(''):''}<b data-sum="${e(s.id||'')}">${sum(n)??''}${last.pens?`<sup>${last.pens[n]}</sup>`:''}</b></button>`;};
    const when=live?'':over?last.pens?L('بركلات الترجيح'):fmt(last.start,{day:'numeric',month:'short'}):(l=>fmt(l.start,{weekday:'short',day:'numeric',month:'short'})+' '+clock(l.start))(t.legs.find(l=>l.state==='soon')||last);
    const m=matchIn(t,at),words=live?minute(live):e(when);
    return `<li data-tie="${e(tieKey(t))}" class="sp-tie ${aim?.tie&&tieKey(t)===aim.tie?'is-aim':''} ${live?'is-live':''} ${path?t.teams.some(s=>s.id===path)?'is-path':'is-dim':''}">${line(0)}${line(1)}${m?`<button type="button" class="sp-when" data-sp="match" data-id="${e(m.id)}" title="${e(L('تفاصيل المباراة'))}"><time>${words}</time>${icon('ball')}</button>`:`<time>${words}</time>`}</li>`;
  }
  function tree(t){
    const {early,tree,third}=treeOf(t.rounds),col=(r,next)=>`<section class="sp-round ${next&&next.ties.length*2===r.ties.length?'is-paired':''}"><h3>${e(roundName(r.slug,ar()))}</h3><ul>${r.ties.map(t=>tie(t)).join('')}</ul></section>`,champion=tree.at(-1)?.ties.length===1&&/final/.test(tree.at(-1).slug)&&!/semi|quarter|playoff/.test(tree.at(-1).slug)&&tree.at(-1).ties[0].winner!==null?tree.at(-1).ties[0].teams[tree.at(-1).ties[0].winner]:null;
    return (tree.length?`<p class="sp-hint">${e(L('اضغط أي فريق لعرض مشواره. اسحب المخطط بالفأرة يمينا ويسارا.'))}</p><div class="sp-tree" tabindex="0" role="group" aria-label="${e(L('الأدوار الإقصائية'))}">${tree.map((r,i)=>col(r,tree[i+1])).join('')}${champion||third?`<section class="sp-round is-end">${champion?`<div class="sp-champion">${badge(champion)}<small>${e(L('البطل'))}</small><strong dir="auto">${e(who(champion))}</strong></div>`:''}${third?`<h3>${e(roundName(third.slug,ar()))}</h3><ul>${third.ties.map(t=>tie(t)).join('')}</ul>`:''}</section>`:''}</div>`:'')+[...early].reverse().map((r,i)=>`<details class="sp-early" ${!tree.length&&!i||aim?.tie&&r.ties.some(t=>tieKey(t)===aim.tie)?'open':''}><summary>${e(roundName(r.slug,ar()))}<small>${bdi(r.ties.length)}</small></summary><ul>${r.ties.map(t=>tie(t)).join('')}</ul></details>`).join('');
  }
  function html(){
    const list=pick();if(!list.length)return `<div class="sp-empty">${icon('ball')}<h2>${e(L('لا توجد بطولات لها جدول ضمن ما تتابعه'))}</h2><p>${e(L('فعل «كل البطولات» من الأعلى، أو أضف دوريا من اهتماماتك.'))}</p><button type="button" class="btn btn-primary" data-sp="choose">${e(L('اهتماماتي الرياضية'))}</button></div>`;
    const chips=`<div class="sp-leagues" role="group" aria-label="${e(L('البطولة'))}">${list.map(l=>`<button type="button" data-sp="tableof" data-id="${e(l.id)}" data-key="l${e(l.id)}" aria-pressed="${l.id===league}">${e(name(l))}</button>`).join('')}</div>`,t=kept.get(league),l=list.find(x=>x.id===league);
    if(!t)return chips+`<div class="sp-wait" role="status"><span>${e(L('جار تحميل الجدول…'))}</span>${'<i></i>'.repeat(8)}</div>`;
    settle(t);const games=matches().filter(m=>m.league===league).length;
    const has={table:t.groups.length>0,tree:t.rounds.length>0},shown=tab&&has[tab]?tab:has.table&&(t.groups.some(g=>g.rows.some(r=>r.played))||!has.tree)&&!t.rounds.some(r=>r.ties.some(x=>x.legs.some(y=>y.state!=='soon'))) ?'table':has.tree?'tree':'table',live=matches().filter(m=>m.league===league&&m.state==='live');
    if(!has.table&&!has.tree)return chips+`<div class="sp-empty">${icon('ball')}<h2>${e(L(t.bad?'الجدول غير متاح الآن':'لا يوجد جدول معلن لهذه البطولة الآن'))}</h2><p>${e(t.bad?failed:L('سيظهر هنا تلقائيا عند صدور جدول أو أدوار لها.'))}</p>${t.bad?`<button type="button" class="btn btn-primary" data-sp="retable">${e(L('أعد المحاولة'))}</button>`:''}</div>`;
    const many=t.groups.length>1,stale=t.trouble?L('هذا آخر جدول محفوظ. المصدر لا يستجيب الآن.'):t.at?`${L('آخر تحديث')} ${clock(t.at)}`:'';
    return chips+`<div class="sp-table-head"><div><h2>${e(name(l))}</h2><p>${t.on?`<span class="sp-now-on">${e(L('مباشر'))}</span>`:''}${e([t.season,t.on&&!t.trouble?L('يتغير مع كل هدف. الترتيب محسوب بالنتائج الحالية.'):stale].filter(Boolean).join(' '))}</p></div>${games?`<button type="button" class="btn btn-secondary" data-sp="ofleague" data-id="${e(league)}">${icon('ball')}${e(L('مباريات البطولة'))} ${bdi(games)}</button>`:''}${has.table&&has.tree?`<div class="sp-range" role="group">${[['table',many?'المجموعات':'الجدول'],['tree','الأدوار الإقصائية']].map(([id,x])=>`<button type="button" data-sp="tab" data-id="${id}" aria-pressed="${shown===id}">${e(L(x))}</button>`).join('')}</div>`:''}${shown==='table'?`<label class="sp-search">${icon('search')}<input class="sp-in" type="search" data-sp="rowfind" data-key="rowfind" value="${e(find)}" placeholder="${e(L('ابحث عن فريق'))}" aria-label="${e(L('ابحث عن فريق'))}"></label>`:''}</div>`
      +(shown==='table'?`${legend(t)}<div class="${many?'sp-groups':'sp-one'}">${t.groups.map(g=>table(g,many,live)).join('')}</div>`:tree(t));
  }
  function press(w,b){
    const id=b.dataset.id;if(['tableof','tab','team','path'].includes(w))aim=null;
    if(w==='tableof'){league=id;open='';tab='';path='';find='';sort='place';fresh();redraw();}
    else if(w==='tab'){tab=id;redraw();}else if(w==='sort'){sort=sort===id?'place':id;redraw();}
    else if(w==='team'){const k=b.dataset.group+'|'+id;open=open===k?'':k;redraw();if(open)void team(id);}
    else if(w==='path'){path=path===id?'':id;redraw();}else if(w==='retable'){kept.delete(league);redraw();void load();}
    else if(w==='note'){const on=b.getAttribute('aria-pressed')==='true',box=b.closest('.sp-body');for(const x of box.querySelectorAll('[data-sp=note]'))x.setAttribute('aria-pressed',String(x===b&&!on));for(const r of box.querySelectorAll('tr[data-row]'))r.classList.toggle('is-dim',!on&&r.dataset.note!==id);}
    else return false;return true;
  }
  const still=()=>document.documentElement.dataset.motion==='off'||matchMedia('(prefers-reduced-motion:reduce)').matches;
  /** Rows glide to their new place, and the tree and the list of leagues stay where they were scrolled to. */
  const cells=box=>new Map([...box.querySelectorAll('tr[data-row] td[data-col]')].map(c=>[c.closest('tr').dataset.row+'|'+c.dataset.col,c]).concat([...box.querySelectorAll('.sp-tie b[data-sum]')].map(b=>[[...b.closest('.sp-tie').querySelectorAll('b[data-sum]')].map(x=>x.dataset.sum).join('|')+'|'+b.dataset.sum,b])));
  const before=box=>{places={said:new Map([...cells(box)].map(([k,c])=>[k,c.textContent])),rows:new Map([...box.querySelectorAll('tr[data-row]')].map(r=>[r.dataset.row,r.getBoundingClientRect().top+scrollY])),tree:box.querySelector('.sp-tree')?.scrollLeft,chips:box.querySelector('.sp-leagues')?.scrollLeft,league:box.querySelector('.sp-leagues [aria-pressed=true]')?.dataset.id};};
  function after(box){
    for(const x of box.querySelectorAll('[data-part]'))x.style.setProperty('--part',x.dataset.part);
    const was=places;places=null;const chips=box.querySelector('.sp-leagues'),tree=box.querySelector('.sp-tree');if(chips){if(was?.chips!==undefined)chips.scrollLeft=was.chips;if(was?.league!==league){const on=chips.querySelector('[aria-pressed=true]');if(on)chips.scrollLeft+=on.getBoundingClientRect().left-chips.getBoundingClientRect().left-(chips.clientWidth-on.offsetWidth)/2;}}
    if(tree){if(was?.tree!==undefined&&was.league===league)tree.scrollLeft=was.tree;drag(tree);}
    if(aim?.ready&&!aim.done&&land(box))return;
    if(still()||!was)return;const same=was.league===league;let n=0;
    // A number that changed lights up once.
    if(same)for(const [k,c] of cells(box))if(was.said.has(k)&&was.said.get(k)!==c.textContent)c.classList.add('is-new');
    for(const r of box.querySelectorAll('tr[data-row]')){const old=was.rows.get(r.dataset.row),d=old===undefined?0:old-r.getBoundingClientRect().top-scrollY;if(same&&old!==undefined){if(Math.abs(d)>1)r.animate([{transform:`translateY(${d}px)`},{transform:'none'}],{duration:700,easing:'cubic-bezier(.2,.8,.2,1)'});}else if(n<24)r.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:320,delay:n++*18,fill:'backwards',easing:'ease-out'});}
  }
  function drag(tree){let from=null;tree.addEventListener('pointerdown',ev=>{if(ev.pointerType==='mouse'&&ev.button===0)from={x:ev.clientX,left:tree.scrollLeft,moved:false};});
    tree.addEventListener('pointermove',ev=>{if(!from)return;const d=ev.clientX-from.x;if(!from.moved&&Math.abs(d)<6)return;if(!from.moved){from.moved=true;tree.setPointerCapture(ev.pointerId);tree.classList.add('is-held');}tree.scrollLeft=from.left-d;});
    const drop=()=>{if(from?.moved){tree.classList.remove('is-held');const stop=ev=>{ev.stopPropagation();ev.preventDefault();};tree.addEventListener('click',stop,true);setTimeout(()=>tree.removeEventListener('click',stop,true),0);}from=null;};tree.addEventListener('pointerup',drop);tree.addEventListener('pointercancel',()=>{from=null;tree.classList.remove('is-held');});}
  // --- the ways between a match and its place here
  const aimed=(g,r)=>aim?.group===g.name&&aim.keys?.includes(key(r)),tieKey=t=>t.teams.map(x=>x.id||x.name).join('~')+'~'+(t.legs[0]?.start||0),pairs=(t,m)=>m.home&&m.away&&(same(t.teams[0],m.home)&&same(t.teams[1],m.away)||same(t.teams[0],m.away)&&same(t.teams[1],m.home));
  /** Where a match stands in the table and in the tree of its competition. */
  function placeOf(m){
    const t=kept.get(m.league);if(!t||!m.home||!m.away)return {t,rows:[]};
    const all=t.groups.map(g=>({g,rows:[m.home,m.away].map(s=>g.rows.find(r=>same(r,s))||null)})).filter(x=>x.rows.some(Boolean)).sort((a,b)=>b.rows.filter(Boolean).length-a.rows.filter(Boolean).length)[0];
    let hit=null;for(const r of t.rounds)for(const x of r.ties)if(pairs(x,m)&&x.legs.some(l=>Math.abs(l.start-m.start)<NEAR))hit={round:r,tie:x};return {t,group:all?.g,rows:all?.rows||[],...hit};
  }
  const stepOf=r=>r.was&&r.was!==r.place?` <u class="${r.was>r.place?'is-up':'is-less'}">${r.was>r.place?'▲':'▼'}${Math.abs(r.was-r.place)}</u>`:'';
  /** The words beside a team: its place, and its group when there are several. */
  function rank(m,n){const x=placeOf(m),r=x.t?.groups.map(g=>({g,r:g.rows.find(r=>same(r,n?m.away:m.home))})).find(y=>y.r);if(!r||!r.g.rows.some(q=>q.played))return '';const g=x.t.groups.length>1?groupName(r.g.name,ar()):'';return `${g?e(g)+' ':''}${e(L('المركز'))} <bdi>${r.r.place}</bdi>${stepOf(r.r)}`;}
  function about(m){
    const x=placeOf(m),lg=m.league,form=x.rows.map(r=>r&&results.get(lg+'/'+r.id)?.list.slice(0,5).map(q=>q)||[]);if(!x.t)void need([lg]);for(const r of x.rows)if(r&&/^\d+$/.test(r.id)&&!results.has(lg+'/'+r.id))void team(r.id,lg);
    return {has:every().some(l=>l.id===lg),waiting:!x.t&&every().some(l=>l.id===lg),live:x.t?.on,group:x.group,groupName:x.group&&x.t.groups.length>1?groupName(x.group.name,ar()):'',rows:x.rows,form,tie:x.tie,round:x.round?roundName(x.round.slug,ar()):'',tieHtml:x.tie?tie(x.tie,lg):''};
  }
  const reset=id=>{league=guest=id;open='';path='';find='';sort='place';tab='';aim=null;};
  /** Opens the competition of a match where its teams stand: both, or the one that was pressed. */
  function goto(m,{n,to=''}={}){reset(m.league);aim={m,n,to};fresh();}
  function goRow(id,row){reset(id);const at=row.indexOf('|');aim={row:{group:row.slice(0,at),key:row.slice(at+1)}};fresh();}
  function goPath(id,team){reset(id);aim={path:team};fresh();}
  function settle(t){
    if(!aim||aim.ready)return;aim.ready=true;
    if(aim.row){tab='table';aim.group=aim.row.group;aim.keys=[aim.row.key];open=aim.group+'|'+aim.row.key;void team(aim.row.key);return;}
    if(aim.path){tab='tree';path=aim.path;const x=[...t.rounds].reverse().flatMap(r=>r.ties).find(x=>x.teams.some(s=>s.id===path));if(x)aim.tie=tieKey(x);return;}
    const x=placeOf(aim.m);tab=aim.to||(x.tie?'tree':x.rows.some(Boolean)?'table':'');
    if(tab==='tree'&&x.tie){aim.tie=tieKey(x.tie);const side=aim.n===undefined?null:x.tie.teams.find(s=>same(s,aim.n?aim.m.away:aim.m.home));if(side?.id)path=side.id;}
    else if(x.group){const r=aim.n===undefined?null:x.rows[aim.n];aim.group=x.group.name;aim.order=x.rows.map(q=>q&&key(q));aim.keys=(r?[r]:x.rows.filter(Boolean)).map(key);if(r){open=x.group.name+'|'+key(r);void team(key(r));}}
  }
  /** Brings the teams that were asked for before the eye, and lets their crests come down on them. */
  function land(box){
    aim.done=true;const row=k=>k&&box.querySelector(`tr[data-row="${CSS.escape(aim.group+'|'+k)}"]`);
    if(aim.tie){
      const li=box.querySelector(`[data-tie="${CSS.escape(aim.tie)}"]`);if(!li)return false;li.scrollIntoView({block:'center',inline:'center',behavior:'instant'});li.classList.add('is-arrived');
      const x=aim.m&&placeOf(aim.m).tie,turned=x&&!same(x.teams[0],aim.m.home),b=[...li.querySelectorAll('[data-sp=path] .sp-badge')];arrive(turned?b.reverse():b,li);return true;
    }
    const rows=(aim.keys||[]).map(row).filter(Boolean);if(!rows.length)return false;const a=rows[0].getBoundingClientRect(),b=rows.at(-1).getBoundingClientRect(),top=Math.min(a.top,b.top),end=Math.max(a.bottom,b.bottom),tall=end-top>innerHeight*.7;
    bring((tall?a.top+a.height/2:(top+end)/2)-innerHeight*(aim.keys.length===1?.32:.5));for(const r of rows)r.classList.add('is-arrived');
    arrive((aim.order||aim.keys).map(k=>aim.keys.includes(k)?row(k)?.querySelector('.sp-badge'):null),rows[0]);return true;
  }
  /** Finds what was asked for, and gives what is kept of the competition that is open. For a page that draws it in its own way. */
  const look=()=>{const list=pick(),t=kept.get(league);if(t)settle(t);return {list,t,league,tab,path,failed,aim};};
  return {look,playsNow:(r,t=league)=>matches().some(m=>m.league===t&&m.state==='live'&&(same(r,m.home)||same(r,m.away))),results:(id,at=league)=>{void team(id,at);return results.get(at+'/'+id);},matchIn,tieKey,need,get,rank,about,goto,goRow,goPath,placeOf,kept:id=>kept.get(id),state:()=>({league,tab,open,sort,find,path,guest,aim:aim&&{...aim,done:true}}),restore(s){({league,tab,open,sort,find,path,guest,aim}=s);fresh();},
    /** The match of the board that a row is playing now. */
    rowMatch(b){const r=kept.get(league)?.groups.find(g=>g.name===b.dataset.group)?.rows.find(r=>key(r)===b.dataset.id);return r&&matches().find(m=>m.league===league&&m.state==='live'&&(same(r,m.home)||same(r,m.away)));},
    crests:()=>aim?.tie?[...document.querySelectorAll(`.sp-body [data-tie="${CSS.escape(aim.tie)}"] [data-sp=path] .sp-badge`)]:(aim?.order||aim?.keys||[]).map(k=>document.querySelector(`.sp-body tr[data-row="${CSS.escape(aim.group+'|'+k)}"] .sp-badge`)),
    sortBy(k){sort=k;redraw();},tab(k){tab=k;aim=null;redraw();},html,press,fresh,shown:()=>league,before,after,typed:v=>{find=v.trim();redraw();},show:id=>{reset(id);fresh();}};
}
