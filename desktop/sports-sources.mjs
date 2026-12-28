// Reads the public match pages that anyone can open, and turns them into plain rows. Nothing about the person is sent.
// FilGoal: every Arab league and the big European and African ones, with the channel, the ground and the minute.
// Yallakora: channels that the first one does not know. ESPN: other sports, and football that neither of them lists.
import {decodeXml} from './xmltv.mjs';
export const AGENT='InfinityStudio';
const words=s=>decodeXml(String(s||'').replace(/<[^>]+>/g,' ')).replace(/[\u0640\u200e\u200f]/g,'').replace(/\s+/g,' ').trim();
const https=u=>u?.startsWith('//')?'https:'+u:/^https:\/\//.test(u||'')?u.replace(/\\/g,'/'):'';
/** Both Egyptian sites write the hour of Cairo, which has a summer time. */
const CLOCK=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',hourCycle:'h23'});
export function cairo(y,mo,d,h=0,mi=0){
  const guess=Date.UTC(y,mo-1,d,h,mi),p=Object.fromEntries(CLOCK.formatToParts(guess-2*36e5).map(x=>[x.type,Number(x.value)]));
  return guess-2*36e5-(Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)-guess);
}
const DAYS=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo'});export const cairoDay=(ms=Date.now())=>DAYS.format(ms);
/** Before, on, over, or not at its hour. */
export const stateOf=said=>/انتهت|انتهى/.test(said)?'over':/[أؤ]جل|أجيل|انسحاب|لغي|لغى|إلغاء|ألغ|توقف/.test(said)?'off':/لم تبدأ|بعد قليل|^$/.test(said)?'soon':'live';
const score=s=>{const m=words(s).replace(/\(\s*\d*\s*\)/g,' ').match(/\d+/);return m?Number(m[0]):null;};
/** Penalties stand in brackets beside the goals: "(4) 1". */
const pens=s=>{const m=words(s).match(/\(\s*(\d+)\s*\)/);return m?Number(m[1]):null;};
export function readFilgoal(html){
  const live=new Map();
  try{for(const m of JSON.parse(html.match(/todayMatches = (\[[\s\S]*?\]);\s/)?.[1]||'[]')){const c=m.CurrentMatchStatus||{};live.set(String(m.Id),{said:c.MatchStatusName||'',minute:c.IsCounterEnabled?(c.TimeElapsedBeforeStatus||0)+(c.TimeElapsed?.Minutes||0):null,most:c.MatchStatusMaxTime||null,home:m.HomeScore,away:m.AwayScore,week:m.WeekOrRound||''});}}catch{}
  const rows=[];let league=null;
  // The page is one list: the name of a competition, then its matches.
  const from=html.indexOf('<div id="match-list-viewer"'),body=from<0?html:html.slice(from);
  for(const part of body.split(/(?=<h6)|(?=<div class="cin_cntnr)/)){
    const head=part.match(/^<h6[^>]*>\s*<span>([\s\S]*?)<\/span>/);if(head){league={name:words(head[1])};continue;}
    if(!part.startsWith('<div class="cin_cntnr')||!league)continue;
    const id=part.match(/href="\/matches\/(\d+)/)?.[1],when=part.match(/(\d\d)-(\d\d)-(\d{4})\s*-\s*(\d\d):(\d\d)/),names=[...part.matchAll(/<strong>([\s\S]*?)<\/strong>/g)].map(m=>words(m[1])),logos=[...part.matchAll(/<img[^>]+src="([^"]+)"/g)].map(m=>https(m[1])),bold=[...part.matchAll(/<b>([\s\S]*?)<\/b>/g)].map(m=>m[1]),marks=bold.map(score),shoot=bold.slice(0,2).map(pens);
    if(!id||!when||names.length<2)continue;
    const [,d,mo,y,h,mi]=when.map(Number),note=k=>words(part.match(new RegExp('#'+k+'"><\\/use><\\/svg>([\\s\\S]*?)<\\/span>'))?.[1]),now=live.get(id),said=now?.said||words(part.match(/class="status[^"]*">([\s\S]*?)<\/span>/)?.[1]);
    rows.push({id:'fg'+id,league:league.name,start:cairo(y,mo,d,h,mi),home:{name:names[0],logo:logos[0]||''},away:{name:names[1],logo:logos[1]||''},state:stateOf(said),said,minute:now?.minute??null,score:[now?.home??marks[0]??null,now?.away??marks[1]??null],...(shoot.length===2&&shoot.every(n=>n!==null)?{pens:shoot}:{}),channels:note('fb_screen').split(/\s*[,،/]\s*/).filter(Boolean),ground:note('fb_field'),round:now?.week||''});
  }
  return rows;
}
const choices=(html,id)=>[...(html.match(new RegExp('id="'+id+'"[\\s\\S]*?<\\/select>'))?.[0]||'').matchAll(/<option value="(\d+)"[^>]*>([\s\S]*?)<\/option>/g)].map(m=>[m[1],words(m[2])]).filter(x=>x[1]);
/** Every competition that the site follows this season, for the lists that the person chooses from; and the numbers of their pages, which change with the season. */
export const pagesOfFilgoal=html=>choices(html,'dd-champions'),leaguesOfFilgoal=html=>pagesOfFilgoal(html).map(x=>x[1]);
/** The mark of a competition as the site keeps it. */
export const markOfFilgoal=id=>/^\d+$/.test(id||'')?`https://semedia.filgoal.com/Photos/Championship/Medium/${id}.png`:'';
/** The marks that ESPN gives with a competition: one for a light ground, one for a dark one. */
export function marksOfEspn(data){const all=(data?.leagues?.[0]?.logos||[]).filter(l=>https(l?.href)),of=k=>https(all.find(l=>l.rel?.includes(k))?.href);const logo=of('default')||https(all[0]?.href),dark=of('dark')||logo;return logo?{logo,dark}:null;}
/** The rounds of one competition, in their order. */
export const roundsOfFilgoal=html=>choices(html,'dd-weeks');
export function readYallakora(html,day){
  const rows=[],[y,mo,d]=day.split('-').map(Number);
  for(const card of html.split(/<div class="\d+ matchCard/).slice(1)){
    const league=words(card.match(/<h2>([\s\S]*?)<\/h2>/)?.[1]);
    for(const part of card.split(/(?=<div liveScoreMatchId=")/).slice(1)){
      const names=[...part.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(m=>words(m[1])),time=part.match(/class="time">\s*(\d\d?):(\d\d)/),marks=[...part.matchAll(/class="score">([^<]*)</g)].map(m=>score(m[1]));if(names.length<2||!time)continue;
      const said=words(part.match(/class="matchStatus">([\s\S]*?)<\/div>/)?.[1]);
      rows.push({id:'yk'+part.match(/liveScoreMatchId="(\d+)/)[1],league,start:cairo(y,mo,d,Number(time[1]),Number(time[2])),home:{name:names[0]},away:{name:names[1]},state:stateOf(said),said,score:[marks[0]??null,marks[1]??null],channels:[...part.matchAll(/icon-channel">([\s\S]*?)<\/div>/g)].map(m=>words(m[1])).filter(Boolean)});
    }
  }
  return rows;
}
/** When a competition goes on after the days that were asked for. The first of a month only stands for "not known yet". */
export function nextOf(data,after){
  const days=(data?.leagues?.[0]?.calendar||[]).flatMap(c=>typeof c==='string'?[c]:(c?.entries||[]).map(e=>e.startDate).filter(d=>!/-01T/.test(d||'')));
  return days.map(d=>Date.parse(d)).filter(d=>d>after).sort((a,b)=>a-b)[0]||0;
}
export function readEspn(data){
  const rows=[];
  for(const ev of data?.events||[])for(const c of (ev.competitions?.length?ev.competitions:[ev]).slice(-1)){
    const start=Date.parse(c.date||ev.date);if(!start)continue;const type=(c.status||ev.status)?.type||{},pair=c.competitors||[],side=k=>{const x=pair.find(p=>p.homeAway===k)||pair[k==='home'?0:1],t=x?.team||x?.athlete;return t?{name:t.displayName||t.name,logo:https(t.logo||t.flag?.href||'')}:null;},home=pair.length===2?side('home'):null,away=home&&side('away'),state=/POSTPONED|CANCELED|ABANDONED/.test(type.name||'')?'off':{pre:'soon',in:'live',post:'over'}[type.state]||'soon',point=k=>{const x=pair.find(p=>p.homeAway===k);return state==='live'||state==='over'?Number(x?.score??NaN):NaN;};
    // Asian and African handbooks give the American channels only, which nobody here receives.
    rows.push({id:'es'+ev.id,title:home&&away?'':ev.name||'',start,home:home&&away?home:null,away:home&&away?away:null,state,said:'',minute:state==='live'?parseInt((c.status||ev.status)?.displayClock)||null:null,score:[point('home'),point('away')].map(n=>Number.isFinite(n)?n:null),channels:[],ground:c.venue?.fullName||ev.circuit?.fullName||'',round:''});
  }
  return rows;
}
