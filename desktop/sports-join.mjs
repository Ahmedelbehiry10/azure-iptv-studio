// One match out of what several pages say about it. The pages spell the teams differently, some in Arabic and some in English,
// and for a round that is still far they do not even agree on the day.
import {byId,leagueOf,stageOf,fold} from './sports-leagues.mjs';import {NATIONS} from './national-teams.mjs';import {cairoDay} from './sports-sources.mjs';
const DAY=864e5,NEAR=3.5*DAY,MIN=6e4;
const memo=f=>{const seen=new Map();return s=>{const k=String(s||'');if(!seen.has(k)){if(seen.size>6000)seen.clear();seen.set(k,f(k));}return seen.get(k);};};
export const team=memo(s=>fold(String(s||'').split('|')[0]).replace(/^(?:ال)?(?:نادي|فريق) /,'').replace(/(^| )ال(?=\S{3})/g,'$1').replace(/ (?:اف سي|sc|fc)$/,'').replace(/^(?:اف سي|fc) /,'').replace(/ /g,''));
const pairs=s=>new Set(Array.from({length:Math.max(0,s.length-1)},(_,i)=>s.slice(i,i+2)));
/** 1 for the same name, less for two spellings of it: "هوريا" and "حوريا كوناكري". */
export function alike(x,y){if(x===y)return 1;if(x.length>3&&y.includes(x)||y.length>3&&x.includes(y))return .8;const a=pairs(x),b=pairs(y);let n=0;for(const p of a)n+=b.has(p);return a.size+b.size?2*n/(a.size+b.size):0;}
// Names that the matches cannot teach by themselves: nations, and African clubs whose rounds have no agreed hour.
const CLUBS={'Al Hilal Omdurman':'الهلال','RSB Berkane':'نهضة بركان','MC Alger':'مولودية الجزائر','USM Alger':'اتحاد العاصمة','CR Belouizdad':'شباب بلوزداد','Young Africans':'يانج أفريكانز',Zamalek:'الزمالك','Al Ahly':'الأهلي','Pyramids FC':'بيراميدز','Al Masry':'المصري','Orlando Pirates':'أورلاندو بايرتس','Mamelodi Sundowns':'ماميلودي صن داونز','Kaizer Chiefs':'كايزر تشيفز','Simba SC':'سيمبا','Esperance Sportive de Tunis':'الترجي','Club Africain':'الإفريقي','Club Sportif Sfaxien':'الصفاقسي','Étoile Sportive du Sahel':'النجم الساحلي','Petro de Luanda':'بترو أتلتيكو','FC Nouadhibou':'نواذيبو','Horoya':'هوريا','Maghreb As De Fès':'المغرب الفاسي','Raja Casablanca':'الرجاء البيضاوي','Wydad Casablanca':'الوداد الرياضي','AS FAR Rabat':'الجيش الملكي','TP Mazembe':'مازيمبي',Galatasaray:'جالاتا سراي',Fenerbahce:'فنربخشة',Besiktas:'بشكتاش',Trabzonspor:'طرابزون سبور','Ajax Amsterdam':'أياكس','PSV Eindhoven':'بي إس في أيندهوفن','Feyenoord Rotterdam':'فينورد','Boca Juniors':'بوكا جونيورز','River Plate':'ريفر بليت',Olympiacos:'أولمبياكوس',Panathinaikos:'باناثينايكوس','DR Congo':'الكونغو الديمقراطية'};
export const SEED=(()=>{const out={};try{const en=new Intl.DisplayNames('en',{type:'region'}),ar=new Intl.DisplayNames('ar',{type:'region'});for(let a=65;a<91;a++)for(let b=65;b<91;b++){const c=String.fromCharCode(a,b),n=en.of(c);if(n&&n!==c)out[team(n)]=ar.of(c);}}catch{}for(const n of NATIONS)out[team(n.en)]=n.name;for(const [n,v] of Object.entries(CLUBS))out[team(n)]=v;return out;})();
const nation=new Map(NATIONS.flatMap(n=>[n.en,...n.names].map(x=>[team(x),n])));
/** The national team behind a name, however a page spells it. A second or a youth team is none. */
export const nationOf=name=>/[|(]/.test(String(name))?null:nation.get(team(name))||null;
// A page may write a word that is not known here; a match cannot be on before its hour.
const RANK={soon:0,live:1,off:2,over:3};
/** @param known English name → Arabic name, learned from the matches themselves and kept for the next time. */
export function joinMatches({fg=[],yk=[],es=[],known={},now=Date.now()}){
  const names=new Map(Object.entries({...SEED,...known})),said=t=>names.get(team(String(t?.name||'').replace(/ U-?\d\d$/,''))),leagues=new Map(),place=r=>{const l=stageOf(r.leagueId?byId.get(r.leagueId):leagueOf(r.league),r.start);if(!leagues.has(l.id))leagues.set(l.id,{groups:[],es:[],crowd:new Map()});return [l.id,leagues.get(l.id)];};
  const crowd=(box,src,r)=>{const k=src+r.start;box.crowd.set(k,(box.crowd.get(k)||0)+1);};
  for(const r of fg){const [,box]=place(r);box.groups.push({fg:r});crowd(box,'fg',r);}
  for(const r of yk){
    const [,box]=place(r),h=team(r.home.name),a=team(r.away.name);crowd(box,'yk',r);
    const close=box.groups.filter(g=>g.fg&&!g.yk&&Math.abs(g.fg.start-r.start)<NEAR).sort((x,y)=>Math.abs(x.fg.start-r.start)-Math.abs(y.fg.start-r.start)),side=g=>[team(g.fg.home.name),team(g.fg.away.name)];
    const twin=close.find(g=>{const [x,y]=side(g);return x===h&&y===a;})||close.find(g=>{const [x,y]=side(g),p=alike(x,h),q=alike(y,a);return p===1||q===1||p+q>=1.2;});
    if(twin)twin.yk=r;else box.groups.push({yk:r});
  }
  for(const r of es){const [,box]=place(r);box.es.push(r);crowd(box,'es',r);}
  for(const box of leagues.values()){
    if(!box.groups.length||!box.es.length)continue;const base=g=>g.fg||g.yk;let moved=true;
    const attach=(g,r)=>{g.es=r;r.placed=true;for(const k of ['home','away'])if(!said(r[k]))names.set(team(r[k].name),base(g)[k].name);moved=true;};
    while(moved){moved=false;
      for(const r of box.es){
        if(r.placed||!r.home)continue;const free=box.groups.filter(g=>!g.es&&Math.abs(base(g).start-r.start)<NEAR),h=said(r.home),a=said(r.away);
        if(h||a){const fits=free.filter(g=>[g.fg,g.yk].some(x=>x&&(!h||alike(team(x.home.name),team(h))>.75)&&(!a||alike(team(x.away.name),team(a))>.75)));if(fits.length===1||fits.length>1&&h&&a)attach(fits[0],r);continue;}
        // Nobody known yet: the only match of its hour on both sides, on a day of which both sides know as many.
        const at=x=>Math.abs(x.start-r.start)<=5*MIN,day=x=>cairoDay(x.start)===cairoDay(r.start),slot=free.filter(g=>[g.fg,g.yk].some(x=>x&&at(x)));
        if(slot.length===1&&box.es.filter(x=>at(x)).length===1&&box.groups.filter(g=>[g.fg,g.yk].some(x=>x&&at(x))).length===1&&box.es.filter(day).length===box.groups.filter(g=>[g.fg,g.yk].some(x=>x&&day(x))).length)attach(slot[0],r);
      }
    }
  }
  const out=[];
  for(const [league,box] of leagues){
    for(const g of box.groups)out.push(one(league,box,g));
    for(const r of box.es)if(!r.placed&&!box.groups.some(g=>!g.es&&Math.abs((g.fg||g.yk).start-r.start)<1.5*DAY)&&!twice(box,r))out.push(one(league,box,{es:r}));
    for(const r of box.es)delete r.placed;
  }
  function twice(box,r){const h=said(r.home),a=said(r.away);return Boolean(h&&a)&&box.groups.some(g=>{const x=g.fg||g.yk;return team(x.home.name)===team(h)&&team(x.away.name)===team(a);});}
  function one(league,box,g){
    const list=[g.fg,g.yk,g.es].filter(Boolean).map(r=>r.state==='live'&&r.start-now>20*MIN?{...r,state:'soon',said:''}:r),main=list[0],src=r=>r.id.slice(0,2);
    // The hour that two of them give; otherwise the one that did not write the same hour beside a whole round.
    const pair=list.find((r,i)=>list.some((q,j)=>i!==j&&Math.abs(q.start-r.start)<=30*MIN)),own=[g.es,g.yk,g.fg].filter(Boolean),when=pair||own.find(r=>(box.crowd.get(src(r)+r.start)||0)<4)||own[0];
    const top=list.reduce((a,b)=>RANK[b.state]>RANK[a.state]?b:a),stale=top.state==='live'&&now-when.start>5*36e5,tv=list.find(r=>r.channels?.length),side=k=>{const t=main[k];if(!t)return null;const ar=src(main)==='es'?said(t):t.name,en=g.es?.[k]?.name||'';return {name:ar||t.name,...(en?{en}:{}),logo:t.logo||list.map(r=>r[k]?.logo).find(Boolean)||'',...(g.es?.[k]?.logo?{art:g.es[k].logo}:{})};};
    return {id:main.id,league,title:main.title||'',start:when.start,...(list.length>1&&!pair&&when.start-now>DAY?{unsure:true}:{}),home:side('home'),away:side('away'),state:stale?'over':top.state,said:stale?'':top.said,minute:top.state==='live'&&!stale?top.minute??g.es?.minute??null:null,score:top.score,channels:tv?.channels||[],ground:main.ground||g.es?.ground||'',round:main.round||''};
  }
  return {matches:out.sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id)),known:Object.fromEntries([...names].filter(([k,v])=>SEED[k]!==v))};
}
