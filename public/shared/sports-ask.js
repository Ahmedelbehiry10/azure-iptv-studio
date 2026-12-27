// Matches as the assistant speaks of them: which ones were asked for, which stand in front, and what is said about each.
// Nothing here draws or fetches, so all of it can be tried without the app.
const DAY=864e5,two=n=>String(n).padStart(2,'0');
export const plainWords=s=>String(s||'').normalize('NFKD').replace(/[\u064b-\u065f\u0670\u0640\u0300-\u036f]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const bare=w=>w.replace(/^(?:وال|بال|لل|ال)(?=.{3})/,'');
const EMPTY=new Set('ما هي هذه هذا الغد امس ارني اخبرني غد غدا الان جاريه قادمه تاليه موعد موعدها ده دا دي this that فكرني فكريني ذكرني نبهني قبل بماتش بماتشات بمباراه بمباريات بمباره remind about before ماتش ماتشات مباراه مباريات مباره لقاء فريق نادي ضد مع و في على اللي الي بتاع بتاعه بكره بكرا النهارده النهاردا انهارده اليوم امبارح دلوقتي الان الاسبوع اسبوع الشهر شهر شغل شغلي شغللي افتح هات هاتلي وريني عاوز عايز اتفرج تفرج ايه ايه مين امتي الساعه نتيجه نتايج نتائج كام قناه قنوات جدول مواعيد ميعاد موعد مباشر شغاله شغال بيلعب بيلعبوا هيلعب يلعب كوره الكوره كره القدم لو سمحت من فضلك يا match matches game games vs v versus and the of on in is are at today tonight tomorrow now live week month play show watch open me my what which who when time score result results channel fixtures football please against yesterday matchs quels quel en ce moment aujourd hui demain partita partite quali oggi ora adesso domani partido partidos que hay ahora hoy manana'.split(' ').flatMap(w=>[w,bare(w)]));
/** The words of a request that name a team or a competition. */
export const wantedWords=text=>plainWords(text).split(' ').filter(w=>w&&!EMPTY.has(w)&&!EMPTY.has(bare(w))&&!/^\d{1,2}$/.test(w)).map(bare);
export const dayOf=(ms,add=0)=>{const d=new Date(ms);return new Date(d.getFullYear(),d.getMonth(),d.getDate()+add).getTime();};
const namesOf=(m,info)=>[m.home?.name,m.home?.en,m.away?.name,m.away?.en,m.title,info?.name,info?.en].map(plainWords).filter(Boolean);
/** How well a match fits the words: a whole name counts more than a part of one. 0 when it does not. */
export function fits(m,words,info){
  if(!words.length)return 1;const names=namesOf(m,info).map(n=>n.split(' ').map(bare));let sum=0;
  for(const w of words){let best=0;for(const n of names){if(n.length===1&&n[0]===w)best=Math.max(best,3);else if(n.includes(w))best=Math.max(best,2);else if(w.length>3&&n.some(x=>x.startsWith(w)||x.length>3&&w.startsWith(x)))best=Math.max(best,1);}if(!best)return 0;sum+=best;}
  return sum;
}
const NATIONAL=/^منتخب(?:ات|نا)?$|^national$/;
export const WHEN=['live','today','tomorrow','week','month','yesterday'];
function within(m,when,now){
  if(when==='live')return m.state==='live';if(when==='yesterday')return m.start>=dayOf(now,-1)&&m.start<dayOf(now);
  if(when==='today')return m.state==='live'||m.start>=dayOf(now)&&m.start<dayOf(now,1);if(when==='tomorrow')return m.start>=dayOf(now,1)&&m.start<dayOf(now,2);
  return m.start>=dayOf(now)&&m.start<dayOf(now,when==='week'?7:32);
}
const LIVELY={live:0,soon:1,over:2,off:3};
/** The matches that were asked for. Without a name only what the person follows; with one, all that the app knows of. */
export function askedFor(matches,{when='today',text='',leagues={},order=[],follows=()=>true,now=Date.now()}={}){
  // "منتخب مصر": the word says which side of the country is meant and is part of no name.
  const all=wantedWords(text),national=all.some(w=>NATIONAL.test(w)),words=all.filter(w=>!NATIONAL.test(w)),place=id=>{const i=order.indexOf(id);return i<0?1e4:i;};matches=national?matches.filter(m=>leagues[m.league]?.nations):matches;let list=matches.filter(m=>within(m,when,now)).map(m=>({m,fit:fits(m,words,leagues[m.league]),mine:follows(m)})).filter(x=>x.fit&&(words.length||national||x.mine));
  // Several words that fit no match together: the best that each does alone.
  if(!list.length&&words.length>1)list=matches.filter(m=>within(m,when,now)).map(m=>({m,fit:Math.max(...words.map(w=>fits(m,[w],leagues[m.league]))),mine:follows(m)})).filter(x=>x.fit>1);
  return list.sort((a,b)=>b.fit-a.fit||b.mine-a.mine||LIVELY[a.m.state]-LIVELY[b.m.state]||dayOf(a.m.start)-dayOf(b.m.start)||place(a.m.league)-place(b.m.league)||a.m.start-b.m.start).map(x=>x.m);
}
/** Those that the section puts in front: what is on now, then what comes next, favourite teams first. */
export function inFront(matches,{order=[],teams=[],now=Date.now(),most=6}={}){
  const place=id=>{const i=order.indexOf(id);return i<0?1e4:i;},mine=new Set(teams.map(plainWords)),liked=m=>m.fav||[m.home,m.away].some(t=>t&&mine.has(plainWords(t.name)))?0:1;
  const open=matches.filter(m=>m.home&&m.away&&(m.state==='live'||m.state==='soon'&&m.start>now-3e5&&!m.unsure)),near=open.filter(m=>m.state==='live'||m.start<now+1.5*DAY),list=near.length?near:open;
  return [...list].sort((a,b)=>LIVELY[a.state]-LIVELY[b.state]||liked(a)-liked(b)||(a.state==='soon'?dayOf(a.start)-dayOf(b.start):0)||place(a.league)-place(b.league)||a.start-b.start).slice(0,most);
}
/** How long until it begins: whole days are told in words by the page, the rest runs as a clock. */
export function untilStart(ms){const s=Math.max(0,Math.floor(ms/1000));return {days:Math.floor(s/86400),clock:[Math.floor(s%86400/3600),Math.floor(s%3600/60),s%60].map(two).join(':'),over:s===0};}
const SPORT=/(?:^|\s)(?:ب|بال|ال)?(?:ماتش|ماتشات|مباراه|مباريات|مباره|match(?:es|s)?|fixtures?|partit[ae]|partidos?)(?=\s|$)|(?:^|\s)(?:نتيجه|نتايج|نتائج|score)(?=\s|$)|مين بيلعب|who (?:is|s) playing/;
/** A plain request about matches, understood without any model. null when it is not one. */
export function sportsRequest(q){
  const t=plainWords(q);if(!SPORT.test(t))return null;
  const when=/بكره|بكرا|(?:^| )(?:ال)?غدا?(?= |$)|tomorrow|demain|domani|manana/.test(t)?'tomorrow':/امبارح|(?:^| )(?:ال)?امس(?= |$)|yesterday/.test(t)?'yesterday':/اسبوع|week/.test(t)?'week':/شهر|month/.test(t)?'month':/دلوقتي|الان|شغال|جاريه|(?:^| )(?:now|live|moment|ora|adesso|ahora)(?= |$)/.test(t)?'live':'';
  return {remind:/^(?:فكرني|فكريني|ذكرني|نبهني|remind|rappelle|ricordami|recuerdame)(?=\s|$)/.test(t),when,text:wantedWords(q).join(' '),result:/نتيجه|نتايج|نتائج|score|result/.test(t),play:/^(?:شغل\S*|افتح|عاوز اتفرج|عايز اتفرج|play|watch|open)(?=\s|$)/.test(t)};
}
/** Minutes counted as Arabic says them. */
export const minutesAr=s=>s.replace(/(^|\D)(\d+) دقيقة/g,(_,p,n)=>p+(n==='1'?'دقيقة':n==='2'?'دقيقتين':n>=3&&n<=10?n+' دقائق':n+' دقيقة'));
export const fill=(line,values)=>minutesAr(line.replace(/\{(\w+)\}/g,(_,k)=>values[k]??''));

// --- the tables and the trees of the cups
const TABLE_WORDS=new Set('ترتيب ترتيبه ترتيبهم جدول جداول مخطط مخططات شجره مركز المركز مراكز مكان نقط نقاط نقطه مجموعه مجموعات ادوار دور اقصائيه مشوار مشواره موقف متصدر المتصدر الاول هبوط standings standing table tables bracket knockout tree position place rank ranking points group groups route leader classement classifica clasificacion tabla fi feen فين كام وصل'.split(' ').flatMap(w=>[plainWords(w),bare(plainWords(w))]));
const GENERIC=new Set('دوري كاس بطوله دوريات league cup liga ligue serie championship premier division'.split(' ')),COUNTS={played:'played',won:'won',drawn:'drawn',lost:'lost',goals:'goals',against:'against',points:'points',diff:'diff',place:'place'};
const nameWords=s=>plainWords(s).split(' ').filter(Boolean).map(bare),near=(a,b)=>a===b||a.length>3&&b.startsWith(a)||b.length>3&&a.startsWith(b)&&a.length-b.length<3;
/** Which competition, and which team in it, the words mean. `rowsOf` gives the teams of a competition, and one that `fits` comes first when only a team was named. */
export async function findTable(text,{leagues,matches=[],shown='',mine=[],rowsOf,fits=()=>true}){
  const words=wantedWords(text).filter(w=>!TABLE_WORDS.has(w)),place=id=>{const i=mine.indexOf(id);return i<0?1e4:i;};if(!words.length)return leagues.some(l=>l.id===shown)?{id:shown,team:''}:mine.length&&leagues.some(l=>mine.includes(l.id))?{id:leagues.find(l=>mine.includes(l.id)).id,team:''}:{id:'',team:'',choices:leagues.slice(0,8)};
  const whoIs=(names,ws)=>ws.length&&names.some(n=>{const p=nameWords(n);return ws.every(w=>p.some(x=>near(w,x)));}),label=t=>t.name||t.en;
  const pick=async(id,ws)=>{if(!ws.length)return '';const hits=(await rowsOf(id)).filter(t=>whoIs([t.name,t.en],ws)).sort((a,b)=>label(a).length-label(b).length);return hits[0]?label(hits[0]):'';};
  const generic=words.some(w=>GENERIC.has(w)),best=leagues.map(l=>{const [n,p]=[l.name,l.en].map(n=>{const p=nameWords(n);return [words.filter(w=>p.some(x=>near(w,x))),p];}).sort((a,b)=>b[0].length-a[0].length)[0];return {l,hit:n,own:n.filter(w=>!GENERIC.has(w)),parts:p.length};}).filter(x=>x.own.length).sort((a,b)=>b.hit.length-a.hit.length||a.parts-b.parts||place(a.l.id)-place(b.l.id));
  const teams=async ws=>{const ids=[...new Set(matches.filter(m=>m.home&&m.away&&[m.home,m.away].some(t=>whoIs([t.name,t.en],ws))).map(m=>m.league))].filter(id=>leagues.some(l=>l.id===id)),order=[...ids.sort((a,b)=>place(a)-place(b)||leagues.findIndex(l=>l.id===a)-leagues.findIndex(l=>l.id===b)),...mine.filter(id=>!ids.includes(id)&&leagues.some(l=>l.id===id))].slice(0,10);if(shown&&leagues.some(l=>l.id===shown)){order.splice(order.indexOf(shown),order.includes(shown)?1:0);order.unshift(shown);}const found=await Promise.all(order.slice(0,6).map(id=>pick(id,ws).catch(()=>''))),good=found.findIndex((t,i)=>t&&fits(order[i])),at=good<0?found.findIndex(Boolean):good;return at<0?null:{id:order[at],team:found[at]};};
  // "المصري" alone is a club, "الدوري المصري" is a competition.
  if(!generic&&!(best[0]&&best[0].hit.length===words.length&&(words.length>1||best[0].parts===1))){const hit=await teams(words);if(hit)return hit;}
  if(best.length){const top=best[0],rest=words.filter(w=>!top.hit.includes(w)&&!GENERIC.has(w)),team=await pick(top.l.id,rest).catch(()=>'');if(!rest.length||team)return {id:top.l.id,team};
    for(const x of best.slice(1,4)){const left=words.filter(w=>!x.hit.includes(w)&&!GENERIC.has(w)),t=left.length?await pick(x.l.id,left).catch(()=>''):'';if(t)return {id:x.l.id,team:t};}}
  const only=words.filter(w=>!GENERIC.has(w)),hit=only.length?await teams(only):null;if(hit)return hit;
  return {id:'',team:'',...(generic&&!only.length?{choices:leagues.filter(l=>mine.includes(l.id)).slice(0,8)}:{})};
}
const goalsOf=r=>r.goals-r.against;
/** A table in short lines. With a team only its group, itself and the ones beside it. */
export function tableText(groups,{who,team='',by='',groupName=x=>x,noteName=()=>''}){
  const line=r=>`${r.place}. ${who(r)}: ${r.points} points, played ${r.played}, won ${r.won}, drawn ${r.drawn}, lost ${r.lost}, goals ${r.goals}-${r.against}${r.note||r.tone?`, ${noteName(r)}`:''}${r.live?`, playing now against ${r.live.with} ${r.live.score[0]}-${r.live.score[1]}`:''}${r.was&&r.was!==r.place?`, was ${r.was} before the matches of now`:''}`;
  const list=team?groups.filter(g=>g.rows.some(r=>who(r)===team)):groups,most=list.length>1?4:24;
  return list.slice(0,16).map(g=>{let rows=[...g.rows];const at=rows.findIndex(r=>who(r)===team);if(at>=0)rows=rows.filter((r,i)=>i===0||Math.abs(i-at)<3);else if(COUNTS[by]&&by!=='place')rows.sort((a,b)=>(by==='diff'?goalsOf(b)-goalsOf(a):b[by]-a[by])*(['lost','against'].includes(by)?-1:1));return {...(groupName(g.name)?{group:groupName(g.name)}:{}),of:g.rows.length,...(at>=0?{team}:{}),rows:rows.slice(0,most).map(line)};});
}
/** The rounds of a cup in short lines, the latest first. With a team only its own way. */
export function treeText(rounds,{who,team='',roundName=x=>x}){
  const side=t=>t.id?who(t):'not known yet',one=t=>{const played=t.legs.filter(l=>l.score.every(n=>n!==null)),sum=n=>played.reduce((a,l)=>a+l.score[n],0),live=t.legs.some(l=>l.state==='live');return `${side(t.teams[0])} - ${side(t.teams[1])}: ${played.length?`${sum(0)}-${sum(1)}${live?' now':''}`:new Date((t.legs[0]||{}).start||0).toDateString()}${t.winner!==null&&t.winner!==undefined?`, ${side(t.teams[t.winner])} went through`:''}`;};
  let left=40;return [...rounds].reverse().map(r=>({round:roundName(r.slug),ties:r.ties.filter(t=>!team||t.teams.some(x=>x.id&&who(x)===team)).slice(0,Math.max(0,left)).map(t=>{left--;return one(t);})})).filter(r=>r.ties.length);
}
/** A plain request about a table or a tree, understood without any model. null when it is not one. */
export function tableRequest(q){
  const t=' '+plainWords(q)+' ';if(!/ (?:ال)?(?:ترتيب\S*|مخطط\S*|مركز|جدول (?:ال)?(?:دوري|كاس|بطوله|ترتيب)|standings?|bracket|classement|classifica|clasificacion) /.test(t)||/ (?:رتب\S*|playlist|قايمه|قائمه) /.test(t))return null;
  return {view:/ (?:ال)?(?:مخطط\S*|bracket) /.test(t)?'tree':'table',text:String(q).trim()};
}
