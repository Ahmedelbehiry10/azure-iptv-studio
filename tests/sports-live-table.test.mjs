import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {liveGroups,liveRounds,rowOf} from '../desktop/sports-live-table.mjs';import {sportsTables} from '../desktop/sports-tables.mjs';
const HOUR=36e5,now=Date.UTC(2026,11,26,18),start=now-HOUR,row=(place,name,points,goals=10,more={})=>({id:'',name,en:'',place,played:10,won:3,drawn:1,lost:6,goals,against:10,points,...more}),groups=()=>[{name:'',rows:[row(1,'بيراميدز',30,20,{note:'CL',tone:'up'}),row(2,'الأهلي',28),row(3,'الزمالك',28,12),row(4,'المصري',20)]}],match=(home,away,score,state='live',more={})=>({id:'fg1',state,start,home:{name:home},away:{name:away},score,minute:60,said:'',...more});
test('a goal moves the table at once, and the notes stay with the places',()=>{
  const marks={},[g]=liveGroups({groups:groups(),matches:[match('الأهلي','المصري',[1,0])],marks,at:now-6e4,now});
  assert.deepEqual(g.rows.map(r=>[r.name,r.place,r.was,r.played,r.points]),[['الأهلي',1,2,11,31],['بيراميدز',2,1,10,30],['الزمالك',3,undefined,10,28],['المصري',4,undefined,11,20]]);
  assert.equal(g.rows[0].note,'CL');assert.equal(g.rows[1].note,undefined);assert.deepEqual(g.rows[0].live.score,[1,0]);assert.deepEqual(g.rows[3].live.score,[0,1]);assert.deepEqual(marks.fg1.played,[10,10]);
});
test('a match is never counted twice',()=>{
  const m=match('الأهلي','المصري',[1,0],'over'),counted=groups();Object.assign(counted[0].rows[1],{played:11,points:31});Object.assign(counted[0].rows[3],{played:11});
  const read=(g,marks,at)=>liveGroups({groups:g,matches:[m],marks,at,now:start+3*HOUR})[0].rows.find(r=>r.name==='الأهلي').points,marks={fg1:{at:start,played:[10,10]}};
  assert.equal(read(groups(),marks,now),31);assert.equal(read(counted,marks,now),31);assert.equal(read(counted,{},start+2.9*HOUR),31);assert.equal(read(groups(),{},start-HOUR),31);
  // The source has counted one of the two teams and not yet the other.
  const half=groups();Object.assign(half[0].rows[1],{played:11,points:31});const [g]=liveGroups({groups:half,matches:[m],marks,at:now,now:start+3*HOUR});assert.deepEqual(g.rows.filter(r=>r.played===11).map(r=>r.points),[31,20]);
});
test('teams that are level and not playing stay as the source put them',()=>{
  const [g]=liveGroups({groups:groups(),matches:[match('بيراميدز','المصري',[0,0])],marks:{},at:now,now});assert.deepEqual(g.rows.map(r=>r.name),['بيراميدز','الأهلي','الزمالك','المصري']);
  const same=groups();assert.equal(liveGroups({groups:same,matches:[match('الأهلي','المصري',[null,null])],now}),same);assert.equal(liveGroups({groups:same,rounds:[{slug:'round-of-16',ties:[{legs:[{state:'over'}]}]}],matches:[match('الأهلي','المصري',[1,0])],now}),same);
  assert.equal(rowOf(same[0].rows,{name:'غير موجود'}),null);
});
test('a cup tie shows its goals, whichever side is written first',()=>{
  const tie={teams:[{id:'1',name:'الأهلي'},{id:'2',name:'الزمالك'}],legs:[{start,state:'soon',score:[null,null]}],winner:null},read=(state,score)=>liveRounds({rounds:[{slug:'final',ties:[tie]}],matches:[match('الزمالك','الأهلي',score,state)],now})[0].ties[0];
  assert.deepEqual(read('live',[0,2]).legs[0].score,[2,0]);assert.equal(read('live',[0,2]).winner,null);assert.equal(read('over',[0,2]).winner,0);assert.equal(read('over',[1,1]).winner,null);
});
test('the table of the server follows the board without waiting for the source',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'live-'));try{
    let clock=now,list=[],hang=false,asked=0;const cell=n=>`<div class="fg_cl t3">${n}</div>`,html='<title>2027/2026</title><div class="fg_tbl a"><div class="fg_rw"></div>'+['الأهلي','الزمالك'].map((n,i)=>`<div class="fg_rw"><div class="fg_cl t1">${i+1}</div><a href="/teams/${i}/x">${n}</a>${[10,5,5,8-i,1,1+i,20,5,25-i].map(cell).join('')}</div>`).join('')+'</div>';
    const fetchImpl=async url=>{asked++;if(hang)return new Promise(()=>{});return {ok:true,status:200,text:async()=>url.endsWith('/matches/')?'<select id="dd-champions"><option value="7">الدوري المصري</option></select>':url.includes('/standings/')?html:''};},t=sportsTables({dir,board:{all:async()=>list,arabic:()=>''},fetchImpl,clock:()=>clock});
    const a=await t.table('egy1');assert.equal(a.on,false);clock+=3*6e4;hang=true;list=[{...match('الزمالك','الأهلي',[1,0]),league:'egy1'}];
    const before=asked,b=await t.table('egy1');assert.equal(b.on,true);assert.ok(asked>before);assert.deepEqual(b.groups[0].rows.map(r=>[r.name,r.points,r.was]),[['الزمالك',27,2],['الأهلي',25,1]]);
    list=[{...list[0],score:[1,1]}];assert.deepEqual((await t.table('egy1')).groups[0].rows.map(r=>[r.name,r.points]),[['الأهلي',26],['الزمالك',25]]);await t.flush();
  }finally{await rm(dir,{recursive:true,force:true});}
});
