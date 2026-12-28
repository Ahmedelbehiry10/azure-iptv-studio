/* What a television shows is made of the views of Android (Stage.java). This page stays behind them: it says what is on a page, and hears what was chosen.
 * All places are in a frame of 1920 by 1080, and `x` is counted from the side where the words begin. */
import {shell} from './shell.js';
import {icon} from './ui.js';
import {tongue,say} from './tongue.js';
export const L=184,E=96,W=1920-L-E;
const send=x=>shell.stage({text:JSON.stringify(x)});
let big=1,base=null,over=null,cover=null,under=null,chrome=[],sent={},lit=null,pen=null,other=()=>{},moved=()=>{},look='',faces=null;
export const rtl=()=>document.documentElement.dir!=='ltr';
/** Larger words for who asked for them. Titles are large already. */
export const larger=on=>{big=on?1.13:1;};
/** How tall a line of words is, for who asked for larger ones too. */
export const tall=(s,lh)=>S(s)*lh;
/** The eight sizes of all words on a television: a mark, a detail, plain words, a name, the head of a part, a number, the title of a page, the title of a film. Whatever is asked for becomes the nearest of them. The letter in a round stays in measure with its round. */
export const SIZES=[20,23,26,30,34,40,48,64];
export const step=s=>s<18||s>80?s:SIZES.reduce((a,b)=>Math.abs(b-s)<Math.abs(a-s)?b:a);
const S=s=>{const n=step(s);return Math.round(n*(n<48?big:1)*10)/10;};

/* ---- the letters ---- */
const pencil=globalThis.document?.createElement('canvas').getContext('2d'),widths=new Map();
export const ready=()=>faces||=Promise.all([['alexandria-ar','U+0600-06FF,U+0750-077F,U+200C-200E'],['alexandria','U+0000-024F,U+2000-206F,U+20AC,U+2605']].map(([f,unicodeRange])=>{const x=new FontFace('Stage',`url(party/${f}.woff2)`,{weight:'100 900',unicodeRange});document.fonts.add(x);return x.load().catch(()=>{});})).then(()=>widths.clear());
export function wide(v,s,b=500){const k=b+' '+S(s)+' '+v;let w=widths.get(k);if(w===undefined){pencil.font=`${b} ${S(s)}px Stage,Alexandria,sans-serif`;w=pencil.measureText(v).width;if(widths.size>3000)widths.clear();widths.set(k,w);}return w;}
/** How many lines the words take in this width. */
export function lines(v,s,b,w){let n=0;for(const row of String(v).split('\n')){let x=0;n++;for(const word of row.split(/\s+/)){const is=wide(word+' ',s,b);if(x&&x+is>w){n++;x=0;}x+=is;}}return n;}

/* ---- what a thing is drawn of ---- */
/** Words of the app, in the chosen language. */
export const T=(x,y,w,v,s=26,b=500,o)=>({k:'t',x,y,w,v:say(v),s:S(s),b,...o});
/** The name of a title, a person or a channel, as it is written. */
export const N=(x,y,w,v,s=26,b=500,o)=>({k:'t',x,y,w,v:String(v??''),s:S(s),b,...o});
export const B=(x,y,w,h,c,r=0,o)=>({k:'r',x,y,w,h,c,r,...o});
export const I=(x,y,w,v,o)=>({k:'i',x,y,w,v,...o});
export const url=u=>/^(?:https?:|data:image)/i.test(u||'')?u:'';
export const P=(x,y,w,h,u,r=0,o)=>({k:'p',x,y,w,h,u:url(u),r,...o});
/** The picture of a team or a competition, or the first letter of its name. */
export const crest=(x,y,s,t,o)=>[P(x,y,s,s,t?.logo,0,{how:2,...o}),B(x,y,s,s,'card2',s/2,{e:1}),N(x,y,s,Array.from(String(t?.name||'؟').replace(/^ال/,'').trim())[0]||'؟',s*.42,700,{h:s,a:'c',c:'gold',e:1})];
const no=x=>({no:1,...x});
/** Words that only stand there. */
export const words=(x,y,w,h,...p)=>no({x,y,w,h,p});
/** A key: a picture, a word, or both. */
export function key(id,name,v,go,o={}){
 const h=o.h||64,s=o.s||26,i=Math.round(h*.45),pad=Math.round(h*.42),t=v?Math.ceil(wide(say(v),s,800))+4:0,w=o.w||(t?pad*2+t+(name?i+12:0):h),c=o.c||(o.sel?'gold':'ink'),x0=o.w&&t?Math.max(pad,(w-t-(name?i+12:0))/2):pad;
 return {id,w,h,r:h/2,f:o.f||'card2',lit:1,z:1.04,say:say(o.say||v||''),go,...(o.sel?{sel:1}:{}),...(o.off?{off:1}:{}),...(o.hold?{hold:o.hold}:{}),...(o.own?{own:o.own,move:o.move}:{}),p:[...(name?[I(t?x0:(w-i)/2,(h-i)/2,i,name,{c})]:[]),...(t?[T(x0+(name?i+12:0),0,t,v,s,o.sel?800:700,{h,c})]:[])]};
}
export const chip=(id,v,sel,go,o={})=>key(id,o.icon||'',v,go,{h:54,sel,...o});
/** Puts things one after the other in a line. */
export const line=(items,x=0,y=0,gap=13)=>{for(const i of items){i.x=x;i.y=y;x+=i.w+gap;}return items;};
/** A picture of a film with its name where there is none. */
export function poster(r,o={}){
 const w=o.w||163,h=o.h||245;return {id:o.id||r.k+':'+r.i,w,h,r:14,lit:2,z:1.07,say:r.t,row:r,go:o.go,hold:o.hold,at:o.at,p:[P(0,0,w,h,r.l,14),N(12,0,w-24,r.t,22,600,{h,n:5,a:'c',bal:1,e:1,lh:1.35}),...(o.part>0?[{k:'b',x:11,y:h-17,w:w-22,h:6,v:o.part,c:'gold'}]:[]),...(o.news?[B(w-46,10,36,36,'red',18),N(w-46,10,36,o.news,20,700,{h:36,a:'c',c:'white'})]:[])]};
}

/* ---- saying it ---- */
const parts=plan=>plan?plan.parts.flatMap(p=>p.rows?[p,...p.rows]:[p]):[];
const flat=x=>JSON.stringify(x);
const wire=({parts:p,enter,...rest})=>flat(rest);
/** A page. What has not changed since it was last told is not told again. */
function tell(cmd,plan,was,of){
 const now={head:wire(plan),parts:plan.parts.map(flat)};
 if(was&&of&&was.id===plan.id&&of.head===now.head&&of.parts.length===now.parts.length&&plan.parts.every((p,n)=>p.id===was.parts[n].id)){
  let n=0;now.parts.forEach((p,k)=>{if(p!==of.parts[k]){n++;shell.stage({text:`{"cmd":"set","page":${flat(plan.id)},"part":${p}}`});}});return now;
 }
 send({cmd,...plan});return now;
}
/** What stands on a film is always the night look: a dark light would be lost there. */
let day=false,shown='',dyed=()=>({});
/** `of(day)` gives the colours that are worn, for the views of Android. */
export const dye=of=>{dyed=of;};
const wearing=k=>({look:k,skin:dyed(k==='day')});
function tint(plan){const want=day&&plan?.film!=='full'?'day':'night';if(want===shown)return;const back=shown;shown=want;shell.stage({own:wearing(want)});if(back&&chrome.length&&!plan?.bare){sent.rail='';rail(chrome);}}
export function show(plan){if(cover){base=plan;return;}tint(plan);sent.base=tell('show',plan,plan.enter?null:base,sent.base);if(base?.id!==plan.id)lit=null;base=plan;}
/** Something that takes the whole screen for a while. The page under it may go on changing, and stands there again when it goes. */
export function over_(plan){
 if(plan){tint(plan);if(!cover)under=lit;sent.cover=tell('show',plan,cover,sent.cover);if(cover?.id!==plan.id)lit=null;cover=plan;return;}
 if(!cover)return;tint(base);cover=null;sent.cover=null;lit=under;under=null;if(base){sent.base=null;const {enter,focus:f,...p}=base;sent.base=tell('show',{...p,enter:1,focus:lit&&!['rail','top'].includes(lit.part)?lit.part+'/'+lit.item:f},null,null);sent.base.head=wire(base);}
}
export function sheet(plan){if(!plan){if(over)send({cmd:'sheet',off:1});over=null;sent.over=null;lit=null;return;}sent.over=tell('sheet',plan,over,sent.over);if(over?.id!==plan.id)lit=null;over=plan;}
export function rail(all){const x=flat(all);chrome=all;if(sent.rail===x)return;sent.rail=x;send({cmd:'chrome',parts:all});}
/** Changes one part of the page that is open, never of what covers it. */
export function put(part){const plan=over?.parts.some(p=>p.id===part.id)?over:base;if(!plan)return;const was=plan===over?sent.over:cover?null:sent.base,k=plan.parts.findIndex(p=>p.id===part.id),x=flat(part);if(k<0){plan.parts.push(part);was?.parts.push(x);}else{plan.parts[k]=part;if(was?.parts[k]===x)return;if(was)was.parts[k]=x;}if(cover&&plan===base)return;shell.stage({text:`{"cmd":"set","page":${flat(plan.id)},"part":${x}}`});}
/** More of a long row, after what is there. */
export function tail(id,items,total){const p=parts(base).find(p=>p.id===id);if(!p)return;const from=p.items.length;p.items.push(...items);p.total=total;const k=base.parts.indexOf(p);if(k>=0&&sent.base)sent.base.parts[k]='';if(cover)return;send({cmd:'tail',page:base.id,part:id,from,total,cw:p.cw,ch:p.ch,items});}
export const art=(u,how='')=>{if(base)base.art={u:url(u),how};if(cover)return;if(sent.base)sent.base.head=wire(base);send({cmd:'art',u:url(u),how});};
export const focus=(part,item)=>send({cmd:'focus',part,...(item===undefined?{}:{item})});
export const orb=x=>send({cmd:'orb',...x});
export function note(text){if(!text)return;const w=Math.min(1100,wide(say(text),26,600)+76),n=lines(say(text),26,600,w-70),h=32+n*36;send({cmd:'note',item:{w,h,r:28,f:'card2',say:say(text),p:[T(36,0,w-72,text,26,600,{h,n,a:'c',bal:1})]}});}
/** Asks for words with the keyboard of the television. `to` hears each change, and then the end. */
export function write(x,to,done){pen={id:String(Date.now()),to,done};send({cmd:'write',x:L,y:165,w:1000,h:84,s:S(30),r:28,...x,hint:say(x.hint||''),id:pen.id});}
export const unwrite=()=>{if(pen)send({cmd:'write-off'});};
export const writes=()=>!!pen;
/** The look, and the side where the words begin. They are known before the next page is told. */
export function wear(light,page){day=light;const at=cover||base,x={...wearing(day&&at?.film!=='full'?'day':'night'),rtl:rtl()},k=flat(x)+big;if(k!==look){look=k;shown=x.look;shell.stage({own:x});again();}if(page!==undefined)shell.stage({own:{page}});}
/** All of it once more: another look, another size of the screen. */
export function again(){sent={};if(chrome.length)rail(chrome);if(cover){const c=cover;cover=null;show(base);cover=c;sent.cover=tell('show',c,null,null);}else if(base)show(base);if(over)sheet(over);}
export const forget=()=>{base=null;sent.base=null;};
/** A ring that turns while something is awaited. */
let turns=false;export const spin=on=>{if(turns!==on){turns=on;send({cmd:'spin',on:on?1:0});}};
/** Words from the phone, for the line that is being written. */
export const type=(text,done)=>{if(!pen)return false;const p=pen;p.to(text);if(done){p.done?.(text);unwrite();}else send({cmd:'typed',v:text});return true;};
export const press=k=>send({cmd:'key',k});
export const now=()=>({page:base,over,cover,lit,chrome});

/** What stands in one row with the thing that is lit. */
export const beside=l=>{const [,p]=l?find(l.part,l.item):[];return p?.items||[];};

/* ---- hearing ---- */
const find=(part,item)=>{for(const plan of [over,cover||base,{parts:chrome}])for(const p of parts(plan))if(p.id===part){const i=p.items?.find(i=>i.id===item);if(i)return [i,p];}return [];};
function hear(m){
 const e=JSON.parse(m.text);
 if(e.did==='key')return other(e.k);
 if(['typed','wrote','unwrote'].includes(e.did)){if(!pen||e.id!==pen.id)return;const p=pen;if(e.did==='unwrote'){pen=null;return p.gone?.();}if(e.did==='typed')return p.to(e.v);p.to(e.v);return p.done?.(e.v);}
 if(e.did==='size')return again();
 if(e.did==='more')return parts(base).find(p=>p.id===e.part)?.more?.(e.from);
 if(e.did==='leave')return (over||cover||base)?.leave?.(e.way,e.part);
 const [i,p]=find(e.part,e.item);if(!i)return;
 if(e.did==='own')return i.move?.(e.way,e.held);
 lit={...e,i};if(e.did==='at'){p.at?.(i,e.n);i.at?.(i);return moved(i);}
 (e.did==='hold'?i.hold||i.go:i.go)?.(i);
}
/** The buttons of the page as the assistant reads and presses them. */
export function mirror(root){
 root.querySelector(':scope>.mirror')?.remove();const box=document.createElement('div');box.className='mirror';
 for(const p of parts(over||cover||base))for(const i of (p.items||[]).slice(0,60))if(i.go&&!i.no){const b=document.createElement('button');b.type='button';b.textContent=i.say||i.p?.filter(x=>x.k==='t').map(x=>x.v).join(' ')||'';b.onclick=()=>i.go(i);box.append(b);}else if(i.no)for(const t of i.p||[])if(t.k==='t'){const s=document.createElement('p');s.textContent=t.v;box.append(s);}
 root.append(box);return root;
}

/* ---- the pictures of the keys ---- */
const num=v=>Math.round(v*1000)/1000;
/** Android draws paths only, so the circles and boxes of the pictures are written as paths. */
export function drawing(svg){
 let line='',full='';for(const [,tag,at] of svg.matchAll(/<(path|circle|rect)\b([^>]*?)\/?>/g)){
  const a=Object.fromEntries([...at.matchAll(/([\w-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]])),n=k=>+(a[k]||0);let d=a.d||'';
  if(tag==='circle'){const r=n('r');d=`M${num(n('cx')-r)} ${n('cy')}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0z`;}
  if(tag==='rect'){const r=n('rx'),w=n('width'),h=n('height');d=`M${num(n('x')+r)} ${n('y')}h${num(w-2*r)}a${r} ${r} 0 0 1 ${r} ${r}v${num(h-2*r)}a${r} ${r} 0 0 1 ${-r} ${r}h${num(2*r-w)}a${r} ${r} 0 0 1 ${-r} ${-r}v${num(2*r-h)}a${r} ${r} 0 0 1 ${r} ${-r}z`;}
  if(/fill/.test(a.class||''))full+=d;else line+=d;
 }return line?line+full:'*'+full;
}
export function begin({key:k,at}){
 other=k;moved=at;const all={};for(const n of icon.names)all[n]=drawing(icon(n));send({cmd:'icons',all});shell.on('stage',hear);
}
