import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {build,buildStark,buildGate,sand,steel,recolour,derive} from '../scripts/make-space-theme.mjs';import {normalizeSettings} from '../public/shared/nova-settings.js';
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
test('the workshop theme: its own choice, its sheet up to date, and an instrument for every section',()=>{
  assert.equal(normalizeSettings({theme:'stark'}).theme,'stark');assert.equal(readFileSync(new URL('../public/azure-stark.css',import.meta.url),'utf8').replace(/\r/g,''),buildStark());
  const page=readFileSync(new URL('../public/azure-stark.js',import.meta.url),'utf8'),scene=readFileSync(new URL('../public/azure-stark-worker.js',import.meta.url),'utf8');
  for(const name of [...page.match(/THINGS=\{(.*?)\};/)[1].matchAll(/\['(\w+)'/g)].map(m=>m[1]).concat('reactor','base','beam','cells'))assert.ok(scene.includes("grp('"+name+"'"),name);
});
test('in the workshop browns turn to steel and gold to amber',()=>{
  const [x,,z]=steel(220,180,107);assert.ok(x>220&&z<90);const [r,,b]=steel(42,35,24);assert.ok(b>r);assert.match(derive('html[data-theme] .b{color:#dcb46b}'),/^html\[data-world=grid\]/);
});
test('the temple theme: its own choice, its sheet up to date, and a drawn place for every section',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  assert.equal(normalizeSettings({theme:'stargate'}).theme,'stargate');assert.equal(read('public/azure-gate.css').replace(/\r/g,''),buildGate());
  const page=read('public/azure-gate.js'),places=new Set([...page.match(/PLACES=\{(.*?)\};/)[1].matchAll(/:'(\w+)'/g)].map(m=>m[1]).concat('film','hall'));
  for(const name of places){const info=JSON.parse(read('public/assets/gate/'+name+'/info.json'));assert.equal(info.cam.length,16,name);assert.equal(info.fires.length,2);for(const k of ['ring','water','gems'])assert.equal(info[k].length,9);for(const k of ['day','fire','gate','gems','rday','rfire','rgate','rmarks'])assert.ok(info.scale[k]>0,name+' '+k);}
  for(const name of ['home','hall']){const info=JSON.parse(read('public/assets/gate/'+name+'/info.json'));assert.ok(info.burst>=20&&info.scale.shut>0,name);}
});
test('in the temple gold turns to sand, and other colours stay',()=>{const [r,,b]=sand(220,180,107);assert.ok(r>b&&r-b<90);assert.equal(sand(40,90,200),null);});
