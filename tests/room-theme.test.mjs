import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {normalizeSettings} from '../public/shared/nova-settings.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('the cinema and the gallery are themes beside the older ones',()=>{
  for(const theme of ['midnight','light','space','stark','stargate','cinema','gallery']){assert.equal(normalizeSettings({theme}).theme,theme);assert.ok(read('public/index.html').includes(`data-theme-choice="${theme}"`),theme);}
});
test('the drawing knows every place that the page can name',()=>{
  const page=read('public/azure-room.js'),worker=read('public/azure-room-worker.js'),places=[...page.match(/PLACES=\{(.*?)\};/)[1].matchAll(/:'(\w+)'/g)].map(m=>m[1]).concat('talk','film','library');
  for(const kind of ['NIGHT','DAY']){const known=worker.match(new RegExp(`const ${kind}=\\{(.*?)\\};`))[1];for(const p of places)assert.ok(known.includes(p+':['),kind+' '+p);}
});
test('every picture that the drawing asks for is packed',()=>{
  const worker=read('public/azure-room-worker.js'),two=i=>String(i).padStart(2,'0'),night=['posh.webp','posl.webp','house.avif','led.avif','tint.avif','rest_c00.avif','rest_c31.avif','rest_a00.avif','rest_a31.avif',...Array.from({length:6},(_,i)=>`t${i}.avif`),...Array.from({length:32},(_,i)=>[`c${two(i)}.avif`,`a${two(i)}.avif`]).flat()];
  const day=['posh.webp','posl.webp',...['sky','garden','warm','a0','a1','alb','nor','tree_a','tree_amb','tree_sun','shade'].map(k=>k+'.avif')];
  for(const [kind,list] of [['night',night],['day',day]])for(const f of list)assert.ok(existsSync(new URL(`../public/assets/room/${kind}/${f}`,import.meta.url)),f);
  assert.match(worker,/failed:true/);assert.match(read('server.mjs'),/'\.avif':'image\/avif'/);
});
