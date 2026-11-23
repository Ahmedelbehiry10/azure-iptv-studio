import test from 'node:test';
import assert from 'node:assert/strict';
import {homeSelection,categoryWindow,matchEpisode,nextUpState} from '../public/shared/library-presentation.js';

const movie={id:'3',name:'Film'},show={id:'4',name:'Series'},live={id:'5',name:'Channel'};
const rows=[['movie',movie],['series',show],['live',live]].map(([type,item])=>({profile:'A',key:'A:'+type+':'+item.id,type,item}));
const lists={movie:[movie],series:[show],live:[live]};
const progress={'A:movie:3':{position:30,duration:500}};
const series={'A:4':{episode:6,position:79,duration:500}};
test('home promotes the last unfinished item once, with other resume choices and separate history',()=>{
  const view=homeSelection(lists,rows,progress,series,true);
  assert.equal(view.feature,rows[0]);
  assert.deepEqual(view.continuing,[rows[1]]);
  assert.deepEqual(view.history,[rows[2]]);
  assert.ok(view.exclude.has('movie:3')&&view.exclude.has('series:4'));
});
test('turning the hero off leaves every unfinished title reachable',()=>{
  const view=homeSelection(lists,rows,progress,series,false);
  assert.equal(view.feature,null);assert.deepEqual(view.continuing,rows.slice(0,2));
});
test('completed media are not resumed and an empty or live-only library renders',()=>{
  const empty=homeSelection({},[],{},{},true);assert.equal(empty.feature,null);
  assert.equal(homeSelection({live:[live]},[],{},{},true).feature.item,live);
  assert.deepEqual(homeSelection(lists,rows,{'A:movie:3':{position:499,duration:500}}, {},true).continuing,[]);
});
test('episode lookup treats Eastern and Western numerals equally and honours whole numbers',()=>{
  assert.ok(matchEpisode({episode_num:12,title:'بعيد'},0,'١٢'));
  assert.ok(matchEpisode({episode_num:12},0,'۱۲'));
  assert.ok(!matchEpisode({episode_num:120},0,'12'));
  assert.ok(matchEpisode({title:'لَيْل المدينة'},0,'ليل'));
  assert.ok(matchEpisode({title:'Untitled'},3,'٤'));
});
const session={type:'series',next:{id:'13'},dismissed:false,duration:3600,position:3590,finished:false,autoNext:true};
test('next episode prompt follows playback time and honours dismiss for this episode',()=>{
  assert.equal(nextUpState(session),'automatic');assert.equal(nextUpState({...session,autoNext:false}),'manual');
  assert.equal(nextUpState({...session,position:1800}),'');assert.equal(nextUpState({...session,finished:true,autoNext:false}),'ended');
  assert.equal(nextUpState({...session,finished:true,dismissed:true}),'');assert.equal(nextUpState({...session,duration:18,position:8}),'');
});
test('live streams, final episodes and missing metadata do not create fictitious next items',()=>{
  for(const changes of [{type:'live'},{type:'movie'},{next:undefined},{duration:NaN},{position:0}])assert.equal(nextUpState({...session,...changes}),'');
});


test('category navigation searches beyond the original 300, bounds visible rows, and keeps the current category visible',()=>{
  const categories=Array.from({length:350},(_,i)=>({id:String(i+1),name:'القسم '+(i+1)}));
  const first=categoryWindow(categories,'','340');assert.equal(first.rows.length,60);assert.equal(first.total,350);
  assert.equal(first.rows.at(-1).id,'340');
  assert.deepEqual(categoryWindow(categories,'٣٤٩','340'),{rows:[categories[348]],total:1});
  assert.equal(categoryWindow(categories,'','',120).rows.length,120);
  assert.equal(categoryWindow(categories,'غير موجود','340').total,0);
});
