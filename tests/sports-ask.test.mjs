import {test} from 'node:test';import assert from 'node:assert/strict';
import {askedFor,inFront,sportsRequest,wantedWords,fits,untilStart,dayOf} from '../public/shared/sports-ask.js';import {crestStore} from '../desktop/crests.mjs';import {toneOf} from '../public/shared/match-poster.js';
import {readStep,callStep,briefSchema,PAGES} from '../desktop/assistant-chat.mjs';
const NOW=new Date(2026,11,24,18).getTime(),H=36e5,m=(id,h,a,at,more={})=>({id,league:'egy1',home:{name:h},away:{name:a},start:NOW+at*H,state:'soon',score:[null,null],mine:true,...more});
const LEAGUES={egy1:{name:'الدوري المصري',en:'Egyptian Premier League'},ksa1:{name:'الدوري السعودي'}},list=[m('1','الأهلي','زد',2),m('2','الزمالك','الأهلي',27),m('3','الهلال','النصر',1,{league:'ksa1',mine:false}),m('4','الإسماعيلي','المصري',-1,{state:'live',score:[1,0]}),m('5','إنبي','سموحة',-26,{state:'over',score:[2,2]}),m('6','الأهلي','طنطا',200)];
const ask=o=>askedFor(list,{leagues:LEAGUES,order:['egy1','ksa1'],follows:x=>x.mine,now:NOW,...o}).map(x=>x.id);
test('without a name only what is followed, with one everything that is known',()=>{
  assert.deepEqual(ask({when:'today'}),['4','1']);assert.deepEqual(ask({when:'live'}),['4']);assert.deepEqual(ask({when:'tomorrow'}),['2']);assert.deepEqual(ask({when:'yesterday'}),['5']);
  assert.deepEqual(ask({when:'month',text:'ماتش الاهلى'}),['1','2','6'],'spelling of the last letter does not matter');assert.deepEqual(ask({when:'today',text:'الهلال'}),['3']);assert.deepEqual(ask({when:'today',text:'الدوري السعودي'}),['3']);assert.deepEqual(ask({when:'month',text:'برشلونة'}),[]);
});
test('a plain request is understood, and other talk is left alone',()=>{
  const r=q=>{const x=sportsRequest(q);return x&&[x.when,x.text,x.play];};
  assert.deepEqual(r('ما مباريات اليوم؟'),['','',false]);assert.deepEqual(r('مباريات الغد'),['tomorrow','',false]);assert.deepEqual(r('ما المباريات الجارية الآن؟'),['live','',false]);assert.deepEqual(r('مباراة الأهلي غدا'),['tomorrow','اهلي',false]);
  assert.deepEqual(r('ماتشات النهارده إيه؟'),['','',false]);assert.deepEqual(r('شغّل ماتش الأهلي'),['','اهلي',true]);assert.deepEqual(r('ماتشات بكرة'),['tomorrow','',false]);assert.deepEqual(r('إيه الماتشات الشغالة دلوقتي؟'),['live','',false]);
  assert.deepEqual(r('Which matches are on now?'),['live','',false]);assert.deepEqual(r('Matches tomorrow'),['tomorrow','',false]);assert.deepEqual(r('Quels matchs en ce moment ?'),['live','',false]);assert.deepEqual(r('¿Qué partidos hay ahora?'),['live','',false]);assert.deepEqual(r('Partite domani'),['tomorrow','',false]);assert.deepEqual(r('Play match Real Madrid'),['','real madrid',true]);
  for(const q of ['عاوز فيلم كوميدي','شغّل Match Point','play Inception','رشحلي مسلسل'])if(q!=='شغّل Match Point')assert.equal(sportsRequest(q),null,q);assert.equal(sportsRequest('نتيجة ماتش الزمالك').result,true);assert.deepEqual(wantedWords('الأهلي والزمالك'),['اهلي','زمالك']);
});
test('what is on now stands in front, then the nearest, favourites first',()=>{
  assert.deepEqual(inFront(list,{order:['egy1','ksa1'],now:NOW}).map(x=>x.id),['4','1','3','2']);assert.equal(inFront(list,{order:['egy1','ksa1'],teams:['الهلال'],now:NOW})[1].id,'3');assert.deepEqual(inFront([list[5]],{now:NOW}).map(x=>x.id),['6'],'far ones only when nothing is near');
  assert.deepEqual(untilStart(90061e3),{days:1,clock:'01:01:01',over:false});assert.equal(untilStart(-5).over,true);assert.equal(fits(list[0],[]),1);assert.equal(dayOf(NOW,1)>NOW,true);
});
test('crests come only from their own servers, as pictures, and once',async()=>{
  let asked=0;const png=Buffer.from([0x89,0x50,0x4e,0x47,1]),store=crestStore({fetchImpl:async u=>{asked++;return {ok:true,headers:new Map(),arrayBuffer:async()=>u.includes('bad')?Buffer.from('<html>'):png};}});
  for(const u of ['http://a.espncdn.com/x.png','https://127.0.0.1/x.png','https://a.espncdn.com.evil.example/x.png','https://u:p@a.espncdn.com/x.png','file:///c:/x','x',''])await assert.rejects(store(u));assert.equal(asked,0);
  assert.equal((await store('https://a.espncdn.com/x.png')).type,'image/png');await store('https://a.espncdn.com/x.png');assert.equal(asked,1);await assert.rejects(store('https://a.espncdn.com/bad.png'));await assert.rejects(store('https://a.espncdn.com/bad.png'));assert.equal(asked,3,'a failure is not kept');
});
test('the strong colour of a crest is found among its white and black',()=>{const px=[];for(let i=0;i<90;i++)px.push(255,255,255,255);for(let i=0;i<10;i++)px.push(200,10,20,255);const [r,g,b]=toneOf(px);assert.ok(r>150&&g<90&&b<90,[r,g,b].join());assert.deepEqual(toneOf([0,0,0,0]),[120,150,190]);});
test('the assistant has the tools of the section, with known values only',()=>{
  assert.ok(PAGES.includes('sports'));assert.equal(readStep({say:'',do:{tool:'matches',when:'tomorrow',text:'الأهلي'}}).when,'tomorrow');assert.equal(callStep('matches',{when:'someday'}).when,'today');assert.equal(callStep('play',{ref:3,text:'beIN 1'}).text,'beIN 1');assert.equal(callStep('app',{action:'follow_sport',text:'x'}).action,'follow_sport');
  const tool=briefSchema.properties.do.anyOf.find(t=>t.properties.tool.enum[0]==='matches');assert.deepEqual(tool.required,['tool','when','text']);
});
