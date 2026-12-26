// The standings and the knockout rounds of the competitions, from the same public pages as the matches, kept on this computer.
import {readFile,writeFile,rename} from 'node:fs/promises';import {join} from 'node:path';
import {AGENT} from './sports-sources.mjs';import {byId} from './sports-leagues.mjs';import {team,nationOf} from './sports-join.mjs';
const MIN=6e4,HOUR=60*MIN,API='https://site.api.espn.com/apis';
/** The number of a competition on the second page. For the Arab ones it is the table itself; for the others it teaches the Arabic names of the teams. */
const YK={egy1:160,egy2:267,egyleague:240,mar1:103,tun1:210,qat1:180,uae1:104,ksa1:102,cafcl:87,cafcc:70,acl:86,eng1:93,esp1:101,ita1:100,fra1:95,ger1:98,por1:194,tur1:233,ucl:105,uel:129,uecl:238};
const words=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&#39;|&quot;/g,"'").replace(/\s+/g,' ').trim(),https=u=>/^https:\/\//.test(u||'')?u:'';
/** What a place in the table leads to. The words of the source are many; what they mean is one of five. */
export function toneOf(note){
  const t=String(note||'');if(!t)return '';if(/relegat/i.test(t)&&!/playoff/i.test(t)&&!/^[A-D]: (?!Relegat)/.test(t))return 'down';if(/relegation.*playoff/i.test(t))return 'risk';if(/eliminated/i.test(t))return 'out';
  if(/best .*(?:3rd|third|8|runner)|possible|playoff|unseeded|conference|qualifying|sudamericana/i.test(t))return 'maybe';if(/europa/i.test(t))return 'second';return 'up';
}
export function readStandings(data){
  const groups=[];for(const c of data?.children||(data?.standings?[data]:[])){
    const rows=(c.standings?.entries||[]).map((x,i)=>{const n=Object.fromEntries((x.stats||[]).map(s=>[s.name,Number(s.value)||0])),note=x.note?.description||'';
      return {id:/^\d+$/.test(x.team?.id)?x.team.id:'',en:words(x.team?.displayName||x.team?.name),logo:https(x.team?.logos?.[0]?.href),place:n.rank||i+1,played:n.gamesPlayed||0,won:n.wins||0,drawn:n.ties||0,lost:n.losses||0,goals:n.pointsFor||0,against:n.pointsAgainst||0,points:n.points||0,...(note?{note,tone:toneOf(note)}:{})};}).filter(r=>r.en).sort((a,b)=>a.place-b.place);
    // Places are counted anew when the source leaves them all the same.
    if(new Set(rows.map(r=>r.place)).size<rows.length)rows.sort((a,b)=>b.points-a.points||b.goals-b.against-a.goals+a.against||b.goals-a.goals).forEach((r,i)=>{r.place=i+1;});
    if(rows.length)groups.push({name:words(c.name),rows});}
  return {season:words(data?.children?.[0]?.standings?.seasonDisplayName||data?.seasons?.[0]?.displayName).match(/\d{4}(?:[-/]\d{2,4})?/)?.[0]||'',groups:groups.length>1?groups.sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true})):groups};
}
export function readYallakoraTable(html){
  const part=String(html).split(/<section class="standingSection"/)[1]?.split('</section>')[0]||'',groups=[];
  for(const row of part.split(/<div class="wRow/).slice(1)){
    const cells=[...row.matchAll(/class="item dtls">\s*(-?\d+)\s*</g)].map(m=>Number(m[1])),name=words(row.match(/<p>([\s\S]*?)<\/p>/)?.[1]),place=Number(row.match(/arrng">\s*(\d+)/)?.[1]);if(!name||!place||cells.length<7)continue;
    if(place===1||!groups.length)groups.push({name:'',rows:[]});const [played,won,drawn,lost,goals,against,points]=cells;groups.at(-1).rows.push({id:'',name,en:'',logo:'',place,played,won,drawn,lost,goals,against,points});}
  if(groups.length>1)groups.forEach((g,i)=>{g.name='Group '+String.fromCharCode(65+i);});
  return {season:words(html.match(/<title>([\s\S]*?)<\/title>/)?.[1]).match(/\d{4}\/\d{4}/)?.[0]||'',groups};
}
const sign=r=>[r.played,r.won,r.drawn,r.lost,r.goals,r.against,r.points].join();
/** Two tables of one competition: the teams whose numbers are the same and nobody else's are the same team. */
export function learnNames(a,b){
  const once=t=>{const m=new Map();for(const g of t.groups)for(const r of g.rows)if(r.played>1)m.set(sign(r),m.has(sign(r))?null:r);return m;},x=once(a),y=once(b),out={};for(const [k,r] of x)if(r&&y.get(k))out[team(r.en)]=y.get(k).name;return out;
}
const OPEN=/group|league-phase|league-stage|regular|qualif|prelim|first-phase|stage$|season/;
const nobody=t=>!t||Number(t.id)<0||/\b(?:winners?|losers?|tbd|runner|place|group|seed)\b/i.test(t.displayName||'');
/** The knockout rounds, each with its ties; two legs are one tie. */
export function readRounds(events){
  const rounds=new Map();
  for(const ev of [...events].sort((a,b)=>Date.parse(a.date)-Date.parse(b.date))){
    const slug=ev.season?.slug||'',c=ev.competitions?.[0];if(!slug||OPEN.test(slug)||c?.competitors?.length!==2)continue;if(!rounds.has(slug))rounds.set(slug,{slug,start:Date.parse(ev.date),ties:[]});
    const side=k=>c.competitors.find(x=>x.homeAway===k)||c.competitors[k==='home'?0:1],home=side('home'),away=side('away'),one=x=>nobody(x.team)?{id:'',en:'',logo:''}:{id:String(x.team.id),en:words(x.team.displayName),logo:https(x.team.logo)},type=c.status?.type||ev.status?.type||{},state=/POSTPONED|CANCELED|ABANDONED/.test(type.name||'')?'off':{pre:'soon',in:'live',post:'over'}[type.state]||'soon',num=v=>v===undefined||v===null||v===''||!Number.isFinite(Number(v))?null:Number(v);
    const list=rounds.get(slug).ties,h=one(home),a=one(away);let tie=h.id&&a.id&&list.find(t=>t.teams.every(x=>x.id===h.id||x.id===a.id));if(!tie){tie={teams:[h,a],legs:[],winner:null};list.push(tie);}
    const turned=tie.teams[0].id!==h.id,score=[num(home.score),num(away.score)],pens=[num(home.shootoutScore),num(away.shootoutScore)],flip=p=>turned?[p[1],p[0]]:p,played=state==='live'||state==='over';
    tie.legs.push({start:Date.parse(ev.date),state,score:played?flip(score):[null,null],...(pens.every(n=>n!==null)?{pens:flip(pens)}:{})});
    const sums=c.series?.competitors||[],ahead=c.series?sums.find(x=>x.winner&&c.series.completed)?.id:c.competitors.find(x=>x.advance??x.winner)?.team?.id;if(state==='over'&&ahead){const n=tie.teams.findIndex(x=>x.id===String(ahead));if(n>=0)tie.winner=n;}
  }
  return arrange([...rounds.values()].sort((a,b)=>a.start-b.start));
}
/** Ties are put beside the ones they lead to, from the last round back, so that the lines of the tree do not cross. */
function arrange(rounds){
  const main=rounds.filter(r=>!/3rd|third|bronze/.test(r.slug));
  for(let i=main.length-1;i>0;i--){const wanted=main[i].ties.flatMap(t=>t.teams.map(x=>x.id)).filter(Boolean),at=t=>{const n=Math.min(...t.teams.map(x=>{const k=wanted.indexOf(x.id);return x.id&&k>=0?k:1e6;}));return n;};main[i-1].ties=main[i-1].ties.map((t,k)=>[at(t),k,t]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);}
  return rounds;
}
/** The months in which a competition plays its knockout rounds, by its own calendar. */
export function knockoutMonths(data){
  const out=new Set();for(const c of data?.leagues?.[0]?.calendar||[])for(const x of c?.entries||[]){if(OPEN.test(String(x.label||'').toLowerCase().replace(/\s+/g,'-')))continue;const a=new Date(x.startDate),b=Date.parse(x.endDate);if(!Number.isFinite(b)||Number.isNaN(+a))continue;
    for(let d=Date.UTC(a.getUTCFullYear(),a.getUTCMonth(),1);d<b;d=new Date(d).setUTCMonth(new Date(d).getUTCMonth()+1))out.add(new Date(d).toISOString().slice(0,7).replace('-',''));}
  return [...out].sort().slice(-9);
}
export const hasTable=l=>Boolean(l&&l.sport==='football'&&(l.espn||YK[l.id]));
export function sportsTables({dir,board,fetchImpl=fetch,clock=Date.now}){
  const FILE=join(dir,'sports-tables-v1.json'),busy=new Map(),teams=new Map();let data={tables:{},names:{},learned:{}},loaded=null,saving=null;
  const load=()=>loaded||=(async()=>{try{data={...data,...JSON.parse(await readFile(FILE,'utf8'))};}catch{}})();
  const save=async()=>{await writeFile(FILE+'.tmp',JSON.stringify(data),{mode:0o600});await rename(FILE+'.tmp',FILE);},keep=()=>{clearTimeout(saving);saving=setTimeout(()=>save().catch(()=>{}),1000);saving.unref?.();};
  async function page(url,kind='json'){const r=await fetchImpl(url,{headers:{'user-agent':AGENT,'accept-language':'ar'},signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HTTP '+r.status);return r[kind]();}
  /** While a match of the competition is on, or has just ended, its table is asked for again after two minutes. */
  async function hot(id){const now=clock();return (await board.all()).some(m=>m.league===id&&(m.state==='live'||m.start<now&&m.start>now-4*HOUR));}
  const arabic=en=>{const n=nationOf(en);return n?.name||data.names[team(en)]||board.arabic(en)||'';},named=x=>x.name?x:{...x,...(x.en&&arabic(x.en)?{name:arabic(x.en)}:{name:x.en})};
  /** Clubs of a continental competition get their Arabic names from the tables of their own countries, once a month. */
  const HOMES=['eng1','esp1','ita1','ger1','fra1','por1','tur1'];
  async function teach(){for(const id of HOMES){if(clock()-(data.learned[id]||0)<30*24*HOUR)continue;try{const got=await fetchOne(byId.get(id),data.tables[id],false);data.tables[id]=got;keep();}catch{}}}
  let teaching=null;const taught=()=>teaching||=teach().finally(()=>{teaching=null;});
  async function fetchOne(l,old,live){
    const out={at:clock(),season:'',groups:[],rounds:old?.rounds||[],roundsAt:old?.roundsAt||0};let failed=null;
    if(l.espn){
      const ask=async()=>{const got=readStandings(await page(`${API}/v2/sports/${l.espn}/standings`));out.season=got.season;out.groups=got.groups;};
      const tree=async()=>{if(clock()-out.roundsAt<(live?2*MIN:6*HOUR))return;const base=`${API}/site/v2/sports/${l.espn}/scoreboard`,months=knockoutMonths(await page(base)),events=[];for(const m of months)events.push(...((await page(`${base}?limit=300&dates=${m}`)).events||[]));out.rounds=readRounds(events);out.roundsAt=clock();};
      const done=await Promise.allSettled([ask(),tree()]);failed=done.find(x=>x.status==='rejected')?.reason;if(done[0].status==='rejected'&&old){out.season=old.season;out.groups=old.groups;}if(done.every(x=>x.status==='rejected'))throw failed;
    }
    const n=YK[l.id];if(n&&(!l.espn||!out.groups.length||clock()-(data.learned[l.id]||0)>24*HOUR))try{
      const got=readYallakoraTable(await page(`https://www.yallakora.com/tour-standing/${n}/x`,'text'));
      if(!l.espn||!out.groups.length){if(got.groups.length){out.season=got.season;out.groups=got.groups;}}else{Object.assign(data.names,learnNames(out,got));data.learned[l.id]=clock();}
    }catch(e){if(!l.espn)throw e;}
    return out;
  }
  async function table(id){
    await load();const l=byId.get(String(id));if(!l)throw Error('unknown competition');if(!hasTable(l))return {id:l.id,none:true,groups:[],rounds:[],at:0};
    const old=data.tables[l.id],live=await hot(l.id);let trouble=false;
    if(!old||clock()-old.at>(live?2*MIN:30*MIN)){
      if(!busy.has(l.id))busy.set(l.id,fetchOne(l,old,live).then(x=>{data.tables[l.id]=x;keep();}).finally(()=>busy.delete(l.id)));
      try{await busy.get(l.id);}catch(e){trouble=true;if(!old)throw Error('الجدول مش متاح دلوقتي. جرّب بعد شوية.',{cause:e});}
    }
    if(['ucl','uel','uecl','cwc'].includes(l.id)&&HOMES.some(x=>clock()-(data.learned[x]||0)>30*24*HOUR))await Promise.race([taught(),new Promise(ok=>setTimeout(ok,7000).unref?.())]);
    // The crest of a team that the page did not give is the one of its matches.
    const t=data.tables[l.id],crests=new Map();for(const m of await board.all())if(m.league===l.id)for(const s of [m.home,m.away])if(s?.logo)crests.set(team(s.name),s.logo);
    const dress=x=>{const y=named(x);return {...y,logo:y.logo||crests.get(team(y.name))||''};};
    return {id:l.id,at:t.at,live,trouble,season:t.season,groups:t.groups.map(g=>({...g,rows:g.rows.map(dress)})),rounds:t.rounds.map(r=>({...r,ties:r.ties.map(x=>({...x,teams:x.teams.map(s=>s.en?dress(s):{...s,name:''})}))}))};
  }
  /** The latest results of one team in the competition. */
  async function results(id,number){
    await load();const l=byId.get(String(id));if(!l?.espn||!/^\d{1,9}$/.test(number))return {results:[]};const key=l.id+'/'+number,had=teams.get(key);if(had&&clock()-had.at<10*MIN)return had.got;
    const got=await page(`${API}/site/v2/sports/${l.espn}/teams/${number}/schedule`),list=(got.events||[]).flatMap(ev=>{const c=ev.competitions?.[0],type=c?.status?.type||{};if(c?.competitors?.length!==2||type.state!=='post'||/POSTPONED|CANCELED|ABANDONED/.test(type.name||''))return [];
      const s=k=>{const x=c.competitors.find(p=>p.homeAway===k)||c.competitors[k==='home'?0:1],n=Number(x.score?.value??x.score);return {id:String(x.team?.id),en:words(x.team?.displayName),logo:https(x.team?.logos?.[0]?.href),goals:Number.isFinite(n)?n:null,won:x.winner===true};},home=s('home'),away=s('away'),own=home.id===number?home:away,other=own===home?away:home;
      return [{start:Date.parse(ev.date),end:own.won?'won':other.won?'lost':'drawn',home:named(home),away:named(away)}];}).sort((a,b)=>b.start-a.start).slice(0,8),out={results:list};
    if(teams.size>200)teams.clear();teams.set(key,{at:clock(),got:out});return out;
  }
  return {table,results,flush:()=>{clearTimeout(saving);return save();}};
}
