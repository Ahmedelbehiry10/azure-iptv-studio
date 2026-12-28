/* The television as the phone of the person reaches it: the number that joins the two, what is told to the phone, and what the phone may ask for.
 * Whoever speaks here has been let in by that number; the shell keeps everyone else away. */
import {shell} from './shell.js';
import {TONES,MODES} from './tones.js';
import {lib} from './library.js';
import {watch} from './watch.js';
import {known,resume,openTitle,channels,tuneTo,refresh,openShelf,showLiveOf} from './pages.js';
import {own,lock,CHOICES} from './choices.js';
import {pack,unpack} from './luggage.js';
import {sportsPicks,takePicks,nextOf,gamesOf,freshGames,showMatch} from './sports.js';
import {tongue} from './tongue.js';
import {el,button,round,note} from './ui.js';
let app,press,write,around,mind,looks,hub={phones:[]},told='',listed='',last=0,due=0,sound=null,before=null;
const slim=r=>r&&{t:r.t,i:r.i,l:r.l,y:r.y,k:r.k,e:r.e,r:r.r,u:r.u,ua:r.ua,rf:r.rf},part=e=>e&&{i:e.i,s:e.s,e:e.e,t:e.t,l:e.l,x:e.x,m:e.m,u:e.u};
const here=()=>lib.now?{mark:lib.now.mark||'',id:lib.now.id}:null,say=x=>shell.hubSay(JSON.stringify(x));

/* ---- what the phone sees ---- */
function state(){
 const w=watch.seen,a=around(),room=['room','fill'].includes(app.now());
 return {op:'state',page:app.now(),look:document.documentElement.dataset.look,vol:sound,around:a,room,first:!!hub.launcher,playing:w?{t:w.row.t,l:w.row.l||'',k:w.row.k,i:w.row.i,sub:w.ep?`${w.ep.s}×${w.ep.e}`:'',live:w.live,at:Math.round(w.t),d:Math.round(w.d),on:w.on,wait:w.wait,error:w.error,full:app.now()==='watch',sides:w.sides,loved:lib.loves(w.row),next:w.live?nextOf(w.row):''}:null};
}
/** Told at once when something changed, and each two seconds while a film goes on. One that stands still is told when it is moved. */
function tell(force=false){
 clearTimeout(due);due=0;if(!hub.phones.some(p=>p.on))return;const s=state(),flat=JSON.stringify({...s,playing:s.playing&&{...s.playing,at:s.playing.on?0:s.playing.at}});if(!force&&flat===told&&!(s.playing?.on&&Date.now()-last>1900))return;told=flat;last=Date.now();say(s);
 if(s.page==='live'||s.playing?.live){const list=channels().map(({i,t})=>({i,t})),flat=JSON.stringify(list);if(force||flat!==listed){listed=flat;say({op:'channels',list});}}
}
export const soon=()=>{due||=setTimeout(()=>tell(),90);};
async function settings(){
 const apps=await shell.apps().catch(()=>[]);
 say({op:'settings',look:app.pref.look,tone:app.pref.tone,mode:app.pref.mode,tones:TONES,own:own.all,lock:lock.on,accounts:lib.accounts.map(({id,name,kind,mark,until})=>({id,name,kind,mark,until})),now:lib.now?.id||'',mind:mind.ready(),tongue:tongue.now,name:hub.name||'',hand:!!hub.hand,version:hub.version||'',renew:!!hub.renew,launcher:!!hub.launcher,apps,looks,phones:hub.phones.length});
}

/* ---- what the phone asks for ---- */
const DO={
 go:({page})=>{if(['home','movies','series','live','sports','lists','find','empty','me'].includes(page)){if(app.now()==='watch')watch.leave();page==='home'?app.home():app.go(page);}},
 loved:()=>{showLiveOf('♥');},shelves:()=>{app.go('live');setTimeout(()=>openShelf('live'),260);},
 seek:({t})=>{if(!watch.live&&t>=0)watch.seek(+t);},jump:({d})=>watch.jump(+d||0),toggle:()=>press('toggle'),next:()=>watch.act('next'),previous:()=>watch.act('previous'),
 async volume({v}){const now=await shell.level('sound',0);if(now!==null)sound=await shell.level('sound',Math.max(0,Math.min(1,+v))-now);soon();},
 track:({kind,k})=>{if(['audio','text','video'].includes(kind)&&typeof k==='string')shell.film('track',{kind,k});},tracks:()=>say({op:'tracks',...(watch.seen?.tracks||{}),eps:(watch.eps||[]).slice(0,400).map(part),ep:watch.seen?.ep?.i||'',line:(l=>{const from=Math.max(0,l.at-60);return {from,at:l.at,rows:l.rows.slice(from,from+200).map(x=>x.t)};})(watch.line)}),
 episode:({i})=>watch.episode(i),tune:({i})=>{if(app.now()!=='live'&&app.now()!=='watch')app.go('live');tuneTo(String(i));},last:()=>{const l=before;if(l)tuneTo(l);},love:()=>{const r=watch.row;if(r){lib.love(r);soon();}},
 pick:({k})=>watch.pick(+k),fit:()=>app.S.watch.querySelector('.fit')?.click(),sleepy:()=>note('سيتوقف التلفاز بعد دقيقة. اضغط أي زر ليبقى يعمل'),
 evening:()=>app.S.watch.querySelector('.of-seat')?.click(),close:()=>{if(app.now()==='watch')watch.leave();else watch.stop();},
 /** The film goes on in the hand: the phone is told what and where, and only then does it stop here. */
 take:()=>{const w=watch.seen;if(!w)return;say({op:'taken',row:slim(w.row),ep:part(w.ep),eps:(watch.eps||[]).slice(0,600).map(part),at:w.t,live:w.live,whose:here()});setTimeout(()=>{if(app.now()==='watch')watch.leave();else watch.stop();},300);},
 async play({row,ep,eps,at,live,whose}){if(!row?.t||!await mine(whose))return;const r={...slim(row),acc:lib.now.id};if(live){watch.tune(r,{});watch.full();}else watch.open(r,{ep:ep?part(ep):null,eps:Array.isArray(eps)&&eps.length?eps.map(part):null,at:+at||0});if(live&&app.now()!=='watch')app.go('watch');},
 title:({row})=>{if(row?.t)openTitle({...slim(row),acc:lib.now?.id});},
 ear:x=>mind.ear?.({v:+x.v,text:x.text}),
 async ask({text}){const said=await mind.hear(String(text||'').slice(0,600));say({op:'said',text:said||''});if(said)void shell.speak(said,tongue.voice);},
 power:()=>shell.power(),hand:()=>shell.hand(),launch:({id})=>shell.launch(String(id)),apps:()=>shell.appsPage()
};
/** The subscription that the phone speaks of, known by its mark, since its number may differ here. */
async function mine(whose){if(!whose||!lib.now)return !!lib.now;const a=lib.accounts.find(a=>whose.mark?a.mark===whose.mark:a.id===whose.id);if(!a){note('هذا الاشتراك غير موجود على التلفاز. انقله من الهاتف');return false;}if(a!==lib.now){watch.stop();await lib.use(a);}return true;}
const SET={
 /* A phone has more looks than a television: the nearer of the two is worn. */look:v=>{if(/^[a-z]{3,8}$/.test(v))app.dress(v);},tone:v=>{if(TONES.some(t=>t[0]===v))app.dress('',v);},mode:v=>{if(MODES.some(m=>m[0]===v))app.dress('','',v);},tongue:v=>{if(['ar','en','fr','es','it'].includes(v)&&v!==tongue.now){tongue.set(v);location.reload();}},
 lock:async v=>{if(v===false)lock.free();else if(!await lock.shut(String(v)))return;await lib.child(lock.on);app.home();},
 async account(v){const a=lib.accounts.find(a=>a.id===v);if(a&&a!==lib.now){watch.stop();await lib.use(a);app.home();if(!lib.full||lib.old)void refresh();}},
 async part(v){if(lib.accounts.some(a=>a.id===v)){if(lib.now?.id===v)watch.stop();await lib.part(v);app.home();}},
 order:v=>{if(Array.isArray(v))shell.order(v.map(String).slice(0,60));},hidden:v=>{if(Array.isArray(v))void shell.apps().then(l=>shell.order(l.map(a=>a.id),v.map(String).slice(0,200)));},name:v=>shell.hubName(String(v).trim().slice(0,40))
};
async function hear(m){
 switch(m.op){
  case 'key':return press(String(m.k));case 'text':return write(m.text,!!m.done);
  case 'do':await DO[Object.hasOwn(DO,m.cmd)?m.cmd:'']?.(m);return soon();
  case 'hello':told=listed='';sound=await shell.level('sound',0);return tell(true);
  case 'settings':return settings();
  case 'set':if(Object.hasOwn(CHOICES,m.k)){own.take(m.k,m.v);if(['words','plate'].includes(m.k))shell.film('words',{v:own.all.words,plate:own.all.plate});if(watch.seen)own.tracks(watch.seen.tracks,(kind,k)=>shell.film('track',{kind,k}));}else await SET[Object.hasOwn(SET,m.k)?m.k:'']?.(m.v);return settings();
  /* The safe copy of this television lies on the phone, and comes back from there. */
  case 'copy':try{localStorage.setItem('infinity.copied',Date.now());}catch{}return say({op:'copied',at:Date.now(),data:pack(),sports:await sportsPicks(),front:await shell.homeOwn().catch(()=>''),...(l=>({order:l.map(a=>a.id),hidden:l.filter(a=>a.hidden).map(a=>a.id)}))(await shell.apps().catch(()=>[]))});
  case 'given':if(m.accounts){const list=await shell.accounts().catch(()=>null);if(list){lib.accounts=list;for(const a of list)if(!lib.now)await lib.use(a);/* When everything comes over, the page starts anew at once and this is left to it. */setTimeout(()=>{if(lib.now&&!lib.full){app.home();void refresh();}},1500);}}if(m.mind)await mind.again();return;
  case 'move':{const n=unpack(m.data,{ids:m.ids||{}});if(m.sports)await takePicks(m.sports);if(m.order)shell.order(m.order.map(String).slice(0,60),Array.isArray(m.hidden)?m.hidden.map(String).slice(0,200):undefined);if(m.front&&typeof m.front==='string'&&m.front.length<20000)await shell.homeOwn(m.front).catch(()=>{});say({op:'moved',n});sessionStorage.setItem('infinity.moved','1');setTimeout(()=>location.reload(),400);return;}
 }
}

/* ---- the page with the number ---- */
function paint(){
 const s=app.S.pair,open=hub.code,box=el('div','pair-now'),list=el('div','pair-list'),code=el('div','pair-code');code.dir='ltr';code.setAttribute('aria-label',open?[...open].join(' '):'');
 for(const d of open||'····')code.append(el('b','',d));
 box.append(el('h1','','ربط الهاتف'),el('p','soft','افتح Infinity Studio على الهاتف، واختر «التحكم بالتلفاز»، ثم اكتب هذا الرقم'),code,el('p','soft pair-name',hub.name||''));if(hub.at){const p=el('p','soft','إذا لم يظهر التلفاز على الهاتف، فاكتب هذا العنوان: '),b=el('bdi','',hub.at);p.append(b);box.append(p);}
 for(const p of hub.phones){const b=button('row','','phone',()=>{shell.hubPart(p.id);});b.setAttribute('aria-label','فصل '+p.name);const t=el('span'),n=el('strong','',p.name);n.dir='auto';t.append(n,el('small','',p.on?'متصل الآن':'اضغط لفصله'));b.append(t);list.append(b);}
 if(hub.phones.length)box.append(el('h2','','الهواتف المتصلة'),list);box.append(button('main','رجوع','',()=>app.back()));
 s.replaceChildren(app.bar(round('home','رجوع',()=>app.back()),el('span','ends')),box);
}
export function television(x){
 ({app,press,write,around,mind,looks}=x);shell.farSoon=soon;
 shell.on('hub',m=>{const was=hub;hub=JSON.parse(m.text);if(app.now()==='pair'){paint();const fresh=hub.phones.find(p=>p.on&&!was.phones?.some(q=>q.id===p.id));if(fresh){note(`«${fresh.name}» متصل`);app.back();}}if(hub.phones.some(p=>p.on))soon();});
 shell.on('far',m=>{let x;try{x=JSON.parse(m.text);}catch{return;}void hear(x).catch(()=>{});});
 setInterval(()=>tell(),1000);let channel='';const watchChannel=()=>{const i=watch.live?watch.row?.i:'';if(i&&i!==channel){if(channel)before=channel;channel=i;}};setInterval(watchChannel,800);
 void shell.hub().then(h=>{hub=h;},()=>{});if(sessionStorage.getItem('infinity.moved')){sessionStorage.removeItem('infinity.moved');setTimeout(()=>note('نقل كل شيء من الهاتف'),900);}
 // The launcher wears the same look, and knows where a film was left, at once.
 let shelfDue=0;const shelfSoon=()=>{clearTimeout(shelfDue);shelfDue=setTimeout(shelf,120);};const seen=new MutationObserver(shelfSoon);seen.observe(document.documentElement,{attributes:true,attributeFilter:['data-look','data-tone','lang']});seen.observe(document.body,{attributes:true,attributeFilter:['data-s']});document.addEventListener('visibilitychange',()=>{if(document.hidden)shelf();});
 shelf();setInterval(shelf,60000);shell.on('begin',m=>{let x;try{x=JSON.parse(m.text);}catch{return;}begin(x);});
 return {open(){hub={...hub,code:''};paint();void shell.hub(true).then(h=>{hub=h;if(app.now()==='pair')paint();},()=>note('اربط التلفاز بشبكة Wi-Fi أولا'));},close(){void shell.hub(false).then(h=>{hub=h;},()=>{});},get phones(){return hub.phones;}};
}
/** The first screen sent the person here with a film that was begun, or to look for one. The library may still be opening. */
function begin(x,tries=40){
 if(x.find)return app.go('find');if(x.mind){app.ask();if(x.words)setTimeout(()=>void mind.hear(String(x.words).slice(0,300)),600);return;}if(x.pair)return app.pair();if(x.mindset){app.go('me');setTimeout(()=>document.querySelector('.mind-part .row')?.click(),500);return;}if(x.match&&lib.now)return showMatch(String(x.match));if(['movies','series','live','sports','lists'].includes(x.page))return lib.now?app.go(x.page):undefined;if(x.live)return lib.now&&lib.full?(showLiveOf('♥'),void setTimeout(()=>{tuneTo(String(x.live));setTimeout(()=>watch.live&&watch.full(),400);},600)):tries&&setTimeout(()=>begin(x,tries-1),300);const s=lib.going().find(s=>s.row.i===x.i&&s.row.k===x.k&&(!x.acc||s.row.acc===x.acc));if(s)return x.about?void openTitle({...s.row}):void resume(s.row);
 if(tries&&(!lib.now||!lib.full))setTimeout(()=>begin(x,tries-1),300);
}
/* ---- what the first screen of the television shows ---- */
let hung='';const facts=new Map();let asking=false;
/** The story and the wide picture of what was begun. One film after the other, and only once for each. */
async function tellFacts(){if(asking)return;asking=true;try{for(const s of lib.going().slice(0,8)){const k=lib.key(s.row);if(facts.has(k))continue;const a=await known(s.row);facts.set(k,a?{p:String(a.plot||'').slice(0,320),w:a.wide||'',g:(a.genre||[]).slice(0,2),y:String(s.row.y||a.year||''),r:+(s.row.r||a.rating||0)}:{});shelf();}}finally{asking=false;}}
function shelf(){
 if(lib.now&&lib.full){void tellFacts();if(hub.launcher)void freshGames().then(ok=>ok&&shelf());}
 const rows=lib.going().slice(0,8).map(s=>({t:s.row.t,l:s.row.l||'',k:s.row.k,i:s.row.i,acc:s.row.acc,sub:s.ep?`${s.ep.s}×${s.ep.e}`:'',at:s.done?0:s.t,d:s.d,...facts.get(lib.key(s.row))})),x=JSON.stringify({look:app.pref.look==='day'?'light':'night',tone:app.pref.tone,tongue:tongue.now,rows,next:nextOf(null),games:gamesOf(),mind:mind.ready(),live:lib.loved('live').slice(0,14).map(r=>({t:r.t,l:r.l||'',i:String(r.i)}))});if(x!==hung){hung=x;shell.shelf(x);}
}
