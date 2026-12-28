// The matches of the coming month: fetched from the public pages, joined, kept on this computer and renewed by themselves.
import {readFile,writeFile,rename} from 'node:fs/promises';import {join} from 'node:path';
import {AGENT,cairoDay,readFilgoal,readYallakora,readEspn,nextOf,pagesOfFilgoal,markOfFilgoal,marksOfEspn} from './sports-sources.mjs';import {LEAGUES,GROUPS,byId,leagueOf,idFromName} from './sports-leagues.mjs';import {joinMatches,team,nationOf,SEED} from './sports-join.mjs';import {hasTable} from './sports-tables.mjs';import {NATIONS,ZONES} from './national-teams.mjs';import {readChannel} from '../public/shared/sports-channels.js';
const HOUR=36e5,DAY=24*HOUR,AHEAD=31;
/** How old the page of a day may get: today it moves by the minute, next month once a day is enough. */
export const freshFor=(ahead,live=false)=>live?30e3:ahead<0?3*HOUR:ahead===0?10*6e4:ahead<=2?3*HOUR:ahead<=7?12*HOUR:DAY;
const REGION=/بطولات|^أفريقيا|آسيا|أوروبا|العالم|عالمية|الأمريكتين|شباب|دولي/,NATION='منتخب';
/** `books`: 'mine' asks the third page only for what the person follows, for a line that is paid by its size. */
export function sportsBoard({dir,fetchImpl=fetch,clock=Date.now,pause=900,books='all'}){
  const FILE=join(dir,'sports-v1.json'),MINE=join(dir,'sports-interests-v1.json');
  let data={fg:{},yk:{},es:{},names:[],known:{},tv:{},at:0},mine={leagues:[],teams:[],fixes:{},picked:false,v:2},loaded=null,busy=null,saving=null,trouble='',rows=null,step=0;const lame=new Map(),rest=k=>clock()-(lame.get(k)||0)<5*6e4;
  const save=async(file,value)=>{const tmp=file+'.tmp';await writeFile(tmp,JSON.stringify(value),{mode:0o600});await rename(tmp,file);};
  const keep=()=>{clearTimeout(saving);saving=setTimeout(()=>save(FILE,data).catch(()=>{}),1500);saving.unref?.();};
  const load=()=>loaded||=(async()=>{try{data={...data,...JSON.parse(await readFile(FILE,'utf8'))};}catch{}try{mine=renamed({...mine,v:0,...JSON.parse(await readFile(MINE,'utf8'))});}catch{}})();
  /** Choices that were made before national teams and qualifying rounds had their own place. */
  function renamed(m){
    m={...m,teams:m.teams.map(x=>x.replace('~عُمان','~عمان'))};
    if(m.v>=2)return m;const was=new Map(LEAGUES.flatMap(l=>l.names.map(n=>[idFromName(n),l.id]))),leagues=m.leagues.map(id=>was.get(id)||id);
    return {...m,v:2,leagues:[...new Set([...leagues,...LEAGUES.filter(l=>l.of&&leagues.includes(l.of)).map(l=>l.id)])],teams:[...new Set(m.teams.map(x=>{const [n,land]=x.split('~'),t=land&&REGION.test(land)&&nationOf(n);return t?t.name+'~'+NATION:x;}))]};
  }
  const wait=ms=>new Promise(r=>{setTimeout(r,ms).unref?.();});
  async function page(url,kind='text'){try{const r=await fetchImpl(url,{headers:{'user-agent':AGENT,'accept-language':'ar'},signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HTTP '+r.status);return await (kind==='json'?r.json():r.text());}catch(e){lame.set(new URL(url).host,clock());throw e;}}
  const dayAt=i=>cairoDay(clock()+i*DAY);
  async function day(i,live=false,second=false){
    const d=dayAt(i),[y,m,dd]=d.split('-').map(Number),stale=box=>clock()-(box[d]?.at||0)>freshFor(i,live),jobs=[];
    if(stale(data.fg)&&!rest('www.filgoal.com'))jobs.push(page('https://www.filgoal.com/matches/?date='+d).then(t=>{const list=readFilgoal(t),pages=pagesOfFilgoal(t),names=pages.map(x=>x[1]);if(!list.length&&!names.length)throw Error('changed page');if(names.length){data.names=names;data.photos=Object.fromEntries(pages.map(([n,name])=>[leagueOf(name).id,n]));}data.fg[d]={at:clock(),rows:list};}));
    // Its page is the lighter help: channels of the next days, and the days that the first one has not filled yet. By the minute it is asked only for a match that nobody else has.
    if(second?clock()-(data.yk[d]?.at||0)>2*6e4&&!rest('www.yallakora.com'):!live&&stale(data.yk)&&!rest('www.yallakora.com'))jobs.push(page(`https://www.yallakora.com/matches-center?date=${m}/${dd}/${y}`).then(t=>{data.yk[d]={at:clock(),rows:readYallakora(t,d)};}));
    const done=await Promise.allSettled(jobs),bad=done.find(x=>x.status==='rejected');if(bad)trouble=String(bad.reason?.message||bad.reason).slice(0,80);else if(jobs.length)trouble='';if(jobs.length){rows=null;keep();}return jobs.length;
  }
  async function handbook(league,live=false){
    const old=data.es[league.id],followed=mine.leagues.includes(league.id);if(!league.espn||rest('site.api.espn.com')||old&&'next' in old&&('mark' in old||!followed)&&clock()-old.at<(live?45e3:followed?12*HOUR:3*DAY))return 0;
    const now0=clock(),months=[...new Set(Array.from({length:AHEAD+3},(_,i)=>new Date(now0+(i-2)*DAY).toISOString().slice(0,7).replace('-','')))],list=[];let next=0,mark=null;
    for(const k of months){const got=await page(`https://site.api.espn.com/apis/site/v2/sports/${league.espn}/scoreboard?limit=300&dates=${k}`,'json');list.push(...readEspn(got));next||=nextOf(got,now0);mark||=marksOfEspn(got);}
    data.es[league.id]={at:clock(),next,mark,rows:list.filter(r=>r.start>clock()-2*DAY&&r.start<clock()+(AHEAD+1)*DAY)};rows=null;keep();return 1;
  }
  /** Renews what is due, one page after another, so that no site is pressed. */
  function renew(days=AHEAD){
    return busy||=(async()=>{await load();try{
      for(let i=0;i<Math.min(days,AHEAD);i++){step=i;if(await day(i))await wait(pause);}await day(-1);if(days<AHEAD)return;step=AHEAD;
      const due=LEAGUES.filter(l=>books==='all'||mine.leagues.includes(l.id)||LEAGUES.some(x=>x.of===l.id&&mine.leagues.includes(x.id))).sort((a,b)=>mine.leagues.includes(b.id)-mine.leagues.includes(a.id));for(const l of due)try{if(await handbook(l))await wait(pause/3);}catch{data.es[l.id]={at:clock()-2*DAY,next:data.es[l.id]?.next||0,mark:data.es[l.id]?.mark||null,rows:data.es[l.id]?.rows||[]};}
      const first=dayAt(-1);for(const box of [data.fg,data.yk])for(const d of Object.keys(box))if(d<first)delete box[d];data.at=clock();keep();
    }finally{busy=null;step=0;}})();
  }
  function all(){
    if(rows)return rows;const of=box=>Object.values(box).flatMap(d=>d.rows),done=joinMatches({fg:of(data.fg),yk:of(data.yk),es:Object.entries(data.es).flatMap(([leagueId,d])=>d.rows.map(r=>({...r,leagueId}))),known:data.known,now:clock()});data.known=done.known;
    // Which channels each competition was announced on, remembered after its pages are gone.
    for(const m of done.matches)for(const name of m.channels){const c=readChannel(name);if(c){const t=data.tv[m.league]||={};t[m.id]=c.brand;for(const k of Object.keys(t).slice(0,-40))delete t[k];}}
    return rows=done.matches;
  }
  // Several clubs share a name (الأهلي is in Egypt, Saudi Arabia and Qatar), so a chosen team is its name and the land whose own
  // competitions its crest plays in. A name without a land is an older choice and means all of them.
  let lands=null,landsOf=null;
  function landOf(t){
    const list=all();if(landsOf!==list){const count=new Map();for(const m of list){const c=leagueInfo(m.league)?.country;if(c&&!REGION.test(c))for(const t of [m.home,m.away])if(t?.logo){const n=count.get(t.logo)||{};n[c]=(n[c]||0)+1;count.set(t.logo,n);}}
      lands=new Map([...count].map(([k,n])=>[k,Object.entries(n).sort((a,b)=>b[1]-a[1])[0][0]]));landsOf=list;}
    return lands.get(t.logo)||'';
  }
  const teamId=t=>landOf(t)?t.name+'~'+landOf(t):t.name,sameTeam=(x,t)=>{const [n,land]=x.split('~');return team(n)===team(t.name)&&(!land||land===landOf(t));};
  // A national team is not the club of the same name (الكويت, قطر), and not its women or youth either.
  const country=(m,t)=>{const l=leagueInfo(m.league);return l?.nations&&!l.side?nationOf(t.name):null;},playsFor=(x,m,t)=>{if(leagueInfo(m.league)?.side)return false;const n=country(m,t),[name,land]=x.split('~');return n?(!land||land===NATION)&&nationOf(name)===n:land!==NATION&&sameTeam(x,t);};
  const hasTeam=m=>mine.teams.length>0&&[m.home,m.away].some(t=>t&&!t.name.includes('|')&&mine.teams.some(x=>playsFor(x,m,t))),follows=m=>mine.leagues.includes(m.league)||hasTeam(m);
  const infos=new Map();
  const leagueInfo=id=>{const l=byId.get(id)||infos.get(id)||findLeague(id);if(l)infos.set(id,l);return l;},findLeague=id=>[...new Set([...data.names,...Object.values(data.fg).flatMap(d=>d.rows.map(r=>r.league)),...Object.values(data.yk).flatMap(d=>d.rows.map(r=>r.league))])].map(leagueOf).find(l=>l.id===id)||null;
  const card=({id,name,en,group,country,sport,nations,q})=>({id,name,en,group,country,sport,...(hasTable(byId.get(id))?{table:true}:{}),...(nations?{nations}:{}),...(q?{q}:{}),...(data.es[id]?.mark||(data.photos?.[id]?{logo:markOfFilgoal(data.photos[id])}:{}))});
  /** What the person can choose from: what is being played or begins within the month, and whatever is already chosen. */
  async function menu(){
    await load();const now=clock(),count=new Map();for(const m of all())if(m.start>now-3*HOUR){const c=count.get(m.league)||{count:0,next:m.start,live:0};c.count++;c.live+=m.state==='live';count.set(m.league,c);}
    // What came into the month since the first gathering is shown as new for a week.
    if(!busy&&data.at){const first=!data.born;data.born||={};let more=false;for(const id of count.keys())if(!(id in data.born)){data.born[id]=first?0:now;more=true;}if(more)keep();}
    // National teams play a few weeks a year and a qualifying round begins in summer: both can be chosen ahead of time.
    const ids=new Set([...count.keys(),...mine.leagues,...LEAGUES.filter(l=>l.nations||l.q).map(l=>l.id)]),order=GROUPS.map(g=>g[0]),place=new Map(LEAGUES.map((l,i)=>[l.id,i]));
    const leagues=[...ids].map(leagueInfo).filter(Boolean).map(l=>({...card(l),...(now-(data.born?.[l.id]||0)<7*DAY?{fresh:true}:{}),...(count.get(l.id)||{count:0,next:(at=>at>now?at:0)(data.es[l.id]?.next||0),live:0})})).sort((a,b)=>order.indexOf(a.group)-order.indexOf(b.group)||(place.get(a.id)??999)-(place.get(b.id)??999)||a.name.localeCompare(b.name,'ar'));
    const teams=new Map();for(const m of all())for(const t of [m.home,m.away])if(t?.logo&&!t.name.includes('|')&&!leagueInfo(m.league)?.side&&!country(m,t)){const id=teamId(t),land=landOf(t),key=team(t.name)+'~'+land;if(!teams.has(key))teams.set(key,{id,name:t.name,logo:t.logo,league:m.league,land});}
    for(const [k,t] of teams)if(!t.land&&[...teams.values()].some(x=>x!==t&&x.land&&team(x.name)===team(t.name)))teams.delete(k);
    for(const n of NATIONS)teams.set('n~'+n.en,{id:n.name+'~'+NATION,name:n.name,en:n.en,logo:n.logo,league:'',land:NATION,zone:n.zone});
    const chosen=[...new Set(mine.teams.flatMap(x=>{const same=[...teams.values()].filter(t=>t.id===x||(x.includes('~')?t.land!==NATION&&sameTeam(x,t):team(t.name)===team(x)));return same.length?same.map(t=>t.id):[x];}))];
    return {progress:busy?Math.round(step/AHEAD*100):100,groups:GROUPS.map(([id,name,en])=>({id,name,en})),zones:ZONES,leagues,teams:[...teams.values()],mine:{leagues:mine.leagues,teams:chosen,fixes:mine.fixes,picked:mine.picked},at:data.at,busy:Boolean(busy),trouble};
  }
  async function matches({from=clock()-6*HOUR,to=clock()+AHEAD*DAY,everything=false}={}){
    await load();const list=all().filter(m=>m.start>=from&&m.start<=to&&(everything||follows(m))).map(m=>({...m,...(everything&&follows(m)?{mine:true}:{}),...(hasTeam(m)?{fav:true}:{})})),info={};for(const m of list)info[m.league]||=card(leagueInfo(m.league)||{id:m.league,name:m.league,group:'other'});
    const seen={};for(const id of Object.keys(info)){const n={};for(const b of Object.values(data.tv[id]||{}))n[b]=(n[b]||0)+1;if(Object.keys(n).length)seen[id]=n;}
    return {matches:list,leagues:info,seen,fixes:mine.fixes,at:data.at,busy:Boolean(busy),trouble,now:clock()};
  }
  /** While the person looks: today's page again by the minute, only when something they follow is on or about to begin. */
  let quick=null;
  async function live(wants=follows){
    await load();const now=clock(),hot=all().filter(m=>wants(m)&&m.state!=='over'&&m.state!=='off'&&m.start<now+10*6e4&&m.start>now-4*HOUR);
    // The goals do not wait for the gathering of the whole month, which goes on beside them.
    if(hot.length)await(quick||=(async()=>{
      const alone=hot.filter(m=>!m.id.startsWith('fg')),book=id=>{const l=byId.get(id);return l?.espn?id:byId.get(l?.of)?.espn?l.of:'';},booked=new Set(alone.map(m=>book(m.league)).filter(Boolean));for(const id of booked)await handbook(byId.get(id),true).catch(()=>{});
      const second=alone.some(m=>!book(m.league));if(second||alone.length<hot.length){await day(0,true,second);if(hot.some(m=>cairoDay(m.start)<dayAt(0)))await day(-1,true,second);}
    })().finally(()=>{quick=null;}));
    return {hot:hot.length>0,...await matches({from:now-6*HOUR,to:now+DAY})};
  }
  async function choose({leagues,teams}){
    await load();const text=(l,n,size)=>[...new Set((Array.isArray(l)?l:[]).filter(x=>typeof x==='string'&&x.length<=size))].slice(0,n);
    mine={...mine,leagues:leagues?text(leagues,200,80):mine.leagues,teams:teams?text(teams,100,80):mine.teams,picked:true};await save(MINE,mine);return mine;
  }
  /** The person says which of their channels it is; it holds for every match that names the same channel. */
  async function fix({key,channel}){
    await load();if(typeof key!=='string'||!/^(?:tv|m):.{1,80}$/.test(key))throw Error('bad key');const {[key]:_,...rest}=mine.fixes,s=(x,n)=>typeof x==='string'&&x&&x.length<=n?x:null;
    if(channel){const f={profile:s(channel.profile,80),id:s(String(channel.id??''),120),name:s(channel.name,160)};if(!f.profile||!f.id||!f.name||/:\/\//.test(f.id+f.name))throw Error('bad channel');rest[key]=f;}
    mine={...mine,fixes:Object.fromEntries(Object.entries(rest).slice(-300))};await save(MINE,mine);return mine.fixes;
  }
  const arabic=en=>data.known[team(en)]||SEED[team(en)]||'';
  return {all:async()=>{await load();return all();},arabic,follows,hasTeam,state:()=>({busy:Boolean(busy),trouble}),menu,matches,live,choose,fix,renew,async wanted(){await load();return mine.picked;},flush:()=>{clearTimeout(saving);return save(FILE,data);}};
}
