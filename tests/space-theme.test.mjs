import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {build,buildStark,buildGate,sand,steel,recolour,derive} from '../scripts/make-space-theme.mjs';import {normalizeSettings} from '../public/shared/nova-settings.js';import {seat,stand,onScreen} from '../public/shared/jarvis-seats.js';
test('the space theme is a choice of its own and a wrong one falls back to the night',()=>{assert.equal(normalizeSettings({theme:'space'}).theme,'space');assert.equal(normalizeSettings({theme:'x'}).theme,'midnight');});
test('the sheet of the space theme is up to date with the gold one',()=>assert.equal(readFileSync(new URL('../public/azure-space.css',import.meta.url),'utf8').replace(/\r/g,''),build()));
test('gold turns to ice blue; greys, reds and greens stay',()=>{
  const [r,g,b]=recolour('#dcb46b').match(/[0-9a-f]{2}/g).map(x=>parseInt(x,16));assert.ok(b>r&&g>r);
  for(const same of ['#fff','#000','#1c6b41','#a5281b','rgba(0,0,0,.6)'])assert.equal(recolour(same),same);
});
test('only the space theme is touched, and nothing of the day theme comes along',()=>{
  const css=derive('html[data-theme="light"] .a{color:#dcb46b}html[data-theme] .b{color:#dcb46b;border-radius:14px}.c{border-radius:50%}');
  assert.ok(!css.includes('.a')&&!css.includes('.c'));assert.match(css,/^html\[data-world=grid\] \.b\{color:#[0-9a-f]{6};border-radius:3px\}/);
});
test('the Iron Man theme: its own choice, its sheet up to date, and a place for JARVIS in every section',()=>{
  assert.equal(normalizeSettings({theme:'stark'}).theme,'stark');assert.equal(readFileSync(new URL('../public/azure-stark.css',import.meta.url),'utf8').replace(/\r/g,''),buildStark());
  const page=readFileSync(new URL('../public/azure-stark.js',import.meta.url),'utf8');
  for(const place of new Set([...page.match(/PLACES=\{(.*?)\};/)[1].matchAll(/:'(\w+)'/g)].map(m=>m[1]).concat('film','hall')))for(const flip of [1,-1])for(const shape of [950/640,16/10,16/9,21/9]){
    const s=stand({place,shape,flip}),p=onScreen({...s,h:s.r*2},1,shape,1);assert.ok(p.x>0&&p.x<shape&&p.y>0&&p.y<1,place);
  }
});
test('JARVIS holds the films apart from each other and from himself, and none off the screen',()=>{
  const apart=(a,b,why)=>{const x=(a.w+b.w)/2-Math.abs(a.x-b.x),y=(a.h+b.h)/2-Math.abs(a.y-b.y);assert.ok(x<a.w*.06||y<a.h*.06,why);};
  for(const [w,h] of [[1000,700],[1536,912],[1920,1080],[3840,2160]])for(const flip of [1,-1])for(const n of [1,2,3,5,6,8,10,12])for(const focus of [-1,0,n-1]){
    const shape=w/h,all=Array.from({length:n},(_,i)=>onScreen(seat({place:'hall',n,i,focus,shape,flip}),.667,w,h)),why=[w,h,flip,n,focus].join(' ');
    all.forEach((a,i)=>{assert.ok(a.x-a.w/2>=0&&a.x+a.w/2<=w&&a.y-a.h/2>=0&&a.y+a.h/2<=h,'off the screen: '+why);all.slice(i+1).forEach(b=>apart(a,b,'over each other: '+why));});
  }
});
test('in the workshop browns turn to steel and gold to amber',()=>{
  const [x,,z]=steel(220,180,107);assert.ok(x>220&&z<90);const [r,,b]=steel(42,35,24);assert.ok(b>r);assert.match(derive('html[data-theme] .b{color:#dcb46b}'),/^html\[data-world=grid\]/);
});
test('the temple theme: its own choice, its sheet up to date, and a drawn place for every section',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  assert.equal(normalizeSettings({theme:'stargate'}).theme,'stargate');assert.equal(read('public/azure-gate.css').replace(/\r/g,''),buildGate());
  const page=read('public/azure-gate.js'),places=new Set([...page.match(/PLACES=\{(.*?)\};/)[1].matchAll(/:'(\w+)'/g)].map(m=>m[1]).concat('film','hall'));
  const known=new Set([...read('public/azure-gate-worker.js').match(/const PLACES=\{([\s\S]*?)\n\};/)[1].matchAll(/(\w+):\{x:/g)].map(m=>m[1]));for(const name of places)assert.ok(known.has(name),name);
  for(const name of read('public/azure-gate-worker.js').match(/Promise\.all\(\[('.*?')\]\.map\(picture\)/)[1].split(',').map(n=>n.slice(1,-1)))assert.ok(read('public/assets/gate/'+name).length>500,name);
});
test('in the temple gold turns to sand, and other colours stay',()=>{const [r,,b]=sand(220,180,107);assert.ok(r>b&&r-b<90);assert.equal(sand(40,90,200),null);});
