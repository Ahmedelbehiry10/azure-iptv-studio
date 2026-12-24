import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {navLayout,moveKey} from '../public/azure-nav.js';
const all=['home','live','movie','settings'];
test('a saved order keeps known sections, adds new ones and never hides settings',()=>{
  assert.deepEqual(navLayout(null,all),{order:all,hidden:[]});
  assert.deepEqual(navLayout({order:['movie','gone','movie','home'],hidden:['live','settings','gone']},all),{order:['movie','home','live','settings'],hidden:['live']});
  assert.deepEqual(navLayout({order:'x',hidden:5},all),{order:all,hidden:[]});
});
test('moving a section stays inside the list',()=>{
  assert.deepEqual(moveKey(all,'live',0),['live','home','movie','settings']);
  assert.deepEqual(moveKey(all,'live',99),['home','movie','settings','live']);
  assert.deepEqual(moveKey(all,'home',-1),all);
});
test('every section is a direct button of the bar',()=>{
  const nav=readFileSync(new URL('../public/index.html',import.meta.url),'utf8').match(/<nav class="nav"[\s\S]*?<\/nav>/)[0];
  assert.deepEqual([...nav.matchAll(/data-view="(\w+)"/g)].map(m=>m[1]),['home','live','sports','movie','series','unified','favorites','downloads','playlist','party','settings']);
  assert.match(nav,/id="manageBtn"/);assert.doesNotMatch(nav,/popover/);
});
