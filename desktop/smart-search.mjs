/** Smart search. A language model turns what was said into conditions; the titles come from the library on this computer,
 *  so nothing it says can add a title that is not there. */
import {aliasKey} from '../public/shared/multilingual.js';
import {cleanTitle} from '../public/shared/media-identity.js';
import {castNames} from '../public/shared/cast-search.js';
import {workFacts} from './library-filters.mjs';

const GENRES={comedy:/كوميد|كومد|comed|comic/,action:/اكشن|حرك[ةه]|\baction\b|accion|azione/,drama:/درام|dram/,crime:/جريم|جرائم|crim/,horror:/رعب|horror|horreur|terror/,romance:/رومان|romanc|romant/,
  thriller:/اثار|تشويق|thriller|suspense/,scifi:/خيال علمي|sci[ -]?fi|science[ -]fiction|ciencia ficcion|fantascienza/,fantasy:/فانتازيا|خيال(?! علمي)|fantas[yií]|fantastique/,adventure:/مغامر|adventur|aventur|avventur/,
  animation:/رسوم|انيمي|كرتون|animat|animac|anime/,family:/عائلي|اطفال|family|famil|kids/,documentary:/وثائق|documentar|documental/,war:/حرب|حروب|\bwar\b|guerr/,history:/تاريخ|histor/,mystery:/غموض|myster|mister/,
  music:/موسيق|غنائ|music/,western:/غرب امريكي|ويسترن|western/,sport:/رياض|sport/,religious:/ديني|اسلامي|religio/};
export const genreKeys=Object.keys(GENRES);
const plain=value=>String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065fـ]/g,'').normalize('NFC').replace(/[أإآ]/g,'ا');
const genreMemo=new Map();
export function genresOf(text){
  const key=String(text||'');let hit=genreMemo.get(key);
  if(!hit){const p=plain(key);hit=genreKeys.filter(k=>GENRES[k].test(p));if(genreMemo.size>6000)genreMemo.clear();genreMemo.set(key,hit);}
  return hit;
}
const words=max=>({type:'array',items:{type:'string'},maxItems:max}),whole={type:'integer'};
const properties={action:{type:'string',enum:['find','open']},continues:{type:'boolean'},type:{type:'string',enum:['movie','series','live','all']},titles:words(5),like:words(3),people:words(6),
  genres:{type:'array',items:{type:'string',enum:genreKeys},maxItems:5},without:{type:'array',items:{type:'string',enum:genreKeys},maxItems:5},countries:words(8),languages:words(4),
  year_from:whole,year_to:whole,minutes_min:whole,minutes_max:whole,rating_min:{type:'number'},season:whole,episode:whole,story:{type:'string'},sort:{type:'string',enum:['match','newest','oldest','rating']}};
// Strict schemas accept no limits on arrays; the limits are applied to the answer below.
const strict=Object.fromEntries(Object.entries(properties).map(([k,{maxItems,...v}])=>[k,v]));
export const planSchema={type:'object',properties:strict,required:Object.keys(strict),additionalProperties:false};
export const planRules=year=>`You turn a request about a personal film, series and TV channel library into search conditions. People write or speak Egyptian Arabic, other Arabic dialects, or English, sometimes with speech recognition mistakes. The year is ${year}.
Return JSON only. You never see the library and never recommend titles: the app searches it.
- action: "open" only when they ask to open or play one named work, episode or channel; otherwise "find".
- type: "movie", "series", "live" (TV channel), or "all" when not said.
- titles: only for a work or channel that they name: its usual spellings in Arabic and in English. Never a title that they did not name.
- like: a work named only as an example ("something like X"): its spellings. Then also fill genres and story with what that work is like, and never put it in titles.
- people: actors or directors that they name, each in Arabic and in English spelling.
- genres / without: wanted and unwanted genres.
- countries: ISO 3166 alpha-2 codes. languages: ISO 639-1 codes, only when a language is asked for.
- year_from, year_to, minutes_min, minutes_max, rating_min, season, episode: 0 when not said. "قديم" (old) means year_to 1990; "جديد" (new) means year_from ${year-3}. "أقل من ساعتين" means minutes_max 119.
- story: plot, subject or mood in a few English words, then the same in Arabic; empty when genres and the other fields already say everything.
- sort: "match" unless they ask for newest, oldest or best rated.
- continues: true when the request only makes sense together with the previous one ("newer than those", "but funnier"). Then return the previous conditions with the change applied. Otherwise start afresh and ignore the previous one.`;
const text=(v,max)=>String(v??'').replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
const texts=(v,n)=>[...new Set((Array.isArray(v)?v:[]).map(x=>text(x,90)).filter(Boolean))].slice(0,n);
const num=(v,lo,hi)=>{const n=Number(v);return Number.isFinite(n)&&n>=lo&&n<=hi?n:0;};
/** Only what the search understands is kept, whatever the model wrote. */
export function readPlan(raw){
  const r=raw&&typeof raw==='object'?raw:{},set=v=>texts(v,5).filter(g=>genreKeys.includes(g)),genres=set(r.genres);
  const p={action:r.action==='open'?'open':'find',continues:r.continues===true,type:['movie','series','live'].includes(r.type)?r.type:'all',titles:texts(r.titles,5),like:texts(r.like,3),people:texts(r.people,6),
    genres,without:set(r.without).filter(g=>!genres.includes(g)),countries:texts(r.countries,8).map(c=>c.toUpperCase()).filter(c=>/^[A-Z]{2}$/.test(c)),languages:texts(r.languages,4).map(c=>c.toLowerCase()).filter(c=>/^[a-z]{2}$/.test(c)),
    year_from:Math.trunc(num(r.year_from,1880,2100)),year_to:Math.trunc(num(r.year_to,1880,2100)),minutes_min:Math.trunc(num(r.minutes_min,1,1440)),minutes_max:Math.trunc(num(r.minutes_max,1,1440)),rating_min:num(r.rating_min,0.1,10),
    season:Math.trunc(num(r.season,1,200)),episode:Math.trunc(num(r.episode,1,5000)),story:text(r.story,240),sort:['newest','oldest','rating'].includes(r.sort)?r.sort:'match'};
  if(p.year_from&&p.year_to&&p.year_from>p.year_to)[p.year_from,p.year_to]=[p.year_to,p.year_from];
  if(p.minutes_max&&p.minutes_min>p.minutes_max)p.minutes_min=0;
  if((p.season||p.episode)&&p.type==='all')p.type='series';
  if(p.action==='open'&&!p.titles.length)p.action='find';
  return p;
}
export const emptyPlan=p=>!(p.titles.length||p.like.length||p.people.length||p.genres.length||p.without.length||p.countries.length||p.languages.length||p.year_from||p.year_to||p.minutes_min||p.minutes_max||p.rating_min||p.story||p.sort!=='match'||p.type!=='all');
/** What is sent: the words that were said and, for a follow-up, the conditions before them. */
export function planInput(q,previous){
  const out=[];if(previous?.q&&previous.plan)out.push({role:'user',content:text(previous.q,500)},{role:'assistant',content:JSON.stringify(readPlan(previous.plan))});
  out.push({role:'user',content:text(q,500)});return out;
}
const named=(names,keys)=>{let best=0;for(const name of names){const n=aliasKey(cleanTitle(name));if(!n)continue;for(const k of keys){if(n===k)return 3;if(k.length>2&&(' '+n+' ').includes(' '+k+' '))best=Math.max(best,n.startsWith(k)?2:1.4);else if(n.length>3&&(' '+k+' ').includes(' '+n+' '))best=Math.max(best,1);}}return best;};
const keysOf=list=>[...new Set(list.map(n=>aliasKey(cleanTitle(n))).filter(Boolean))];

/** groups: one entry for a work with all its copies. `cast(source)` and `near` (story likeness, 0 to 1) come from the indexes. */
export function searchWorks(groups,plan,{factOf=()=>null,ownOf=()=>null,cast=()=>'',near=new Map(),limit=40,credited=null}={}){
  const titles=keysOf(plan.titles),like=keysOf(plan.like),people=keysOf(plan.people),sure=[],open=[];
  for(const g of groups){
    if(plan.type!=='all'?g.type!==plan.type:g.type==='live'&&!titles.length)continue;
    const live=g.type==='live',title=titles.length?named([g.name,...g.sources.map(s=>s.name)],titles):0;if(titles.length&&!title)continue;
    if(like.length&&named([g.name],like)===3)continue;
    const w=workFacts(g,factOf,ownOf),unknown=[],facts=g.sources.map(factOf).filter(Boolean);
    const minutes=facts.map(f=>f.minutes).find(Boolean)||g.sources.map(s=>s.minutes).find(Boolean)||0;
    const genres=[...new Set([...facts.map(f=>f.genre),...g.sources.map(s=>s.genre)].flatMap(genresOf))];
    if(live&&(plan.genres.length||plan.countries.length||plan.people.length||plan.year_from||plan.year_to)&&!titles.length)continue;
    if(!live){
      // A condition that fails removes the work; one that cannot be checked puts it after the others.
      const check=(wanted,has,ok,name)=>{if(!wanted)return true;if(!has){unknown.push(name);return true;}return ok();};
      if(!check(plan.year_from||plan.year_to,w.year,()=>(!plan.year_from||w.year>=plan.year_from)&&(!plan.year_to||w.year<=plan.year_to),'year'))continue;
      if(!check(plan.minutes_min||plan.minutes_max,minutes,()=>minutes>=plan.minutes_min&&(!plan.minutes_max||minutes<=plan.minutes_max),'minutes'))continue;
      if(!check(plan.rating_min,w.rating,()=>w.rating>=plan.rating_min,'rating'))continue;
      if(!check(plan.countries.length,w.country.length,()=>w.country.some(c=>plan.countries.includes(c)),'country'))continue;
      if(!check(plan.languages.length,w.lang,()=>plan.languages.includes(w.lang),'language'))continue;
      if(plan.without.some(x=>genres.includes(x)))continue;
      if(plan.genres.length&&!like.length&&!check(true,genres.length,()=>plan.genres.some(x=>genres.includes(x)),'genre'))continue;
    }
    let actor='';
    if(people.length){
      if(credited)actor=g.sources.map(credited).find(Boolean)||'';
      else for(const s of g.sources){actor=castNames(cast(s)).find(n=>{const k=aliasKey(n);return people.some(p=>k===p||p.includes(' ')&&(' '+k+' ').includes(' '+p+' '));})||'';if(actor)break;}
      if(!actor)continue;
    }
    const shared=plan.genres.filter(x=>genres.includes(x)),story=Math.max(0,...g.sources.map(s=>near.get(s.profile+'|'+s.type+'|'+s.id)||0));
    if((like.length||plan.story&&!titles.length&&!people.length&&!plan.genres.length)&&story<.3&&!(like.length&&shared.length))continue;
    const score=title*4+(plan.genres.length?shared.length/plan.genres.length:0)+story*2.4+w.rating*.09+Math.min(3,g.sources.length)*.02-(like.length&&!shared.length?.6:0);
    const {unknown:_,...rest}=g;
    (unknown.length?open:sure).push({score,year:w.year,rating:w.rating,row:{...rest,facts:{rating:w.rating,year:w.year,minutes,country:w.country,lang:w.lang,genres,shared,actor,near:story>=.34,unknown}}});
  }
  const by={newest:(a,b)=>b.year-a.year,oldest:(a,b)=>(a.year||9999)-(b.year||9999),rating:(a,b)=>b.rating-a.rating,match:()=>0}[plan.sort],order=(a,b)=>by(a,b)||b.score-a.score;
  // Asked by name: other works that only contain the name step aside when the named one is here.
  const exact=titles.length?sure.filter(x=>x.score>=12):[],first=plan.action==='open'&&exact.length?exact:sure;
  first.sort(order);open.sort((a,b)=>a.row.facts.unknown.length-b.row.facts.unknown.length||order(a,b));
  const rows=first.slice(0,limit),rest=plan.action==='open'&&exact.length?[]:open.slice(0,Math.max(0,Math.min(limit-rows.length,rows.length?12:24)));
  return {rows:rows.map(x=>x.row),unsure:rest.map(x=>x.row),total:first.length,open:open.length};
}
