import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {TONES,MODES,toned,settle} from '../mobile/www/tones.js';
/** A module of the page, with the parts that stand beside it in the app. */
const page=name=>import('data:text/javascript,'+encodeURIComponent(fs.readFileSync(new URL('../mobile/www/'+name,import.meta.url),'utf8').replace(/(['"])\.\/(desktop|shared)\/([a-z-]+\.m?js)\1/g,(_,q,d,n)=>JSON.stringify(new URL(`../${d==='shared'?'public/':''}${d}/${n}`,import.meta.url).href))));
const {TONES:MIND}=await page('manners.js'),{orders}=await page('orders.js');
const css=fs.readFileSync(new URL('../mobile/www/tones.css',import.meta.url),'utf8'),light=h=>{const v=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(c=>c<=.03928?c/12.92:((c+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2];},ratio=(a,b)=>{const [x,y]=[light(a),light(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05);};
test('every colour has a night and a day that are easy to read',()=>{
 assert.equal(TONES.length,8);assert.deepEqual(TONES.map(t=>t[0]),MIND);
 for(const look of ['gold','day'])for(const [tone] of TONES){const m=new RegExp(`\\[data-look=${look}\\]\\[data-tone=${tone}\\]\\{([^}]*)\\}`).exec(css);assert.ok(m,look+' '+tone);const v=Object.fromEntries([...m[1].matchAll(/--([a-z]+):\s*(#[0-9a-f]{6})/gi)].map(x=>[x[1],x[2]]));
  for(const [a,b,n] of [['text','night',7],['text','field',7],['soft','night',4.5],['soft','lift',4.5],['accent','night',4.5],['on','fill',4.5]])assert.ok(ratio(v[a],v[b])>=n,`${look} ${tone} ${a} on ${b}: ${ratio(v[a],v[b]).toFixed(2)}`);}
});
test('an old choice stays, and automatic follows the phone',()=>{
 assert.deepEqual(settle({look:'day'},true),{look:'day',tone:'gold',mode:'day'});assert.equal(settle({look:'cinema'},true).look,'cinema');
 assert.equal(settle({look:'day',mode:'auto',tone:'mint'},true).look,'gold');assert.equal(settle({look:'gold',mode:'auto',tone:'mint'},false).look,'day');assert.equal(settle({look:'gold',tone:'x'},false).tone,'gold');
 assert.deepEqual(MODES.map(m=>m[0]),['day','night','auto']);assert.ok(toned('gold')&&toned('day')&&!toned('stark'));
});
test('a colour is changed by a word',()=>{for(const [t,w] of Object.entries({'غير لون التطبيق للنعناعي':'mint','خلي الثيم بنفسجي':'violet','الثيم الذهبي':'gold','make the theme coral':'coral','خلي التطبيق سماوي':'sky'})){const o=[orders(t)].flat(2).find(x=>x?.tool==='theme');assert.equal(o?.tone,w,t);}});
test('the dot goes into the side only when it is pushed there',async()=>{
 const src=fs.readFileSync(new URL('../mobile/www/dot.js',import.meta.url),'utf8'),within=(v,a,b)=>Math.max(a,Math.min(b,v)),body=/export function letGo\(([^)]*)\)\{(.*?)\}\r?\n/s.exec(src),letGo=new Function('within','return function('+body[1]+'){'+body[2]+'}')(within);
 assert.equal(letGo(-30,0,300),'l');assert.equal(letGo(330,0,300),'r');assert.equal(letGo(2,0,300),'');assert.equal(letGo(150,1,300),'');assert.equal(letGo(10,-2,300),'l');assert.equal(letGo(295,2,300),'r');
});
