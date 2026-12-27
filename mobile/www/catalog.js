/* What a subscription holds, whichever company sells it. No page and no phone in here, so that all of it is tested by itself. */
import {normalizeSearchText as plain} from './shared/nova-search.js';
export const TYPES=['movie','series','live'];
const TAG='4k|8k|uhd|fhd|qhd|hd|sd|hq|lq|hdr10?\\+?|dv|hevc|h\\.?26[45]|x26[45]|av1|raw|vip|(?:2160|1440|1080|720|576|480)[pi]?|(?:web|br|hd|dvd|cam)[- ]?(?:dl|rip)?|blu-?ray|multi(?:[- ]?(?:sub|audio|lang))?s?|dual(?: audio)?|sub(?:bed|s)?|dub(?:bed)?|vost(?:fr)?|مترجم[هة]?|مدبلج[هة]?';
const LANG='ar|ara|en|eng|fr|fra|de|ger|es|spa|it|ita|tr|tur|pt|br|nl|pl|ru|in|hi|ir|fa|us|uk|ca|au|gr|ro|al|se|sw|no|dk|fi|kr|jp|cn|asia|eu|lat|ex-?yu|nf|netflix|amz|prime|d\\+|osn|shahid|arabic|english|french|turkish|hindi|عربي|اجنبي|أجنبي|تركي|هندي';
const BOX=new RegExp(`[\\[({|]\\s*(?:(?:${TAG}|${LANG})[\\s,/+&-]*)+\\s*[\\])}|]`,'giu'),HEAD=new RegExp(`^\\s*(?:(?:${TAG}|${LANG})\\s*(?:[-–:|★•»]+|\\s-)\\s*)+`,'iu'),TAIL=new RegExp(`(?:[\\s._|-]+(?:${TAG}))+\\s*$`,'iu');
/** The name of a film without what the seller wrote round it: its language, its picture and its year. */
export function neat(name){
 const raw=String(name??'').replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e]/g,' ').replace(/\s+/g,' ').trim();let s=raw.replace(BOX,' '),year='';
 s=s.replace(/[\[(]\s*((?:19|20)\d{2})\s*[\])]/g,(_,y)=>{year=y;return ' ';}).replace(/\s+/g,' ').trim();
 for(let i=0;i<3;i++){const was=s;s=s.replace(HEAD,'').replace(TAIL,'').replace(/^[\s|•★:–-]+|[\s|•★:–-]+$/g,'').trim();if(s===was)break;}
 const last=/^(.*\S)\s*[-–]\s*((?:19|20)\d{2})$/.exec(s);if(last&&!year){s=last[1];year=last[2];}
 return {title:s||raw||'من غير اسم',year,height:/\b(?:4k|uhd|2160p?)\b/i.test(raw)?2160:/\b(?:fhd|1080[pi]?)\b/i.test(raw)?1080:/\b(?:hd|720p)\b/i.test(raw)?720:/\b(?:sd|480p?)\b/i.test(raw)?480:0,dub:/مدبلج|\bdub/i.test(raw)?'مدبلج':/مترجم|\bsub/i.test(raw)?'مترجم':''};
}
/** Cuts a long answer into its objects while it comes in, so that a library of any size never stands in the memory twice. */
export function cutter(each){
 let left='',depth=0,start=-1,text=false,skip=false;
 return chunk=>{
  const s=left+chunk;let i=left.length;
  for(;i<s.length;i++){
   const c=s.charCodeAt(i);
   if(text){if(skip)skip=false;else if(c===92)skip=true;else if(c===34)text=false;continue;}
   if(c===34)text=true;
   else if(c===123||c===91){if(depth===1&&c===123)start=i;depth++;}
   else if(c===125||c===93){depth--;if(depth===1&&start>=0){let o;try{o=JSON.parse(s.slice(start,i+1));}catch{}start=-1;if(o)each(o);}}
  }
  // Only an object that has begun is kept for the next part.
  if(start>=0){left=s.slice(start);start=0;}else left='';
 };
}
const word=(v,max=400)=>v===null||v===undefined||typeof v==='object'?'':String(v).slice(0,max),num=v=>{const n=Number(String(v??'').replace(',','.'));return Number.isFinite(n)&&n>0?n:0;};
/** One title, short: there may be a hundred thousand of them. */
export function row(o,type){
 const i=word(type==='series'?o.series_id??o.id:o.stream_id??o.id,24);if(!/^\d{1,18}$/.test(i))return null;
 const ids=Array.isArray(o.category_ids)?o.category_ids:[],r=num(o.rating)||num(o.rating_5based)*2,out={i,n:word(o.name||o.title,300)||'من غير اسم',c:word(o.category_id??ids[0],24),l:word(o.stream_icon||o.cover||o.cover_big||o.movie_image,900),r:Math.min(10,Math.round(r*10)/10)};
 if(ids.length>1)out.cs=ids.slice(0,12).map(String);
 const y=/(?:19|20)\d{2}/.exec(word(o.year||o.releaseDate||o.release_date||o.releasedate,40))?.[0];if(y)out.y=y;
 const a=num(type==='series'?o.last_modified||o.added:o.added);if(a)out.a=a>1e11?Math.round(a/1000):Math.round(a);
 if(type==='movie'){const e=word(o.container_extension,5).toLowerCase();out.e=/^[a-z0-9]{2,5}$/.test(e)?e:'mp4';}
 if(type==='live'&&num(o.tv_archive))out.p=num(o.tv_archive_duration)||1;
 if(type==='live'&&/^https?:/i.test(word(o.direct_source)))out.u=word(o.direct_source,2000);
 const g=type!=='live'&&word(o.genre,90);if(g)out.g=g;const w=type!=='live'&&word(o.cast||o.actors||o.director,160);if(w)out.w=w;return out;
}
export const shelves=list=>(Array.isArray(list)?list:Object.values(list||{})).filter(c=>c&&c.category_id!==undefined).map(c=>({id:String(c.category_id),name:word(c.category_name,120)||'من غير اسم'}));
/** A short name for an address, so that the address itself is no key anywhere. */
export function mark(text){let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909);b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909);return String(4294967296*(2097151&b)+(a>>>0));}
/** An M3U list, line by line. Films, shows with their episodes, and channels come out of one file. */
export function playlist(){
 let rest='',about=null,group='',opened=false;const rows={movie:[],series:[],live:[]},shows=new Map(),cats={movie:new Map(),series:new Map(),live:new Map()};
 const cat=(type,name)=>{const m=cats[type];if(!m.has(name))m.set(name,{id:mark(name),name});return m.get(name).id;};
 const line=raw=>{
  const s=raw.trim();if(!s)return;
  if(s.startsWith('#EXTM3U')){opened=true;return;}
  if(s.startsWith('#EXTINF')){const at={};for(const m of s.matchAll(/([\w-]+)="([^"]*)"/g))at[m[1].toLowerCase()]=m[2];const rest=s.replace(/"[^"]*"/g,q=>'_'.repeat(q.length)),k=rest.indexOf(',');about={n:(k<0?'':s.slice(k+1).trim())||at['tvg-name']||'من غير اسم',l:at['tvg-logo']||'',g:at['group-title']||''};return;}
  if(s.startsWith('#EXTGRP:')){group=s.slice(8).trim();return;}
  if(about&&/^#EXTVLCOPT:http-user-agent=/i.test(s)){about.ua=s.slice(s.indexOf('=')+1,s.indexOf('=')+301).trim();return;}
  if(about&&/^#EXTVLCOPT:http-referr?er=/i.test(s)){about.rf=s.slice(s.indexOf('=')+1,s.indexOf('=')+501).trim();return;}
  if(s[0]==='#'||!about)return;
  const one=about,g=(one.g.split(';')[0]||group||'عام').slice(0,120);about=null;group='';
  const [address,extra='']=s.split('|');if(!/^https?:\/\//i.test(address)||address.length>2000)return;const more=new URLSearchParams(extra);one.ua||=more.get('User-Agent')||more.get('user-agent')||'';one.rf||=more.get('Referer')||more.get('referer')||'';
  const ep=/^(.*?)[\s._|-]*\bS(\d{1,2})[\s._-]*E(\d{1,4})\b[\s._|-]*(.*)$/iu.exec(one.n)||/^(.*?)[\s._|-]*\b(\d{1,2})x(\d{1,3})\b[\s._|-]*(.*)$/u.exec(one.n)||/^(.*?)[\s._|-]*الموسم\s*(\d+).*?الحلقة\s*(\d+)[\s._|-]*(.*)$/u.exec(one.n);
  const path=address.split(/[?#]/)[0],type=ep&&ep[1]||/\/series\//i.test(path)?'series':/\/(?:movie|vod)\//i.test(path)||/\.(?:mp4|mkv|avi|mov|m4v|webm)$/i.test(path)?'movie':'live';
  const base={i:mark(address),n:one.n.slice(0,300),c:cat(type,g),l:one.l.slice(0,900),r:0,u:address};if(one.ua)base.ua=one.ua;if(one.rf)base.rf=one.rf;
  if(type!=='series'){rows[type].push(base);return;}
  const name=(ep?.[1]||one.n).trim(),key=plain(neat(name).title)+'|'+g;let show=shows.get(key);if(!show){show={i:mark(key),n:name.slice(0,300),c:base.c,l:base.l,r:0,eps:[]};shows.set(key,show);rows.series.push(show);}
  show.eps.push({i:base.i,s:Number(ep?.[2]||1),e:Number(ep?.[3]||show.eps.length+1),n:(ep?.[4]||'').slice(0,200),l:base.l,u:address,...(one.ua?{ua:one.ua}:{}),...(one.rf?{rf:one.rf}:{})});
 };
 return {add(chunk){const all=(rest+chunk).split(/\r\n|\n|\r/);rest=all.pop();if(rest.length>200000)rest='';all.forEach(line);},end(){line(rest);rest='';return {opened:opened||rows.movie.length+rows.series.length+rows.live.length>0,rows,cats:Object.fromEntries(TYPES.map(t=>[t,[...cats[t].values()]]))};}};
}

/** The words of a name as the ear has them: without the article, and with letters that people mix up written alike. */
const ear=w=>w.replace(/^(?:وال|بال|لل|ال)(?=.{3})/,'').replace(/ء/g,'').replace(/ظ/g,'ض').replace(/ذ/g,'ز').replace(/ث/g,'س').replace(/(.)\1+/g,'$1');
const slip=(a,b)=>{if(Math.min(a.length,b.length)<4||Math.abs(a.length-b.length)>1)return false;if(a.length>b.length)return slip(b,a);let i=0;while(i<a.length&&a[i]===b[i])i++;return i===a.length||(a.length===b.length?a.slice(i+1)===b.slice(i+1)||a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2):a.slice(i)===b.slice(i+1));};
/** How near a name is to the words that were asked for, from 0 to 1. */
export function nearness(asked,name){
 let sum=0;for(const w of asked){let best=0;for(const n of name){const v=n===w?1:w.length>2&&n.startsWith(w)?.85:n.length>2&&w.length>4&&w.startsWith(n)&&w.length-n.length<3?.7:slip(w,n)?.75:0;if(v>best)best=v;if(best===1)break;}sum+=best;}
 return sum/asked.length*(.8+.2*Math.min(1,asked.length/Math.max(1,name.length)));
}
export const heardWords=text=>plain(text).split(' ').map(ear).filter(w=>w&&!/^(?:19|20)\d\d$/.test(w));

const BONES={ب:'b',پ:'b',ت:'t',ط:'t',ث:'s',س:'s',ص:'s',ج:'g',غ:'g',چ:'g',خ:'k',ك:'k',ق:'k',د:'d',ض:'d',ذ:'z',ز:'z',ظ:'z',ر:'r',ش:'x',ف:'f',ڤ:'f',ل:'l',م:'m',ن:'n'};
/** The sounds that stay when a name is written in other letters: انسبشن and Inception, صايع باهر and صايع بحر. */
export function bones(text){
 // Digits inside a word are the Arabic letters of a phone's keyboard: 7arb, sa3a.
 const s=plain(text).replace(/[a-z0-9]+/g,w=>/[a-z]/.test(w)&&/[2-9]/.test(w)&&!/^\d+(?:st|nd|rd|th|d|k)$/.test(w)?w.replace(/[23]/g,'').replace(/5/g,'k').replace(/8/g,'g').replace(/7/g,'').replace(/4/g,'x').replace(/6/g,'t').replace(/9/g,'s'):w).replace(/(?:^| )el(?: |-)/g,' ').replace(/\b(?:the|a|an)\b/g,' ').replace(/(?:^| )ال/g,' ').replace(/[ts]ion|cion/g,'xn').replace(/sh|ch/g,'x').replace(/ph/g,'f').replace(/kn/g,'n').replace(/gh/g,'').replace(/c(?=[eiy])/g,'s').replace(/[cq]/g,'k').replace(/p/g,'b').replace(/v/g,'f').replace(/j/g,'g').replace(/[aeiouyhw]/g,'');
 return [...s].map(c=>BONES[c]||(/[a-z0-9]/.test(c)?c:'')).join('').replace(/(.)\1+/g,'$1');
}

/** One part of the library with its search. Copies of one film stand behind the first of them. */
export function shelf(type,rows,cats){
 const names=new Array(rows.length),keys=new Array(rows.length),kept=new Map(),byId=new Map();let ready=0,titles=null,heard=null,bare=null;
 const learn=k=>{const r=rows[k],m=neat(r.n),y=r.y||m.year;names[k]=plain(r.n);keys[k]=type!=='live'&&y?plain(m.title)+'|'+y:'';byId.set(r.i,k);};
 const all=()=>{for(;ready<rows.length;ready++)learn(ready);};
 const show=k=>{const r=rows[k],m=neat(r.n),{eps,cs,w,...o}=r;return {...o,k:type,t:type==='live'?r.n.replace(/\s+/g,' ').trim():m.title,y:r.y||m.year||'',h:m.height};};
 function order({cat='',sort='',text=''}={}){
  const q=plain(text),id=[cat,sort,q].join('\n');if(kept.has(id))return kept.get(id);all();
  const words=q.split(' ').filter(Boolean),seen=new Set(),out=[];
  for(let k=0;k<rows.length;k++){const r=rows[k];if(cat&&r.c!==cat&&!r.cs?.includes(cat))continue;if(words.length&&!words.every(w=>names[k].includes(w)))continue;const key=keys[k];if(key){if(seen.has(key))continue;seen.add(key);}out.push(k);}
  const by={new:(a,b)=>(rows[b].a||0)-(rows[a].a||0)||a-b,best:(a,b)=>(rows[b].r||0)-(rows[a].r||0)||a-b,name:(a,b)=>names[a]<names[b]?-1:names[a]>names[b]?1:0}[sort];
  if(by)out.sort(by);
  if(words.length){const near=k=>{const n=' '+names[k]+' ';return n.includes(' '+q+' ')?n.startsWith(' '+q)?0:1:n.includes(' '+q)?2:3;},w=new Map(out.map(k=>[k,near(k)]));out.sort((a,b)=>w.get(a)-w.get(b)||(rows[b].a||0)-(rows[a].a||0)||a-b);}
  if(kept.size>24)kept.delete(kept.keys().next().value);kept.set(id,out);return out;
 }
 return {
  type,rows,cats,size:rows.length,ready:all,
  list(ask={}){const o=order(ask),from=ask.from||0;return {total:o.length,rows:o.slice(from,from+(ask.n||60)).map(show)};},
  /** Every copy of the same film: another picture, another language. */
  copies(i){all();const k=byId.get(i);if(k===undefined)return [];const key=keys[k];return (key?[...rows.keys()].filter(x=>keys[x]===key):[k]).map(x=>({...show(x),raw:rows[x].n.trim(),dub:neat(rows[x].n).dub}));},
  episodes(i){all();return rows[byId.get(i)]?.eps||null;},
  /** The rows of these works, each known by one of its names and its year. */
  match(list){all();if(!titles){titles=new Map();for(let k=0;k<rows.length;k++){const m=neat(rows[k].n),own=plain(m.title),last=/^(.+) ((?:19|20)\d\d)$/.exec(own),x=[k,Number(rows[k].y||m.year||last?.[2])||0],put=t=>{if(titles.has(t))titles.get(t).push(x);else titles.set(t,[x]);};put(own);if(last)put(last[1]);
    // Many sellers write a name twice, in Arabic and in Latin letters.
    const two=m.title.split(/\s*[-–|:/]\s*/).filter(p=>p.length>1);if(two.length===2&&/[\u0621-\u064a]/.test(two[0])!==/[\u0621-\u064a]/.test(two[1]))two.map(plain).forEach(put);}}
   const out=[],seen=new Set();for(const w of list)for(const n of [w.name,...w.aliases||[]]){const hit=(titles.get(plain(n||''))||[]).find(([k,y])=>!w.year||!y||Math.abs(y-w.year)<=1);if(!hit)continue;if(!seen.has(hit[0])){seen.add(hit[0]);out.push(show(hit[0]));}break;}return out;},
  /** The names that come nearest to what was heard or typed, when none is just so. */
  guess(text,n=6){all();const asked=heardWords(text);if(!asked.length)return [];heard||=names.map(x=>heardWords(x));const hits=[],seen=new Set();
   for(let k=0;k<rows.length;k++){const v=nearness(asked,heard[k]);if(v>=(asked.length>2?.62:.74))hits.push([v,k]);}
   if(!hits.length){const b=bones(text);if(b.length>2){bare||=rows.map(r=>bones(neat(r.n).title));for(let k=0;k<rows.length;k++)if(bare[k]===b||b.length>4&&bare[k].includes(b))hits.push([bare[k]===b?1:.5,k]);}}
   return hits.sort((a,b)=>b[0]-a[0]||(rows[b[1]].a||0)-(rows[a[1]].a||0)).filter(([,k])=>{const key=keys[k]||names[k];return !seen.has(key)&&seen.add(key);}).slice(0,n).map(([,k])=>show(k));},
  /** Those that pass, each film once, in the order that was asked for. */
  some(test,{sort='',n=40}={}){const out=[];let total=0;for(const k of order({sort}))if(test(rows[k],names[k])){total++;if(out.length<n)out.push(show(k));}return {total,rows:out};},
  one(i){all();const k=byId.get(i);return k===undefined?null:show(k);},
  counts(){const m=new Map();for(const r of rows)for(const c of r.cs||[r.c])m.set(c,(m.get(c)||0)+1);return cats.filter(c=>m.get(c.id)).map(c=>({...c,n:m.get(c.id)}));}
 };
}
const ADULT=/(?:^|[^a-z0-9])(?:xxx+|adults?|porn\w*|18\s*\+|\+\s*18)(?![a-z0-9])|للكبار|إباح|اباح/i;
/** A library without what its seller marked for adults. */
export function decent(rows,cats){const bad=new Set(cats.filter(c=>ADULT.test(c.name)).map(c=>c.id));return {cats:cats.filter(c=>!bad.has(c.id)),rows:rows.filter(r=>!bad.has(r.c)&&!r.cs?.some(c=>bad.has(c))&&!ADULT.test(r.n))};}
/** The first page: what is new, what is loved, and the first shelves of the seller. `day` keeps the picture of the evening the same for a whole day. */
export function front(parts,day=0){
 const out=[],add=(id,name,type,ask)=>{const l=parts[type]?.list({n:18,...ask}).rows.filter(r=>r.l)||[];if(l.length>2)out.push({id,name,type,ask,rows:l});return l;};
 const film=add('new-movie','أفلام وصلت جديد','movie',{sort:'new'}),show=add('new-series','مسلسلات اتحدثت','series',{sort:'new'});
 const loved=(parts.movie?.list({sort:'best',n:60}).rows||[]).filter(r=>r.l&&r.r<10&&r.r>=6.5);if(loved.length>4)out.push({id:'best',name:'أعلى تقييم',type:'movie',ask:{sort:'best'},rows:loved.slice(0,18)});
 for(const type of ['movie','series'])for(const c of (parts[type]?.counts()||[]).filter(c=>c.n>5).slice(0,4))add(type+c.id,c.name,type,{cat:c.id,sort:'new'});
 const pool=[...(parts.movie?.list({sort:'new',n:120}).rows||[]),...(parts.series?.list({sort:'new',n:60}).rows||[])].filter(r=>r.l&&r.r>=6&&r.r<10).sort((a,b)=>b.r-a.r).slice(0,24),lead=[];
 for(let k=0;pool.length&&lead.length<6;k++)lead.push(...pool.splice((day*7+k*5)%pool.length,1));
 return {lead:lead.length?lead:[...film,...show].slice(0,6),shelves:out};
}

/** Reads what the person pasted or typed: a whole address with the name and the word in it, or a list. */
export function address(text){
 const raw=String(text||'').trim().match(/https?:\/\/[^\s"'<>]+/i)?.[0];if(!raw)return null;let u;try{u=new URL(raw);}catch{return null;}
 const user=u.searchParams.get('username'),pass=u.searchParams.get('password');
 if(user&&pass)return {kind:'xtream',url:u.origin+u.pathname.replace(/\/[\w-]+\.php\/?$/i,'').replace(/\/+$/,''),user,pass};
 // Some sellers hand out the list as /server/name/word/ of a film or channel.
 return {kind:'m3u',url:u.href};
}
export function server(text){let s=String(text||'').trim();if(!s)return '';if(!/^https?:\/\//i.test(s))s='http://'+s;try{const u=new URL(s);return u.origin+u.pathname.replace(/\/(?:player_api|get|xmltv|panel_api)\.php\/?$/i,'').replace(/\/+$/,'').replace(/\/c$/,'');}catch{return '';}}

/* ---- what one title says of itself ---- */
const b64=s=>{try{return new TextDecoder().decode(Uint8Array.from(atob(String(s||'')),c=>c.charCodeAt(0))).trim();}catch{return String(s||'');}};
const first=(...v)=>{for(const x of v){const s=word(Array.isArray(x)?x.find(y=>typeof y==='string'&&y):x,16000).trim();if(s&&!/^(?:n\/a|null|undefined|-+|0)$/i.test(s))return s;}return '';};
const web=s=>/^https?:\/\//i.test(s)?s:'';
export function facts(answer,type){
 const i=answer?.info&&!Array.isArray(answer.info)?answer.info:{},m=answer?.movie_data||{},secs=num(i.duration_secs)||(()=>{const p=/^(\d+):(\d\d):(\d\d)$/.exec(word(i.duration));return p?p[1]*3600+p[2]*60+ +p[3]:0;})()||num(i.episode_run_time)*60;
 const e=word(m.container_extension,5).toLowerCase();
 return {plot:first(i.plot,i.description,i.overview),cast:first(i.cast,i.actors).split(/\s*[,،|]\s*/).filter(Boolean).slice(0,12),director:first(i.director),genre:first(i.genre).split(/\s*[,،/|&]\s*/).filter(Boolean).slice(0,4),year:/(?:19|20)\d{2}/.exec(first(i.releasedate,i.release_date,i.releaseDate,i.year))?.[0]||'',minutes:Math.round(secs/60)||0,rating:Math.min(10,num(i.rating)),wide:web(first(i.backdrop_path,i.backdrop)),art:web(first(i.cover_big,i.movie_image,i.cover)),...(type==='movie'&&/^[a-z0-9]{2,5}$/.test(e)?{ext:e}:{})};
}
/** The seasons of a show, from any of the shapes that servers send. */
export function seasons(answer){
 const out=new Map(),e=answer?.episodes,lists=Array.isArray(e)?e.some(Array.isArray)?e.map((l,k)=>[k+1,l]):[[0,e]]:Object.entries(e||{});
 for(const [s,list] of lists)for(const x of Array.isArray(list)?list:Object.values(list||{})){
  const i=word(x?.id,24);if(!/^\d+$/.test(i))continue;const n=Number(x.season??s)||Number(s)||1,info=x.info&&!Array.isArray(x.info)?x.info:{},ext=word(x.container_extension,5).toLowerCase();if(!out.has(n))out.set(n,[]);
  out.get(n).push({i,s:n,e:num(x.episode_num)||out.get(n).length+1,n:word(x.title,200),l:web(first(info.movie_image,info.cover_big)),x:/^[a-z0-9]{2,5}$/.test(ext)?ext:'mp4',plot:first(info.plot),m:Math.round(num(info.duration_secs)/60)||0});
 }
 return [...out].sort((a,b)=>a[0]-b[0]).map(([n,list])=>({n,list:list.sort((a,b)=>a.e-b.e)}));
}
export function parts(eps){const m=new Map();for(const x of eps||[]){if(!m.has(x.s))m.set(x.s,[]);m.get(x.s).push(x);}return [...m].sort((a,b)=>a[0]-b[0]).map(([n,list])=>({n,list:list.sort((a,b)=>a.e-b.e)}));}
/** "Show - S01E02 - Name" says only "Name", and nothing when it has none. */
export function episodeName(x,show=''){let s=neat(x.n).title;s=s.replace(/^.*?\bS\d{1,2}[\s._-]*E\d{1,4}\b[\s._:|-]*/i,'').trim();return !s||s==='من غير اسم'||plain(s)===plain(neat(show).title)||/^(?:episode|ep|الحلقة|حلقة)?\s*\d+$/i.test(s)?'':s;}
export function guide(answer,now=Date.now()/1000){return (Array.isArray(answer?.epg_listings)?answer.epg_listings:[]).map(p=>({t:b64(p.title),d:b64(p.description).slice(0,600),a:num(p.start_timestamp),b:num(p.stop_timestamp||p.end_timestamp)})).filter(p=>p.t&&p.b>now&&p.a).sort((a,b)=>a.a-b.a).slice(0,4);}
