import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm,writeFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {toneOf,readStandings,readYallakoraTable,readFilgoalTable,readFilgoalRounds,slugOf,joinRounds,learnNames,readRounds,knockoutMonths,hasTable,sportsTables} from '../desktop/sports-tables.mjs';import {team} from '../desktop/sports-join.mjs';import {readFilgoal} from '../desktop/sports-sources.mjs';import {byId} from '../desktop/sports-leagues.mjs';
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
    now+=5*6e4;await t.table('eng1');assert.equal(asked,1);live=[{league:'eng1',state:'live',start:now-6e4,home:{name:'x'},away:{name:'y'}}];await t.table('eng1');assert.equal(asked,2);await new Promise(ok=>setTimeout(ok,30));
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
const fgRow=(place,name,n)=>`<div class="fg_rw active"> <div class="fg_cl t1">${place}</div> <div class="fg_cl t2 "> <a href="/teams/${place}/x"> <img src="//semedia.filgoal.com/${place}.png" /> ${name} </a> </div> ${n.map(x=>`<div class="fg_cl t3 ex">${x}</div>`).join(' ')} </div>`;
const fgTable=rows=>`<div class="mc-block"> <div class="fg_tbl a arg"> <div class="fg_rw"> <div class="fg_cl t1">الترتيب</div> </div> ${rows.join('')} </div></div>`;
const fgMatch=(home,h,away,a,day)=>`<div class="cin_cntnr"> <a href="/matches/${day.replace(/\D/g,'')}/x"> <div class="c-i-next"> <div class="f"> <a href="/teams/1/x"> <img src="//semedia.filgoal.com/1.png"> <strong>${home}</strong> </a> <b><text> </text> ${h} </b> </div> <div class="m"> <a href="/matches/1/x"> <span class="status over">انتهت</span> </a> </div> <div class="s"> <a href="/teams/2/x"> <img src="//semedia.filgoal.com/2.png"> <strong>${away}</strong> </a> <b><text> </text> ${a}</b> </div> </div> <div class="match-aux"> <span> ${day} - 17:00 </span> </div> </a> </div>`;
test('FilGoal gives a table, or the groups in place of the table of everybody',()=>{
  const title='<title>FilGoal | الدوري المصري - 2027/2026</title>',a=fgRow(1,'بيراميدز',[12,5,7,11,0,1,25,4,34]),b=fgRow(2,'تونس | تحت 17',[12,6,6,8,1,3,23,12,27]),one=readFilgoalTable(title+fgTable([a,b]));
  assert.equal(one.season,'2026/2027');assert.deepEqual(one.groups.map(g=>g.rows.map(r=>[r.name,r.played,r.won,r.drawn,r.lost,r.points])),[[['بيراميدز',12,11,1,0,34],['تونس',12,8,3,1,27]]]);assert.equal(one.groups[0].rows[0].logo,'https://semedia.filgoal.com/1.png');
  const cup=readFilgoalTable(title+fgTable([a,b])+'<h3>ترتيب المجموعة الأولى</h3> '+fgTable([a])+'<h3>ترتيب المجموعة الثانية</h3> '+fgTable([b]));assert.deepEqual(cup.groups.map(g=>[g.name,g.rows.length]),[['Group A',1],['Group B',1]]);assert.deepEqual(readFilgoalTable(title+fgTable([])).groups,[]);
});
test('the rounds of a cup are named, joined over two legs and settled by penalties',()=>{
  assert.deepEqual(['دور الــ 32','دور ربع النهائي','دور نصف النهائي','النهائي','الدور التمهيدي الثالث','الدور الثاني','الأسبوع 34','دور المجموعات'].map(slugOf),['round-of-32','quarterfinals','semifinals','final','preliminary-3','second-round','','']);
  const head='<h6><span>كأس مصر</span></h6> ',semi=readFilgoal(head+fgMatch('أ س','1','ب ص','0','01-10-2026')+fgMatch('ب ص','(5) 1','أ س','(4) 0','08-10-2026')),last=readFilgoal(head+fgMatch('ب ص','(2) 0','ج ع','(3) 0','20-10-2026'));assert.deepEqual(last[0].score,[0,0]);assert.deepEqual(last[0].pens,[2,3]);
  const got=readFilgoalRounds([{name:'دور نصف النهائي',rows:semi},{name:'النهائي',rows:last},{name:'الأسبوع 3',rows:last}]);assert.deepEqual(got.map(r=>[r.slug,r.ties.length]),[['semifinals',1],['final',1]]);assert.equal(got[0].ties[0].legs.length,2);assert.equal(got[0].ties[0].teams[got[0].ties[0].winner].name,'ب ص');assert.equal(got[1].ties[0].teams[got[1].ties[0].winner].name,'ج ع');
});
test('the Egyptian league is read where it has begun, and zeros never take its place',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'tables-'));try{
    let now=Date.UTC(2027,0,9),silent=false;const list='<select id="dd-champions"><option value="77">الدوري المصري</option></select>',body=x=>({ok:true,status:200,text:async()=>x,json:async()=>({})}),zeros='<table></table>';
    const fetchImpl=async url=>{if(url.includes('yallakora'))return body(zeros);if(silent)throw Error('offline');if(url.endsWith('/matches/'))return body(list);if(url.includes('/championships/77/standings/'))return body('<title>2027/2026</title>'+fgTable([fgRow(1,'الأهلي',[12,6,6,8,1,3,23,12,27])]));return body('');};
    const t=sportsTables({dir,board:{all:async()=>[],arabic:()=>''},fetchImpl,clock:()=>now}),a=await t.table('egy1');assert.equal(a.groups[0].rows[0].points,27);silent=true;now+=40*6e4;assert.equal((await t.table('egy1')).groups[0].rows[0].points,27);await t.flush();
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('the rounds of two sources are one tree, each round from the one that has more of it',()=>{
  const day=864e5,tie=(a,b,state)=>({teams:[a,b],legs:[{state,start:day,score:[1,0]}],winner:null}),x=(id,name,en='')=>({id,name,en}),own=[{slug:'round-of-32',start:30*day,ties:[tie(x('1','','Inter'),x('2','','Genoa'),'over')]},{slug:'final',start:90*day,ties:[tie(x('1','','Inter'),x('','',''),'soon')]}];
  const cup=[{slug:'first-round',start:31*day,ties:[tie(x('fa','إنتر'),x('fb','جنوى'),'over'),tie(x('fc','بارما'),x('fd','كومو'),'over')]}],got=joinRounds(own,cup,t=>({Inter:'إنتر'})[t.en]||''),one=joinRounds([own[0],{slug:'second-round',start:60*day,ties:own[0].ties},own[1]],[{...cup[0],ties:cup[0].ties.slice(0,1)}],t=>({Inter:'إنتر',Genoa:'جنوى'})[t.en]||'');assert.deepEqual(one.map(r=>[r.slug,r.ties[0].teams[0].id]),[['first-round','fa'],['final','fa']]);
  assert.deepEqual(got.map(r=>[r.slug,r.ties.length]),[['first-round',2],['final',1]]);assert.equal(got[1].ties[0].teams[0].id,'fa');assert.equal(joinRounds(own,[]),own);
});
test('a table of zeros kept by an earlier version is asked for anew at once',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'tables-'));try{
    const now=Date.UTC(2027,0,9),zero={name:'الأهلي',place:2,played:0,points:0};await writeFile(join(dir,'sports-tables-v1.json'),JSON.stringify({tables:{egy1:{at:now-6e4,season:'2026/2027',groups:[{name:'',rows:[zero]}],rounds:[],roundsAt:now}},names:{},learned:{}}));
    let off=true;const body=x=>({ok:true,status:200,text:async()=>x}),fetchImpl=async url=>{if(off)throw Error('offline');return body(url.endsWith('/matches/')?'<select id="dd-champions"><option value="77">الدوري المصري</option></select>':url.includes('/standings/')?'<title>2027/2026</title>'+fgTable([fgRow(1,'الأهلي',[12,6,6,8,1,3,23,12,27])]):'');},open=()=>sportsTables({dir,board:{all:async()=>[],arabic:()=>''},fetchImpl,clock:()=>now});
    assert.equal((await open().table('egy1')).trouble,true);off=false;const t=open();assert.equal((await t.table('egy1')).groups[0].rows[0].points,27);await t.flush();off=true;const kept=await open().table('egy1');assert.equal(kept.trouble,false);assert.equal(kept.groups[0].rows[0].points,27);
  }finally{await rm(dir,{recursive:true,force:true});}
});
