import test from 'node:test';
import assert from 'node:assert/strict';
import {dropRow,isKept} from '../public/shared/playlists-view.js';
import {addProject,replaceRows,renameProject,normalizeProjects} from '../public/shared/playlist-projects.js';
import {addSelection} from '../public/shared/playlist-order.js';
import {step} from '../public/shared/pop-select.js';
const rows=['1','2','3'].reduce((all,id)=>addSelection(all,{profile:'p',type:'movie',id,name:'F'+id}),[]),ids=list=>list.map(r=>r.id).join('');

test('a dragged title lands before or after the one under the pointer',()=>{
  assert.equal(ids(dropRow(rows,rows[0].key,rows[2].key,true)),'231');assert.equal(ids(dropRow(rows,rows[0].key,rows[2].key,false)),'213');
  assert.equal(ids(dropRow(rows,rows[2].key,rows[0].key,false)),'312');assert.equal(dropRow(rows,rows[1].key,rows[1].key,true),rows);assert.equal(dropRow(rows,'none',rows[1].key,true),rows);
});
test('a playlist can start empty, is saved in its place and keeps its name rules',()=>{
  let lists=addProject([],{id:'a',name:' الجمعة '});lists=addProject(lists,{id:'b',name:'ب'});assert.deepEqual(lists.map(p=>p.id),['b','a']);
  lists=replaceRows(lists,'a',rows);assert.deepEqual(lists.map(p=>p.id),['b','a']);assert.equal(lists[1].rows.length,3);assert.equal(normalizeProjects(JSON.parse(JSON.stringify(lists)))[0].rows.length,0);
  assert.equal(renameProject(lists,'a','جديد')[1].name,'جديد');assert.throws(()=>renameProject(lists,'a','  '));assert.throws(()=>addProject([],{id:'c',name:''}));
  assert.throws(()=>addProject(Array.from({length:60},(_,i)=>({id:'n'+i,name:'n',rows:[]})),{id:'x',name:'x'}));
});
test('a list that was never saved under a name stays in sight',()=>{
  assert.equal(isKept([],[]),true);assert.equal(isKept(rows,[]),false);assert.equal(isKept(rows,[{rows}]),true);assert.equal(isKept(rows,[{rows:rows.slice(1)}]),false);
});
test('the drawn list moves with the keyboard and stops at its ends',()=>{
  assert.equal(step('ArrowDown',4,5),4);assert.equal(step('ArrowUp',0,5),0);assert.equal(step('ArrowDown',-1,5),0);assert.equal(step('End',1,5),4);assert.equal(step('x',1,5),-1);
});
