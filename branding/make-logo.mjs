// Draws everything the brand needs from one set of shapes: the lines in public/index.html, the pictures in public/assets
// and branding, and the Windows icon. Run it after a change:  node branding/make-logo.mjs
// lettering.json holds the outlines of the name, so it looks the same on a computer that lacks the font.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),at=p=>path.join(root,p),words=JSON.parse(fs.readFileSync(at('branding/lettering.json'),'utf8'));
const LOOP='M130 256C210 200 238 160 238 116A108 108 0 0 0 22 116C22 160 50 200 130 256C210 312 238 352 238 396A108 108 0 0 1 22 396C22 352 50 312 130 256Z';
const n=v=>+v.toFixed(1),star=(x,y,r,q=.12)=>`M${n(x)} ${n(y-r)}Q${n(x+r*q)} ${n(y-r*q)} ${n(x+r)} ${n(y)}Q${n(x+r*q)} ${n(y+r*q)} ${n(x)} ${n(y+r)}Q${n(x-r*q)} ${n(y+r*q)} ${n(x-r)} ${n(y)}Q${n(x-r*q)} ${n(y-r*q)} ${n(x)} ${n(y-r)}Z`;
const play=k=>`M${n(130-34*k)} ${n(400-50*k)}V${n(400+50*k)}L${n(130+48*k)} 400Z`;
/** The sign: an upright infinity, the spark of the assistant above and the play mark below, pointing to the name. */
export const sign=(line=28,big=1,c={loop:'class="il-gold-line"',mark:'class="il-gold"'})=>({loop:`<path ${c.loop} fill="none" stroke-width="${line}" d="${LOOP}"/>`,star:`<path ${c.mark} d="${star(130,112,60*big)}"/>`,play:`<path ${c.mark} d="${play(big)}"/>`});
const BOX='-4 -14 268 540';
const paint=c=>({loop:`stroke="${c}"`,mark:`fill="${c}"`}),all=s=>s.loop+s.star+s.play;
// The name beside the sign. The sign is 100 high; the name and the line under it stand as tall as the sign.
const NAME=.569,BY=.274,X=71,W=426;
const name=c=>`<g transform="translate(${X} 52.5) scale(${NAME})"><path ${c.ink} d="${words.infinity}"/><path ${c.gold} d="${words.studio}"/></g>`,by=c=>`<g transform="translate(${X+2} 92.5) scale(${BY})"><path ${c.by} d="${words.by}"/></g>`;
const small=s=>`<g transform="translate(.75 2.6) scale(.1852)">${all(s)}</g>`;
const live={ink:'class="il-ink"',gold:'class="il-gold"',by:'class="il-by"'};
const lockup=`<svg class="il" viewBox="0 0 ${W} 100" aria-hidden="true" focusable="false"><g class="il-sign">${small(sign(34,1.04)).replace('<path class="il-gold"','<path class="il-gold il-star"').replace(/<path class="il-gold" (?=d="M9)/,'<path class="il-gold il-play" ')}</g>${name(live)}${by(live)}</svg>`;
const big=sign(26),layer=(cls,body,box=BOX)=>`<svg class="${cls}" viewBox="${box}" aria-hidden="true" focusable="false">${body}</svg>`;
// Each piece of the opening is a layer of its own, so that it moves smoothly while the app is still loading.
const opening=`<div id="infinityIntro" aria-hidden="true"><div class="ii-stage"><div class="ii-sign"><div class="ii-cut"><div>${layer('ii-loop',big.loop)}</div></div>${layer('ii-star',big.star)}${layer('ii-play',big.play)}</div><div class="ii-copy"><div class="ii-cut ii-side"><div>${layer('ii-name',name(live),`${X} 6 ${W-X} 62`)}</div></div>${layer('ii-by',by(live),`${X} 68 ${W-X} 32`)}</div></div></div>`;
const DARK={sign:'#e6bf72',ink:'#fdf7ea',by:'#cdbf9f'},LIGHT={sign:'#8a5f18',ink:'#1c150b',by:'#5c5140'};
const flat=c=>{const f=v=>`fill="${v}"`;return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 100">${small(sign(34,1.04,paint(c.sign)))}${name({ink:f(c.ink),gold:f(c.sign)})}${by({by:f(c.by)})}</svg>`;},mark=c=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BOX}">${all(sign(30,1.02,paint(c)))}</svg>`;
// The icon stands on a dark tile, so that it is as clear on a light taskbar as on a dark one.
const tile=px=>{const k=px<=20?[56,1.3]:px<=32?[48,1.2]:px<=64?[40,1.1]:[31,1.03];return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 512 512"><defs><linearGradient id="t" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#2a2114"/><stop offset="1" stop-color="#0b0a08"/></linearGradient><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe3a4"/><stop offset=".5" stop-color="#e6bf72"/><stop offset="1" stop-color="#cf9f4c"/></linearGradient></defs><rect x="6" y="6" width="500" height="500" rx="112" fill="url(#t)"${px>32?' stroke="#8f713c" stroke-width="7"':''}/><g transform="translate(${px<=32?144:151} ${px<=32?32:46}) scale(${px<=32?.862:.81})"><path fill="none" stroke="#e6bf72" stroke-width="${k[0]}" d="${LOOP}"/><path fill="${px<=32?'#fff0cc':'url(#g)'}" d="${star(130,112,60*k[1],px<=32?.2:.12)}"/><path fill="${px<=32?'#fff0cc':'url(#g)'}" d="${play(k[1])}"/></g></svg>`;};
function picture(svg,file,w,h,color='00000000'){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'logo-')),html=path.join(dir,'a.html');fs.writeFileSync(html,`<!doctype html><meta charset=utf8><style>html,body{margin:0;overflow:hidden}svg{display:block;width:${w}px;height:${h}px}</style>${svg}`);
  // The browser keeps a least width for its window, so the picture is taken in a larger one and cut by its own size.
  execFileSync(process.env.EDGE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--disable-gpu','--hide-scrollbars','--force-device-scale-factor=1','--default-background-color='+color,'--user-data-dir='+path.join(dir,'p'),`--window-size=${w},${h}`,'--screenshot='+file,pathToFileURL(html).href],{stdio:'ignore'});
  const size=fs.readFileSync(file);if(size.readUInt32BE(16)!==w||size.readUInt32BE(20)!==h)throw Error(file+' is '+size.readUInt32BE(16)+'x'+size.readUInt32BE(20));
  try{fs.rmSync(dir,{recursive:true,force:true});}catch{}
}
const write=(p,text)=>fs.writeFileSync(at(p),text+'\n');
write('public/assets/infinity-logo.svg',flat(DARK));write('public/assets/infinity-logo-light.svg',flat(LIGHT));write('public/assets/infinity-mark.svg',mark(DARK.sign));write('public/assets/infinity-mark-light.svg',mark(LIGHT.sign));write('public/assets/infinity-icon.svg',tile(512));
const page=at('public/index.html');let html=fs.readFileSync(page,'utf8');
for(const [key,body] of [['LOGO',lockup],['INTRO',opening]]){const a=`<!--${key}-->`,b=`<!--/${key}-->`,i=html.indexOf(a),j=html.indexOf(b);if(i<0||j<i)throw Error(key+' has no place in index.html');html=html.slice(0,i+a.length)+body+html.slice(j);}
fs.writeFileSync(page,html);
picture(flat(DARK),at('branding/Infinity_Studio_dark.png'),1704,400,'0b0a08ff');picture(flat(LIGHT),at('branding/Infinity_Studio_light.png'),1704,400,'fbf7eeff');
const sizes=[256,128,64,48,40,32,24,20,16],shots=sizes.map(px=>{const f=path.join(os.tmpdir(),`infinity-${process.pid}-${px}.png`);picture(tile(px),f,px,px);const data=fs.readFileSync(f);fs.rmSync(f);return data;});
const head=Buffer.alloc(6+16*sizes.length);head.writeUInt16LE(1,2);head.writeUInt16LE(sizes.length,4);let from=head.length;
sizes.forEach((px,i)=>{const o=6+16*i;head[o]=head[o+1]=px&255;head.writeUInt16LE(1,o+4);head.writeUInt16LE(32,o+6);head.writeUInt32LE(shots[i].length,o+8);head.writeUInt32LE(from,o+12);from+=shots[i].length;});
fs.writeFileSync(at('desktop/assets/infinity.ico'),Buffer.concat([head,...shots]));fs.writeFileSync(at('public/assets/infinity-icon.png'),shots[0]);
console.log('drawn');
