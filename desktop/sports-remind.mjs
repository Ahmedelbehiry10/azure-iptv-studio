// Which matches the person is told about, and when: before they begin, at each goal and at the end. What was told is kept, so that
// nothing is said twice, whether the app is open or Windows woke it only for this. The words of a notice are put together here too.
import {readFile,writeFile,rename} from 'node:fs/promises';import {join} from 'node:path';import {team} from './sports-join.mjs';import {minutesAr} from '../public/shared/sports-ask.js';
const MIN=6e4,HOUR=60*MIN,DAY=24*HOUR,LATE=30*MIN;
export const BEFORE=[5,10,15,30,60],AUTO=['teams','all','none'];
/** The same match even when another source names it later: the two sides and the day. */
export const signOf=m=>`${m.home&&m.away?team(m.home.name)+'~'+team(m.away.name):m.title||m.id}~${Math.floor((m.start+2*HOUR)/DAY)}`;
export function matchReminders({dir,board,clock=Date.now}){
  const FILE=join(dir,'sports-reminders-v1.json'),DEFAULT={auto:'teams',before:15,goals:true,closed:true,lang:'ar',picks:{},told:{}};let own={...DEFAULT},loaded=null,writing=Promise.resolve();const scores=new Map();
  const load=()=>loaded||=(async()=>{try{own={...DEFAULT,...JSON.parse(await readFile(FILE,'utf8'))};}catch{}})();
  const save=()=>writing=writing.catch(()=>{}).then(async()=>{const old=clock()-3*DAY;for(const box of [own.picks,own.told])for(const [k,v] of Object.entries(box))if((v.at??v)<old)delete box[k];await writeFile(FILE+'.tmp',JSON.stringify(own),{mode:0o600});await rename(FILE+'.tmp',FILE);});
  const wants=m=>own.picks[signOf(m)]?.on??(own.auto==='all'?board.follows(m):own.auto==='teams'?board.hasTeam(m):false);
  const view=()=>({auto:own.auto,before:own.before,goals:own.goals,closed:own.closed,lang:own.lang});
  /** The person's choice for all matches, or for one of them. */
  async function set(change={}){
    await load();const was=JSON.stringify(own);if(change.id!=null){const m=(await board.all()).find(x=>x.id===change.id);if(!m)throw Error('unknown match');own.picks[signOf(m)]={on:change.on===true,at:m.start};}
    if(AUTO.includes(change.auto))own.auto=change.auto;if(BEFORE.includes(change.before))own.before=change.before;for(const k of ['goals','closed'])if(typeof change[k]==='boolean')own[k]=change[k];if(TEXTS[change.lang])own.lang=change.lang;
    if(JSON.stringify(own)!==was)await save();return view();
  }
  const waiting=async()=>{await load();return (await board.all()).filter(m=>m.state==='soon'&&!m.unsure&&wants(m));};
  const face=t=>t&&{name:t.name,en:t.en||'',logo:t.logo||''};
  function notice(kind,m,more={}){const n={kind,id:m.id,home:face(m.home),away:face(m.away),title:m.title||'',score:m.score,minute:m.minute||'',start:m.start,league:m.league,channels:m.channels||[],...more};return {...n,...wordsOf(n,own.lang,clock())};}
  /** What has to be said now. Goals are followed only where somebody asks again and again. */
  async function due({goals=true}={}){
    await load();const now=clock(),out=[];
    if(goals&&own.goals&&(await board.all()).some(m=>wants(m)&&(m.state==='live'||m.state==='soon'&&m.start<now+2*MIN&&m.start>now-4*HOUR)))await board.live(wants).catch(()=>{});
    const all=(await board.all()).filter(m=>wants(m)&&m.state!=='off');let changed=false;
    for(const m of all){
      const sign=signOf(m),key=`b~${sign}~${m.start}`,left=m.start-now;
      if(!m.unsure&&m.state!=='over'&&left<=own.before*MIN&&left>-LATE&&!own.told[key]){own.told[key]=m.start;changed=true;out.push(notice('before',m));}
      if(!goals||!own.goals||!m.home||!m.away)continue;const had=scores.get(sign),known=m.score.every(n=>n!=null),is={state:m.state,score:known?m.score:had?.score||null};scores.set(sign,is);if(!had||had.state!=='live')continue;
      if(known&&had.score){const side=m.score[0]>had.score[0]?0:m.score[1]>had.score[1]?1:-1;if(side>=0&&m.score[0]+m.score[1]>had.score[0]+had.score[1])out.push(notice('goal',m,{side}));}
      if(m.state==='over'&&known)out.push(notice('over',m));
    }
    if(changed)await save();return out;
  }
  /** When Windows should wake the app while it is closed; the last one only brings the next matches. */
  async function times(){
    const list=await waiting(),now=clock();if(!own.closed)return [];const at=[...new Set(list.map(m=>m.start-own.before*MIN).filter(t=>t>now+MIN&&t<now+10*DAY))].sort((a,b)=>a-b).slice(0,30);
    if(own.auto==='none'&&!at.length)return [];const noon=new Date(now+3*DAY);noon.setHours(12,0,0,0);return own.auto==='none'?at:[...at,noon.getTime()].sort((a,b)=>a-b);
  }
  return {set,due,times,async view(){await load();return view();},/** The bell of each match, for the page. */async mark(matches){await load();return matches.map(m=>wants(m)?{...m,bell:true}:m);}};
}
const TEXTS={
  ar:{before:'{a} و{b} بعد {n} دقيقة',now:'بدأت مباراة {a} و{b}',goal:'هدف! {t}',over:'انتهت: {a} و{b}',on:'على {c}',at:'الساعة {h}',minute:'الدقيقة {n}'},
  en:{before:'{a} v {b} in {n} minutes',now:'{a} v {b} has begun',goal:'Goal! {t}',over:'Full time: {a} v {b}',on:'on {c}',at:'at {h}',minute:'minute {n}'},
  fr:{before:'{a} - {b} dans {n} minutes',now:'{a} - {b} a commencé',goal:'But ! {t}',over:'Terminé : {a} - {b}',on:'sur {c}',at:'à {h}',minute:'{n}e minute'},
  it:{before:'{a} - {b} tra {n} minuti',now:'{a} - {b} è iniziata',goal:'Gol! {t}',over:'Finita: {a} - {b}',on:'su {c}',at:'alle {h}',minute:'minuto {n}'},
  es:{before:'{a} - {b} en {n} minutos',now:'{a} - {b} ha empezado',goal:'¡Gol! {t}',over:'Final: {a} - {b}',on:'en {c}',at:'a las {h}',minute:'minuto {n}'}
};
const fill=(line,v)=>minutesAr(line.replace(/\{(\w+)\}/g,(_,k)=>v[k]??''));
/** The two lines of a Windows notice. */
export function wordsOf(n,lang='ar',now=Date.now()){
  const T=TEXTS[lang]||TEXTS.ar,name=t=>t?(lang==='ar'?t.name:t.en||t.name):'',a=name(n.home),b=name(n.away),left=Math.max(0,Math.round((n.start-now)/MIN)),score=n.home&&n.score?.every(x=>x!=null)?`${a} ${n.score[0]} - ${n.score[1]} ${b}`:'';
  const pair=s=>n.home&&n.away?fill(s,{a,b,n:left}):n.title,hour=new Intl.DateTimeFormat(lang==='ar'?'ar-EG-u-nu-latn':lang,{hour:'numeric',minute:'2-digit'}).format(n.start),tv=n.channels.length?fill(T.on,{c:n.channels.slice(0,2).join(' · ')}):'';
  if(n.kind==='goal')return {heading:fill(T.goal,{t:n.side?b:a}),body:[score,n.minute&&fill(T.minute,{n:n.minute})].filter(Boolean).join(' · ')};
  if(n.kind==='over')return {heading:pair(T.over),body:score};
  return {heading:pair(left>0?T.before:T.now),body:[left>0?fill(T.at,{h:hour}):score,tv].filter(Boolean).join(' · '),left};
}
