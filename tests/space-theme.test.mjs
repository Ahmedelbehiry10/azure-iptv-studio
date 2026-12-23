import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {build,recolour,derive} from '../scripts/make-space-theme.mjs';import {normalizeSettings} from '../public/shared/nova-settings.js';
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
