/* The subscription as the page sees it. The name and the word of the person stay in the shell: the page has only the number of the subscription. */
import {shell} from './shell.js';
import {answer} from './read.js';
import {facts,guide,parts,seasons} from './catalog.js';
import {reconcile} from './shared/follow.js';
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('infinity.'+k))??d;}catch{return d;}},save=(k,v)=>{try{localStorage.setItem('infinity.'+k,JSON.stringify(v));}catch{}};
let worker=null,serial=0;const waits=new Map(),ears=new Set();
const ask=(op,x={})=>{
 if(!worker){worker=new Worker('store.js',{type:'module'});worker.onmessage=({data})=>{if(data.event){for(const e of ears)e(data);return;}const w=waits.get(data.id);waits.delete(data.id);if(w)data.error?w.no(Error(data.error)):w.ok(data.ok);};}
 return new Promise((ok,no)=>{const id=++serial;waits.set(id,{ok,no});worker.postMessage({id,op,...x});});
};
let seen=read('seen',{}),loved=read('loved',[]),follows=read('follows',{});
export const lib={
 accounts:[],now:null,sizes:{movie:0,series:0,live:0},at:0,busy:false,failed:'',
 hear:go=>ears.add(go),
 async start(){this.accounts=await shell.accounts().catch(()=>[]);const id=read('account','');const a=this.accounts.find(x=>x.id===id)||this.accounts[0];if(a)await this.use(a);return !!a;},
 async use(a){this.now=a;save('account',a.id);const r=await ask('open',{account:{id:a.id,kind:a.kind}});this.sizes=r.sizes;this.at=r.at;},
 get full(){return this.sizes.movie+this.sizes.series+this.sizes.live>0;},
 get old(){return Date.now()-this.at>12*3600000;},
 async refresh(){if(!this.now||this.busy===this.now.id)return;const a=this.now;this.busy=a.id;this.failed='';try{const r=await ask('refresh');if(this.now===a){this.sizes=r.sizes;this.at=r.at;}}catch(e){if(this.now!==a)return;this.failed=e.message;throw e;}finally{if(this.busy===a.id)this.busy=false;}},
 async join(x){const a=await shell.join(x);this.accounts=[...this.accounts.filter(o=>o.id!==a.id),a];await this.use(a);return a;},
 async part(id){await shell.part(id);await ask('forget',{account:id}).catch(()=>{});this.accounts=this.accounts.filter(a=>a.id!==id);for(const k of Object.keys(seen))if(k.startsWith(id+':'))delete seen[k];save('seen',seen);loved=loved.filter(r=>r.acc!==id);save('loved',loved);for(const k of Object.keys(follows))if(k.startsWith(id+':'))delete follows[k];keepFollows();if(this.now?.id===id){this.now=null;this.sizes={movie:0,series:0,live:0};if(this.accounts[0])await this.use(this.accounts[0]);}},
 async child(on){const r=await ask('child',{on});this.sizes=r.sizes;},list:(type,q)=>ask('list',{type,ask:q}),cats:type=>ask('cats',{type}),front:()=>ask('front',{day:Math.floor(Date.now()/864e5)}),find:text=>ask('find',{text}),copies:(type,i)=>ask('copies',{type,i}),one:(type,i)=>ask('one',{type,i}),match:works=>ask('match',{works}),tv:x=>ask('tv',x),
 /** What the assistant looks for. The works of a person are asked of the internet first, by each spelling of the name. */
 async seek(x){
  if(!x.people?.length)return ask('seek',x);const {played}=await import('./knowing.js'),late=new Promise(ok=>setTimeout(()=>ok([]),9000));
  const all=(await Promise.all(x.people.slice(0,4).map(n=>Promise.race([played(n).catch(()=>[]),late])))).flat(),seen=new Set(),works=all.filter(w=>{const k=w.type+w.name+w.year;return !seen.has(k)&&seen.add(k);});
  const r=await ask('seek',{...x,works});return r.rows.length||x.type==='all'?r:ask('seek',{...x,type:'all',works});
 },

 /* ---- one title ---- */
 async about(r){
  if(this.now.kind==='m3u')return {...facts({},r.k),seasons:r.k==='series'?parts(await ask('episodes',{i:r.i})):[]};
  const a=await answer(`api/${this.now.id}/${r.k==='movie'?'get_vod_info?vod_id=':'get_series_info?series_id='}${encodeURIComponent(r.i)}`);return {...facts(a,r.k),seasons:r.k==='series'?seasons(a):[]};
 },
 /** What is on a channel now and next. A few at a time, and not twice in five minutes. */
 guide(i){
  if(this.now?.kind!=='xtream')return Promise.resolve([]);const key=this.now.id+':'+i,had=guides.get(key);if(had&&Date.now()-had.at<300000)return had.p;
  const p=slot(()=>answer(`api/${this.now.id}/get_short_epg?stream_id=${encodeURIComponent(i)}&limit=4`)).then(a=>guide(a),()=>[]);if(guides.size>600)guides.clear();guides.set(key,{at:Date.now(),p});return p;
 },

 /* ---- what the person did ---- */
 key(r){return (r.acc||this.now?.id)+':'+r.k+':'+r.i;},
 seen(r){return seen[this.key(r)]||null;},
 /** Remembers the place. An episode is kept under its show, so that the show goes on where it stopped. */
 mark(r,t,d,ep){
  if(!(d>60))return;const k=this.key(r),done=t/d>.94,{t:name,i,l,y,k:type,e,u,ua,rf}=r,eps={...seen[k]?.eps};if(ep)eps[ep.i]=done?1:Math.max(.01,Math.round(t/d*100)/100);
  seen[k]={at:Date.now(),t:Math.round(t),d:Math.round(d),done,row:{t:name,i,l,y,k:type,e,u,ua,rf,acc:this.now.id},...(ep?{ep:{i:ep.i,s:ep.s,e:ep.e},eps}:{})};
  const all=Object.entries(seen);if(all.length>300)seen=Object.fromEntries(all.sort((a,b)=>b[1].at-a[1].at).slice(0,260));save('seen',seen);
 },
 unmark(r){delete seen[this.key(r)];save('seen',seen);},
 going(){return Object.values(seen).filter(s=>s.row.acc===this.now?.id&&(!s.done||s.row.k==='series'&&!s.end)&&s.t>20).sort((a,b)=>b.at-a.at).slice(0,16);},
 close(r){const s=seen[this.key(r)];if(s){s.end=true;save('seen',seen);}},
 loves(r){const k=this.key(r);return loved.some(x=>this.key(x)===k);},
 love(r){const k=this.key(r),had=this.loves(r);if(had)loved=loved.filter(x=>this.key(x)!==k);else loved=[{...r,acc:this.now.id},...loved].slice(0,500);save('loved',loved);return !had;},
 loved(type){return loved.filter(r=>r.acc===this.now?.id&&(!type||r.k===type));},
 /* ---- the shows that are followed ---- */
 follows(r){return !!follows[this.key(r)];},
 /** Starts or ends it. What is there now is known, and only what comes later is new. */
 follow(r,list){const k=this.key(r);if(follows[k])delete follows[k];else{const {t,i,l,y,k:type}=r;follows[k]={row:{t,i,l,y,k:type,acc:this.now.id},at:Date.now(),...reconcile(null,groups(list)).record};}keepFollows();return !!follows[k];},
 followed(){return Object.values(follows).filter(f=>f.row.acc===this.now?.id).map(f=>({...f,news:f.rows.filter(x=>f.fresh.includes(x.key)&&seen[this.key(f.row)]?.eps?.[x.id]!==1)})).sort((a,b)=>b.news.length-a.news.length||b.at-a.at);},
 /** Looks for episodes that were not there before. The episodes that a page has read already may be handed in. */
 async look(r,list){const k=this.key(r),had=follows[k];if(!had)return 0;list??=(await this.about(r)).seasons;if(!list.length||follows[k]!==had)return 0;const d=reconcile(had,groups(list));follows[k]={...d.record,...(d.added.length?{at:Date.now()}:{})};if(d.added.length||d.record.rows.length!==had.rows.length)keepFollows();return d.added.length;},
 async lookAll(){const mine=this.now?.id;let n=0;for(const f of this.followed()){if(this.now?.id!==mine)break;n+=await this.look(f.row).catch(()=>0);}return n;},
 last:v=>v===undefined?read('channel',null):save('channel',v)
};
const groups=list=>Object.fromEntries(list.map(s=>[s.n,s.list.map(x=>({id:x.i,episode_num:x.e,container_extension:x.x}))]));
/** The shell looks for new episodes too, while the app is shut. */
const keepFollows=()=>{save('follows',follows);shell.follow(Object.values(follows).map(f=>({account:f.row.acc,i:f.row.i,name:f.row.t,ids:f.rows.map(x=>x.id)})));};
const guides=new Map(),line=[];let going=0;
const slot=go=>new Promise((ok,no)=>{line.push(()=>go().then(ok,no).finally(()=>{going--;next();}));next();});
function next(){while(going<3&&line.length){going++;line.shift()();}}
/** Pictures come through the shell, which makes them as small as they are shown. */
const dots=w=>{const need=w*Math.max(1,(globalThis.devicePixelRatio||1)/2);return [96,160,240,320,480,640,960,1280].find(s=>s>=need-20)||1600;};
/** `w` is the width that a screen of two dots to a point needs. A sharper screen asks for more. */
export const pic=(address,w=300)=>/^https?:\/\//i.test(address||'')?`pic/${dots(w)}?u=${encodeURIComponent(address)}`:'';
