import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {toneOf,readStandings,readYallakoraTable,learnNames,readRounds,knockoutMonths,hasTable,sportsTables} from '../desktop/sports-tables.mjs';import {team} from '../desktop/sports-join.mjs';import {byId} from '../desktop/sports-leagues.mjs';
import {groupName,sortRows,treeOf,roundName} from '../public/shared/sports-tables-view.js';
const entry=(id,name,rank,p,w,d,l,f,a,pts,note)=>({team:{id:String(id),displayName:name,logos:[{href:`https://a.example/${id}.png`}]},...(note?{note:{description:note}}:{}),stats:Object.entries({rank,gamesPlayed:p,wins:w,ties:d,losses:l,pointsFor:f,pointsAgainst:a,points:pts}).map(([name,value])=>({name,value}))});
const standings=(...groups)=>({children:groups.map(([name,entries])=>({name,standings:{seasonDisplayName:'2026-27 X',entries}}))});
const wRow=(place,name,...n)=>`<div class="wRow" tourid=1><div class="item arrng"> ${place} </div><a class="item team" href="#"><p>${name}</p></a>${n.map(x=>`<div class="item dtls"> ${x} </div>`).join('')}</div>`;
const yk=rows=>`<title>ترتيب 2026/2027</title><section class="standingSection">${rows.join('')}</section><div class="wRow">x</div>`;
const event=(date,slug,h,a,{state='post',adv,series,pens}={})=>({date,season:{slug},competitions:[{status:{type:{state,name:'S'}},...(series?{series}:{}),competitors:[h,a].map(([id,name,score],i)=>({homeAway:i?'away':'home',score:String(score),team:{id:String(id),displayName:name},...(adv===undefined?{}:{advance:adv===id}),...(pens?{shootoutScore:pens[i]}:{})}))}]});
test('what a place leads to is told from the words of the source',()=>{for(const [w,t] of [['Champions League','up'],['Europa League','second'],['Conference League qualifying','maybe'],['Relegation','down'],['Relegated','down'],['Relegation playoff','risk'],['Eliminated','out'],['Best 8 advance','maybe'],['Advance to Round of 32','up'],['','']])assert.equal(toneOf(w),t,w);});
test('a table is read in its order, and counted anew when the source gives no places',()=>{
  const got=readStandings(standings(['Group B',[entry(1,'A',1,3,1,0,2,3,4,3),entry(2,'B',1,3,3,0,0,9,1,9,'Champions League')]],['Group A',[entry(3,'C',1,0,0,0,0,0,0,0)]]));
  assert.equal(got.season,'2026-27');assert.deepEqual(got.groups.map(g=>g.name),['Group A','Group B']);assert.deepEqual(got.groups[1].rows.map(r=>[r.place,r.en,r.points,r.tone]),[[1,'B',9,'up'],[2,'A',3,undefined]]);assert.deepEqual(readStandings({}).groups,[]);
});
test('the second page gives a table too, and teaches the Arabic names',()=>{
  const got=readYallakoraTable(yk([wRow(1,'أرسنال',16,11,4,1,28,14,37),wRow(2,'برايتون',17,10,3,4,36,11,33)]));assert.equal(got.season,'2026/2027');assert.deepEqual(got.groups[0].rows.map(r=>[r.place,r.name,r.points]),[[1,'أرسنال',37],[2,'برايتون',33]]);
  assert.equal(readYallakoraTable(yk([wRow(1,'ا',0,0,0,0,0,0,0),wRow(1,'ب',0,0,0,0,0,0,0)])).groups.length,2);assert.deepEqual(readYallakoraTable('<html>').groups,[]);
  const es=readStandings(standings(['L',[entry(1,'Arsenal',1,16,11,4,1,28,14,37),entry(2,'Brighton',2,17,10,3,4,36,11,33)]]));assert.deepEqual(learnNames(es,got),{[team('Arsenal')]:'أرسنال',[team('Brighton')]:'برايتون'});
  // Two teams with the same numbers cannot be told apart, and a season that has not begun teaches nothing.
  const twins=readStandings(standings(['L',[entry(1,'X',1,16,11,4,1,28,14,37),entry(2,'Y',2,16,11,4,1,28,14,37)]]));assert.deepEqual(learnNames(twins,got),{});
});
test('two legs are one tie, and each round stands beside the one it leads to',()=>{
  const r=readRounds([event('2026-01-01T18:00Z','league-phase',[1,'A',1],[2,'B',0]),
    event('2026-03-01T18:00Z','semifinals',[3,'C',0],[4,'D',1]),event('2026-03-02T18:00Z','semifinals',[1,'A',2],[2,'B',1]),
    event('2026-03-08T18:00Z','semifinals',[4,'D',1],[3,'C',0],{series:{completed:true,competitors:[{id:'4',winner:true},{id:'3'}]}}),event('2026-03-09T18:00Z','semifinals',[2,'B',3],[1,'A',2],{adv:1,pens:[3,4]}),
    event('2026-05-01T18:00Z','final',[1,'A',0],[4,'D',0],{state:'pre'}),event('2026-05-01T12:00Z','3rd-place-match',[-1,'Loser SF1',0],[-2,'Loser SF2',0],{state:'pre'})]);
  assert.deepEqual(r.map(x=>x.slug),['semifinals','3rd-place-match','final']);const [ab,cd]=r[0].ties;assert.deepEqual(ab.teams.map(t=>t.en),['A','B']);assert.deepEqual(ab.legs.map(l=>l.score),[[2,1],[2,3]]);assert.deepEqual(ab.legs[1].pens,[4,3]);assert.equal(ab.winner,0);
  assert.equal(cd.teams[cd.winner].en,'D');assert.deepEqual(r[2].ties[0].legs[0].score,[null,null]);assert.deepEqual(r[1].ties[0].teams[0],{id:'',en:'',logo:''});
});
test('the months of the knockout rounds come from the calendar',()=>{assert.deepEqual(knockoutMonths({leagues:[{calendar:[{entries:[{label:'Group',startDate:'2026-06-11T00:00Z',endDate:'2026-06-28T00:00Z'},{label:'Round of 32',startDate:'2026-06-28T00:00Z',endDate:'2026-07-04T00:00Z'},{label:'Final',startDate:'2026-07-19T00:00Z',endDate:'2026-07-20T00:00Z'}]}]}]}),['202606','202607']);assert.deepEqual(knockoutMonths({}),[]);});
test('a table is kept, renewed sooner while a match is on, and shown when the source is silent',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'tables-'));try{
    let now=Date.UTC(2027,0,9),asked=0,down=false,live=[];const board={all:async()=>live,arabic:en=>en==='Arsenal'?'أرسنال':''},reply=x=>({ok:true,status:200,json:async()=>x,text:async()=>x});
    const fetchImpl=async url=>{if(down)throw Error('offline');if(url.includes('/standings')){asked++;return reply(standings(['L',[entry(1,'Arsenal',1,16,11,4,1,28,14,37)]]));}if(url.includes('yallakora'))return reply(yk([]));return reply({leagues:[{calendar:[]}],events:[]});};
    const t=sportsTables({dir,board,fetchImpl,clock:()=>now}),a=await t.table('eng1');assert.equal(a.groups[0].rows[0].name,'أرسنال');await t.table('eng1');assert.equal(asked,1);
    now+=5*6e4;await t.table('eng1');assert.equal(asked,1);live=[{league:'eng1',state:'live',start:now-6e4,home:{name:'x'},away:{name:'y'}}];await t.table('eng1');assert.equal(asked,2);
    down=true;now+=60*6e4;const old=await t.table('eng1');assert.equal(old.trouble,true);assert.equal(old.groups.length,1);await t.flush();
    const again=sportsTables({dir,board,fetchImpl,clock:()=>now});assert.equal((await again.table('eng1')).groups[0].rows.length,1);await assert.rejects(again.table('esp1'));await assert.rejects(again.table('nope'));assert.deepEqual(await again.results('eng1','../x'),{results:[]});
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('the page names groups and rounds, sorts, and makes a tree of what fits one',()=>{
  assert.equal(groupName('2026-27 CAF Champions League - Group B',true),'مجموعة B');assert.equal(groupName('League A, Group 2',false),'League A · Group 2');assert.equal(groupName('2026-27 English Premier League',true),'');assert.equal(roundName('round-of-16',true),'دور الـ 16');assert.equal(roundName('odd-round',true),'Odd round');
  const rows=[{place:1,goals:5,against:1,points:9},{place:2,goals:7,against:6,points:7}];assert.deepEqual(sortRows(rows,'goals').map(r=>r.place),[2,1]);assert.deepEqual(sortRows(rows,'against').map(r=>r.place),[1,2]);assert.deepEqual(sortRows(rows,'diff').map(r=>r.place),[1,2]);
  const ro=(slug,n)=>({slug,ties:Array(n).fill({})}),x=treeOf([ro('first-round',40),ro('round-of-16',8),ro('quarterfinals',4),ro('3rd-place-match',1),ro('final',1)]);assert.deepEqual([x.early.length,x.tree.length,x.third.slug],[1,3,'3rd-place-match']);
  assert.equal(hasTable(byId.get('eng1')),true);assert.equal(hasTable(undefined),false);
});
