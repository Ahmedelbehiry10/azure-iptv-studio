// The standings and the knockout rounds of the competitions, from the same public pages as the matches, kept on this computer.
import {readFile,writeFile,rename} from 'node:fs/promises';import {join} from 'node:path';
import {AGENT,readFilgoal,pagesOfFilgoal,roundsOfFilgoal} from './sports-sources.mjs';import {byId,leagueOf} from './sports-leagues.mjs';import {liveGroups,liveRounds} from './sports-live-table.mjs';import {team,nationOf} from './sports-join.mjs';
const MIN=6e4,HOUR=60*MIN,FILGOAL='https://www.filgoal.com',API='https://site.api.espn.com/apis';
/** What FilGoal has and ESPN has not. The site numbers its pages anew every season, so the numbers are read from its own list. */
const FG=new Set('egy1 egy2 egycup egyleague egysuper uae1 uaecup uaeleague uaesuper qat1 qatcup qatuae mar1 marcup tun1 alg1 irq1 bhr1 syr1 jorcup ksasuper sui1 turcup tursuper rsa1 cafsuper cafclq cafccq afcon20q afcon17q'.split(' '));
/** The number of a competition on Yallakora, which is asked when FilGoal gives no table. */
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
/** "تونس | تحت 17" is Tunisia: the page already says which age plays. */
const plain=n=>String(n||'').replace(/&#(?:x200[ef]|820[67]);|[\u200e\u200f]/gi,'').split(' | ')[0].trim();
/** FilGoal writes won, lost, drawn. A cup has one table of everybody and then one for each group; the groups are what is played. */
export function readFilgoalTable(html){
  const parts=String(html).split('class="fg_tbl'),all=[],named=[];
  for(let i=1;i<parts.length;i++){
    const rows=[];for(const row of parts[i].split('<div class="fg_rw').slice(2)){
      const cells=[...row.matchAll(/<div class="fg_cl t3[^"]*">\s*(-?\d+)\s*<\/div>/g)].map(m=>Number(m[1])),place=Number(row.match(/fg_cl t1">\s*(\d+)/)?.[1]),name=plain(words(row.match(/<a[^>]*href="\/teams\/[^>]*>([\s\S]*?)<\/a>/)?.[1])),src=row.match(/<img[^>]+src="([^"]+)"/)?.[1]||'';if(!name||!place||cells.length<9)continue;
      const [played,,,won,lost,drawn,goals,against,points]=cells;rows.push({id:'',name,en:'',logo:https(src.startsWith('//')?'https:'+src:src),place,played,won,drawn,lost,goals,against,points});}
    if(rows.length)(/<h3>[^<]*المجموعة[^<]*<\/h3>(?:(?!<h3>)[\s\S]){0,200}$/.test(parts[i-1])?named:all).push({name:'',rows});
  }
  const groups=named.length?named:all.slice(0,1);if(groups.length>1)groups.forEach((g,i)=>{g.name='Group '+String.fromCharCode(65+i);});
  return {season:(words(html.match(/<title>([\s\S]*?)<\/title>/)?.[1]).match(/\d{4}\/\d{4}/)?.[0]||'').split('/').sort().join('/'),groups};
}
const ORDER=['ول','ثاني','ثالث','رابع','خامس','سادس','سابع','ثامن'],NTH=['first','second','third','fourth','fifth','sixth','seventh','eighth'];
/** The name of a round as ESPN writes it; nothing for a week of a league or for the groups. */
export function slugOf(name){
  const t=String(name||'');if(/[أا]سبوع|مجموع|مرحلة|جولة/.test(t))return '';const n=t.match(/\b(128|64|32|16)\b/)?.[1];if(n)return 'round-of-'+n;
  if(/ربع/.test(t))return 'quarterfinals';if(/نصف|قبل النهائي/.test(t))return 'semifinals';if(/المركز الثالث|الثالث والرابع/.test(t))return 'third-place-match';if(/نهائي/.test(t))return 'final';
  const k=ORDER.findIndex(w=>t.includes(w));if(/تمهيدي|تصفي|تأهيل/.test(t))return k<0?'preliminary':'preliminary-'+(k+1);return k<0?'':NTH[k]+'-round';
}
const unknown=n=>!n||/فائز|متأهل|خاسر|يحدد|tbd|^[?\-\s]*$/i.test(n);
/** The rounds of a cup on FilGoal. Two legs are one tie, which is settled when both are over. */
export function readFilgoalRounds(pages){
  const out=[];for(const {name,rows} of pages){const slug=slugOf(name);if(!slug||!rows.length)continue;let round=out.find(r=>r.slug===slug);if(!round)out.push(round={slug,start:Infinity,ties:[]});
    for(const m of [...rows].sort((a,b)=>a.start-b.start)){round.start=Math.min(round.start,m.start);const one=t=>unknown(t.name)?{id:'',name:'',en:'',logo:''}:{id:'f'+team(plain(t.name)).replace(/\s+/g,'-'),name:plain(t.name),en:'',logo:t.logo||''},h=one(m.home),a=one(m.away);
      let tie=h.id&&a.id&&round.ties.find(t=>t.teams.every(x=>x.id===h.id||x.id===a.id));if(!tie)round.ties.push(tie={teams:[h,a],legs:[],winner:null});const turned=tie.teams[0].id!==h.id,flip=p=>turned?[p[1],p[0]]:p,played=m.state==='live'||m.state==='over';
      tie.legs.push({start:m.start,state:m.state,score:played?flip(m.score):[null,null],...(m.pens?{pens:flip(m.pens)}:{})});}
    const legs=Math.max(...round.ties.map(t=>t.legs.length));
    for(const t of round.ties){if(t.legs.length<legs||t.legs.some(l=>l.state!=='over'||l.score.some(n=>n===null)))continue;const sum=k=>t.legs.reduce((n,l)=>n+l.score[k],0),shot=t.legs.at(-1).pens||[0,0],d=sum(0)-sum(1)||shot[0]-shot[1];if(d)t.winner=d>0?0:1;}
  }
  return arrange(out);
}
const sign=r=>[r.played,r.won,r.drawn,r.lost,r.goals,r.against,r.points].join();
/** Two tables of one competition: the teams whose numbers are the same and nobody else's are the same team. Groups are compared one by one, and of two alike the one that is known leaves the other. */
export function learnNames(a,b,known=()=>''){
  const pairs=a.groups.length===b.groups.length?a.groups.map((g,i)=>[g.rows,b.groups[i].rows]):[[a.groups.flatMap(g=>g.rows),b.groups.flatMap(g=>g.rows)]],out={},by=rows=>{const m=new Map();for(const r of rows)if(r.played>1)m.set(sign(r),[...(m.get(sign(r))||[]),r]);return m;};
  for(const [p,q] of pairs){const x=by(p),y=by(q);if([...x.keys()].filter(k=>y.has(k)).length*2<x.size)continue;
    for(const [k,list] of x){let mine=list,theirs=y.get(k)||[];if(mine.length!==theirs.length)continue;
      if(mine.length>1)for(const r of list){const name=known(r.en),hit=name&&theirs.find(t=>team(t.name)===team(name));if(hit){mine=mine.filter(v=>v!==r);theirs=theirs.filter(v=>v!==hit);}}
      if(mine.length===1)out[team(mine[0].en)]=theirs[0].name;}}
  return out;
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
  const main=rounds.filter(r=>!/third-place|3rd-place|bronze/.test(r.slug));
  // Two legs whose teams are not known yet cannot be joined by name: a round of as many ties as the one before is half of them.
  main.forEach((r,i)=>{const n=r.ties.length;if(i&&n>1&&n%2===0&&main[i-1].ties.length===n&&/quarter|semi|final/.test(r.slug)&&r.ties.every(t=>t.teams.every(x=>!x.id)&&t.legs.length===1))r.ties=r.ties.slice(0,n/2).map((t,k)=>({...t,legs:[...t.legs,...r.ties[n/2+k].legs]}));});
  for(let i=main.length-1;i>0;i--){const wanted=main[i].ties.flatMap(t=>t.teams.map(x=>x.id)).filter(Boolean),at=t=>{const n=Math.min(...t.teams.map(x=>{const k=wanted.indexOf(x.id);return x.id&&k>=0?k:1e6;}));return n;};main[i-1].ties=main[i-1].ties.map((t,k)=>[at(t),k,t]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);}
  return rounds;
}
/** The rounds of one cup from two sources: each round is taken from the one that has more of it, and a team keeps one number in all of them. */
export function joinRounds(own=[],cup=[],name=()=>''){
  if(!cup.length)return own;const ids=new Map(cup.flatMap(r=>r.ties.flatMap(t=>t.teams)).filter(x=>x.id).map(x=>[team(x.name),x])),size=r=>r.ties.length*1000+r.ties.flatMap(t=>t.legs).filter(l=>l.state==='over').length;
  // The same minute and the same goals, and no other match like it: the two sources speak of the same teams.
  const same=new Map(),sign=t=>t.legs[0]?.state==='over'&&t.teams.every(x=>x.id)?Math.round(t.legs[0].start/(15*MIN))+'|'+t.legs[0].score:'',by=rounds=>{const m=new Map();for(const t of rounds.flatMap(r=>r.ties)){const k=sign(t);if(k)m.set(k,[...(m.get(k)||[]),t]);}return m;},theirs=by(cup);
  for(const [k,list] of by(own)){const hit=theirs.get(k)||[];if(list.length===1&&hit.length===1)list[0].teams.forEach((x,i)=>same.set(x.id,hit[0].teams[i]));}
  const mine=own.map(r=>({...r,ties:r.ties.map(t=>({...t,teams:t.teams.map(x=>ids.get(team(name(x)))||same.get(x.id)||x)}))})),out=[...cup],key=t=>t.legs[0]?.state==='over'?t.teams.map(x=>x.id).sort().join()+'|'+Math.round(t.legs[0].start/HOUR):'',told=but=>new Set(cup.filter(r=>r!==but).flatMap(r=>r.ties).map(key).filter(Boolean));
  for(const r of mine){const k=out.findIndex(c=>c.slug===r.slug||Math.abs(c.start-r.start)<5*24*HOUR),had=told(out[k]),fresh={...r,ties:r.ties.filter(t=>!had.has(key(t)))};if(!fresh.ties.length)continue;if(k<0)out.push(fresh);else if(size(fresh)>size(out[k]))out[k]=fresh;}
  return arrange(out.sort((a,b)=>a.start-b.start).map(r=>({...r,ties:[...r.ties]})));
}
/** The months in which a competition plays its knockout rounds, by its own calendar. */
export function knockoutMonths(data){
  const out=new Set();for(const c of data?.leagues?.[0]?.calendar||[])for(const x of c?.entries||[]){if(OPEN.test(String(x.label||'').toLowerCase().replace(/\s+/g,'-')))continue;const a=new Date(x.startDate),b=Date.parse(x.endDate);if(!Number.isFinite(b)||Number.isNaN(+a))continue;
    for(let d=Date.UTC(a.getUTCFullYear(),a.getUTCMonth(),1);d<b;d=new Date(d).setUTCMonth(new Date(d).getUTCMonth()+1))out.add(new Date(d).toISOString().slice(0,7).replace('-',''));}
  return [...out].sort().slice(-9);
}
export const hasTable=l=>Boolean(l&&l.sport==='football'&&(l.espn||YK[l.id]||FG.has(l.id)));
/** Raised whenever the sources or the way they are read change, so that tables kept by an older version are asked for anew. */
const READER=2;
export function sportsTables({dir,board,fetchImpl=fetch,clock=Date.now}){
  const FILE=join(dir,'sports-tables-v1.json'),busy=new Map(),teams=new Map();let data={reader:READER,marks:{},tables:{},names:{},learned:{},pages:{at:0,ids:{}}},loaded=null,saving=null;
  const load=()=>loaded||=(async()=>{try{const was=JSON.parse(await readFile(FILE,'utf8'));data={...data,...was,reader:READER};
    // What an earlier way of reading kept is shown only if nothing newer comes.
    if(was.reader!==READER){data.learned={};for(const t of Object.values(data.tables))Object.assign(t,{at:0,roundsAt:0,cupAt:0});}}catch{}})();
  const save=async()=>{await writeFile(FILE+'.tmp',JSON.stringify(data),{mode:0o600});await rename(FILE+'.tmp',FILE);},keep=()=>{clearTimeout(saving);saving=setTimeout(()=>save().catch(()=>{}),1000);saving.unref?.();};
  async function page(url,kind='json'){const r=await fetchImpl(url,{headers:{'user-agent':AGENT,'accept-language':'ar'},signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HTTP '+r.status);return r[kind]();}
  /** While a match of the competition is on, or has just ended, its table is asked for again after two minutes. */
  async function hot(id){const now=clock();return (await board.all()).some(m=>m.league===id&&(m.state==='live'||m.start<now&&m.start>now-4*HOUR));}
  const arabic=en=>{const n=nationOf(en);return n?.name||data.names[team(en)]||board.arabic(en)||'';},named=x=>x.name?x:{...x,...(x.en&&arabic(x.en)?{name:arabic(x.en)}:{name:x.en})};
  /** Clubs of a continental competition get their Arabic names from the tables of their own countries, once a month. */
  const HOMES=['eng1','esp1','ita1','ger1','fra1','por1','tur1'];
  async function teach(){for(const id of HOMES){if(clock()-(data.learned[id]||0)<30*24*HOUR)continue;try{const got=await fetchOne(byId.get(id),data.tables[id],false);data.tables[id]=got;keep();}catch{}}}
  /** Where FilGoal keeps each competition this season; asked for once a day. */
  let looking=null;
  async function numbers(){if(clock()-data.pages.at<24*HOUR)return data.pages.ids;try{await(looking||=(async()=>{const ids={};for(const [n,name] of pagesOfFilgoal(await page(FILGOAL+'/matches/','text')))ids[leagueOf(name).id]||=n;if(Object.keys(ids).length)data.pages={at:clock(),ids};})().finally(()=>{looking=null;}));}catch{}return data.pages.ids;}
  /** The knockout rounds of a cup. A round that ended days ago is not asked for again. */
  async function cup(l,n,old){
    const at=`${FILGOAL}/championships/${n}/matches/x?championshipId=${n}`,first=await page(at,'text'),list=roundsOfFilgoal(first),middle=list.findIndex(x=>/مجموع|مرحلة الدوري/.test(x[1])),chosen=(l.q&&l.of?list.slice(0,middle<0?undefined:middle):list.slice(middle+1)).filter(x=>slugOf(x[1])),pages=[],kept=[];
    for(const [id,name] of chosen){const had=(old||[]).find(r=>r.slug===slugOf(name));if(had&&had.ties.length&&had.ties.every(t=>t.winner!==null&&t.legs.every(g=>g.start<clock()-72*HOUR))){kept.push(had);continue;}pages.push({name,rows:readFilgoal(await page(at+'&roundId='+id,'text'))});}
    // A competition without rounds of its own, such as a super cup, is its few matches.
    if(!list.length){const rows=readFilgoal(first);if(rows.length&&rows.length<=2)pages.push({name:'النهائي',rows});}
    return arrange([...kept,...readFilgoalRounds(pages)].sort((a,b)=>a.start-b.start));
  }
  let teaching=null;const taught=()=>teaching||=teach().finally(()=>{teaching=null;});
  async function fetchOne(l,old,live){
    const out={at:clock(),season:'',groups:[],rounds:old?.rounds||[],roundsAt:old?.roundsAt||0};let failed=null;
    if(l.espn){
      const ask=async()=>{const got=readStandings(await page(`${API}/v2/sports/${l.espn}/standings`));out.season=got.season;out.groups=got.groups;};
      const tree=async()=>{if(clock()-out.roundsAt<(live?2*MIN:6*HOUR))return;const base=`${API}/site/v2/sports/${l.espn}/scoreboard`,months=knockoutMonths(await page(base)),events=[];for(const m of months)events.push(...((await page(`${base}?limit=300&dates=${m}`)).events||[]));out.rounds=readRounds(events);out.roundsAt=clock();};
      const done=await Promise.allSettled([ask(),tree()]);failed=done.find(x=>x.status==='rejected')?.reason;if(done[0].status==='rejected'&&old){out.season=old.season;out.groups=old.groups;}if(done.every(x=>x.status==='rejected'))throw failed;
    }
    const part=Boolean(l.q&&l.of&&!l.espn),fg=(await numbers())[part?l.of:l.id],learn=l.espn&&out.groups.length&&clock()-(data.learned[l.id]||0)>24*HOUR,taught=got=>{if(!got.groups.length)return false;Object.assign(data.names,learnNames(out,got,arabic));data.learned[l.id]=clock();return true;};let bad=null,done=false;
    if(fg&&!part&&(!l.espn||learn))try{const got=readFilgoalTable(await page(`${FILGOAL}/championships/${fg}/standings/x`,'text'));if(l.espn)done=taught(got);else if(got.groups.length)Object.assign(out,got);}catch(e){bad=e;}
    if(YK[l.id]&&(l.espn?learn&&!done:!out.groups.length))try{const got=readYallakoraTable(await page(`https://www.yallakora.com/tour-standing/${YK[l.id]}/x`,'text'));const begun=x=>(x?.groups||[]).some(g=>g.rows.some(r=>r.played));if(l.espn)taught(got);else if(got.groups.length&&(begun(got)||!begun(old))){Object.assign(out,got);bad=null;}}catch(e){bad||=e;}
    if(fg&&!/friendly/.test(l.id)&&(!l.espn||!out.groups.length)&&(l.espn||clock()-out.roundsAt>=(live?2*MIN:6*HOUR)))try{
      if(l.espn)out.own=old?.own&&out.roundsAt===old.roundsAt?old.own:out.rounds;
      if(l.espn&&clock()-(old?.cupAt||0)<(live?2*MIN:6*HOUR)){out.cup=old.cup;out.cupAt=old.cupAt;}else{out.cup=await cup(l,fg,old?.cup);out.cupAt=clock();}
      if(l.espn)out.rounds=joinRounds(out.own,out.cup,x=>arabic(x.en));else{out.rounds=out.cup;out.roundsAt=clock();}
    }catch(e){bad||=e;}
    if(!l.espn&&!out.groups.length&&!out.rounds.length){if(bad)throw bad;if(old?.groups.length||old?.rounds.length){out.season=old.season;out.groups=old.groups;}}
    if(!l.espn&&out.groups.length===0&&old?.groups.length&&bad){out.season=old.season;out.groups=old.groups;}
    // Zeros while the first source was silent: it is asked again in two minutes, not in half an hour.
    if(!l.espn&&(!fg||bad)&&out.groups.length&&!out.groups.some(g=>g.rows.some(r=>r.played)))out.at=clock()-28*MIN;
    return out;
  }
  async function table(id){
    await load();const l=byId.get(String(id));if(!l)throw Error('unknown competition');if(!hasTable(l))return {id:l.id,none:true,groups:[],rounds:[],at:0};
    const old=data.tables[l.id],live=await hot(l.id);let trouble=false;
    if(!old||clock()-old.at>(live?2*MIN:30*MIN)){
      if(!busy.has(l.id))busy.set(l.id,fetchOne(l,old,live).then(x=>{data.tables[l.id]=x;keep();}).finally(()=>busy.delete(l.id)));
      // While a match is on the goals are added to what is already here, and the source is read beside it.
      const run=busy.get(l.id);if(live&&old&&clock()-old.at<10*MIN)run.catch(()=>{});else try{await run;}catch(e){trouble=true;if(!old)throw Error('الجدول غير متاح الآن. أعد المحاولة بعد قليل.',{cause:e});}
    }
    if(['ucl','uel','uecl','cwc'].includes(l.id)&&HOMES.some(x=>clock()-(data.learned[x]||0)>30*24*HOUR))await Promise.race([taught(),new Promise(ok=>setTimeout(ok,7000).unref?.())]);
    // The crest of a team that the page did not give is the one of its matches.
    const t=data.tables[l.id],own=(await board.all()).filter(m=>m.league===l.id),crests=new Map();for(const m of own)for(const s of [m.home,m.away])if(s?.logo)crests.set(team(s.name),s.logo);
    const dress=x=>{const y=named(x);return {...y,logo:y.logo||crests.get(team(y.name))||''};};
    const rounds=liveRounds({rounds:t.rounds.map(r=>({...r,ties:r.ties.map(x=>({...x,teams:x.teams.map(s=>s.en||s.name?dress(s):{...s,name:''})}))})),matches:own,now:clock()});
    data.marks||={};for(const [k,x] of Object.entries(data.marks))if(clock()-x.at>48*HOUR)delete data.marks[k];const known=Object.keys(data.marks).length,groups=liveGroups({groups:t.groups.map(g=>({...g,rows:g.rows.map(dress)})),rounds,matches:own,marks:data.marks,at:t.at,now:clock()});if(Object.keys(data.marks).length!==known)keep();
    return {id:l.id,at:t.at,live,on:groups.some(g=>g.rows.some(r=>r.live))||rounds.some(r=>r.ties.some(x=>x.legs.some(y=>y.state==='live'))),trouble,season:t.season,groups,rounds};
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
