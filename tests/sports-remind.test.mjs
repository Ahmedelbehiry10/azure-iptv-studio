import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {mkdtemp,rm,readFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {matchReminders,signOf,wordsOf} from '../desktop/sports-remind.mjs';import {sportsRequest} from '../public/shared/sports-ask.js';
const task=createRequire(import.meta.url)('../desktop/match-task.cjs'),MIN=6e4,NOW=Date.UTC(2026,11,24,17),side=name=>({name,en:'',logo:''});
const match=(id,a,b,start,more={})=>({id,league:'egy1',start,home:side(a),away:side(b),state:'soon',score:[null,null],channels:['On Sport'],minute:'',...more});
async function made(list,teams=['الأهلي']){
  const dir=await mkdtemp(join(tmpdir(),'remind-')),s={now:NOW,list,asked:0};const board={all:async()=>s.list,follows:()=>true,hasTeam:m=>[m.home,m.away].some(t=>teams.includes(t?.name)),live:async()=>{s.asked++;}};
  const make=()=>matchReminders({dir,board,clock:()=>s.now});return {s,dir,make,r:make(),end:()=>rm(dir,{recursive:true,force:true})};
}
test('a favourite team is told of once, at the chosen time, also by the next run of the app',async()=>{
  const m=match('fg1','الأهلي','زد',NOW+40*MIN),{s,make,r,end}=await made([m,match('fg2','المقاولون','إنبي',NOW+5*MIN)]);
  assert.deepEqual(await r.due(),[]);s.now+=25*MIN;const [n,...rest]=await r.due();assert.equal(rest.length,0);assert.deepEqual([n.kind,n.id,n.left],['before','fg1',15]);assert.match(n.heading,/الأهلي وزد كمان 15 دقيقة/);assert.match(n.body,/On Sport/);
  assert.deepEqual(await r.due(),[]);assert.deepEqual(await make().due(),[]);
  s.list=[{...m,start:m.start+60*MIN}];s.now+=61*MIN;assert.equal((await r.due()).length,1,'a match that was moved is told of again');await end();
});
test('the bell wins over the general choice, and holds when another source names the match',async()=>{
  const {s,r,end}=await made([match('es9','المقاولون','إنبي',NOW+10*MIN),match('fg1','الأهلي','زد',NOW+10*MIN)]);
  await r.set({id:'es9',on:true});await r.set({id:'fg1',on:false});s.list[0]={...s.list[0],id:'fg77'};assert.deepEqual((await r.due()).map(n=>n.id),['fg77']);assert.deepEqual((await r.mark(s.list)).map(m=>Boolean(m.bell)),[true,false]);
  await assert.rejects(r.set({id:'nothing',on:true}));assert.equal((await r.set({before:7,auto:'x',goals:'yes'})).before,15);await end();
});
test('nothing is said of a match that is off, unsure, over or long begun',async()=>{
  const {r,end}=await made([match('1','الأهلي','أ',NOW+5*MIN,{state:'off'}),match('2','الأهلي','ب',NOW+5*MIN,{unsure:true}),match('3','الأهلي','ت',NOW-20*MIN,{state:'over'}),match('4','الأهلي','ث',NOW-50*MIN,{state:'live'})]);assert.deepEqual(await r.due(),[]);await end();
});
test('goals and the end are told while somebody keeps asking; a goal taken back is not',async()=>{
  const m=match('1','الأهلي','زد',NOW-40*MIN,{state:'live',score:[0,0]}),{s,r,end}=await made([m]);assert.deepEqual(await r.due(),[]);assert.equal(s.asked,1);
  s.list=[{...m,score:[0,1],minute:41}];let [n]=await r.due();assert.deepEqual([n.kind,n.side],['goal',1]);assert.equal(n.heading,'جووول! زد');assert.equal(n.body,'الأهلي 0 - 1 زد · الدقيقة 41');
  s.list=[{...m,score:[0,0]}];assert.deepEqual(await r.due(),[]);s.list=[{...m,state:'over',score:[1,0]}];assert.deepEqual((await r.due()).map(n=>n.kind),['goal','over']);assert.deepEqual(await r.due(),[]);
  await r.set({goals:false});s.list=[m];await r.due();s.list=[{...m,score:[3,0]}];assert.deepEqual(await r.due(),[]);await end();
});
test('Windows is given the coming times only, and none when the person does not want it',async()=>{
  const {r,end}=await made([match('1','الأهلي','أ',NOW+60*MIN),match('2','الأهلي','ب',NOW+60*MIN),match('3','الأهلي','ت',NOW+5*MIN),match('4','الأهلي','ث',NOW+20*24*60*MIN)]);
  const t=await r.times();assert.equal(t.length,2);assert.equal(t[0],NOW+45*MIN);await r.set({closed:false});assert.deepEqual(await r.times(),[]);await r.set({closed:true,auto:'none'});assert.deepEqual(await r.times(),[]);await end();
});
test('the task is written only when something changed, and taken away at the end',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'task-')),runs=[];let xml='';const run=async a=>{runs.push(a[0]);if(a[0]==='/Create')xml=await readFile(a[4],'utf16le');};const go=times=>task.sync({dir,exe:'C:\\A & B\\Azure.exe',times,run});
  assert.equal(await go([]),false);assert.equal(await go([NOW]),true);assert.equal(await go([NOW]),false);assert.match(xml,/<StartBoundary>2026-12-24T17:00:00Z</);assert.match(xml,/C:\\A &amp; B\\Azure\.exe/);assert.match(xml,/--match-reminder/);assert.equal(await go([]),true);assert.deepEqual(runs,['/Create','/Delete']);
  assert.equal(task.wanted(['x','--open-match=fg1']),'fg1');await rm(dir,{recursive:true,force:true});
});
test('the same match has one sign, and a request for a reminder is understood',()=>{
  assert.equal(signOf(match('a','الأهلي','زد',NOW)),signOf(match('b','الاهلي','زد',NOW+30*MIN)));for(const q of ['فكّرني بماتش الأهلي','نبهني قبل ماتش الأهلي','remind me of the Ahly match'])assert.equal(sportsRequest(q)?.remind,true,q);assert.equal(sportsRequest('فكّرني بماتش الأهلي').text,'اهلي');assert.equal(sportsRequest('ماتشات النهارده').remind,false);
  assert.match(wordsOf({...match('1','Ahly','Zed',NOW+5*MIN),kind:'before'},'en',NOW).heading,/Ahly v Zed in 5 minutes/);
});
