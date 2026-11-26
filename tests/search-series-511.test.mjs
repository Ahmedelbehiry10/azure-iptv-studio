import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {castNames,castMatch} from '../public/shared/cast-search.js';
import {discoveryIntent,plotMatcher} from '../public/shared/discovery-intent.js';
import {storySearch} from '../desktop/story-search.mjs';
import {seriesFamily} from '../desktop/series-family.mjs';
import {groupSeasonCards,seasonParts} from '../public/shared/series-seasons.js';
test('credited cast names in both scripts, including provider arrays and Arabic commas',()=>{
  assert.deepEqual(castNames([{person:{name:'Tom Hanks'}},{name:'أحمد حلمي'},{name:'Tom Hanks'}]),['Tom Hanks','أحمد حلمي']);
  for(const [query,name] of [['توم هانكس','Tom Hanks'],['Ahmed Helmy','أحمد حلمي'],['حِلْمِي','أحمد حلمي']])assert.equal(castMatch(query,name)?.name,name);
  assert.equal(castMatch('توم كروز','Tom Hanks'),null);
  const q=discoveryIntent('عايز أفلام من بطولة توم هانكس');assert.ok(q.actor);assert.equal(q.type,'movie');assert.equal(q.text,'توم هانكس');
  assert.ok(plotMatcher('سفر زمني')( 'A scientist experiments with time travel.')>.65);
});
test('existing discovery databases can find credited people without a plot or an embedding',async t=>{
  const temp=await mkdtemp(join(tmpdir(),'cast-upgrade-')),file=join(temp,'old.sqlite');
  const old=new DatabaseSync(file);old.exec('CREATE TABLE docs(profile TEXT,kind TEXT,id TEXT,name TEXT,year TEXT,genre TEXT,plot TEXT,logo TEXT,ext TEXT,signature TEXT,checked INTEGER DEFAULT 0,vec BLOB,PRIMARY KEY(profile,kind,id))');old.close();
  const idx=storySearch({file,profiles:()=>[{id:'p'}],catalog:async(_p,kind)=>kind==='movie'?[{id:'5',name:'Island',cast:'Tom Hanks'},{id:'6',name:'Second',actors:'أحمد حلمي'}]:[],describe:async()=>null,model:{encode:async()=>{throw Error('offline');},close:async()=>{}}});
  t.after(async()=>{await idx.close();await rm(temp,{recursive:true,force:true,maxRetries:3});});
  await idx.warm();
  for(const q of ['توم هانكس','Tom Hanks','أفلام من بطولة توم هانكس'])assert.deepEqual((await idx.search(q)).rows.map(r=>[r.id,r.matchedCast]),[['5','Tom Hanks']]);
  assert.equal((await idx.search('أفلام من بطولة باتريك ستيوارت')).rows.length,0);
});
test('one show collects episodes across provider cards and categories, retaining episode IDs',async()=>{
  assert.equal(seasonParts('AR | طريق | الموسم التاني [HD]').number,2);assert.equal(seasonParts('م٣ | طريق').name,'طريق');
  const rows=[{id:'a',name:'طريق S01',year:'2020',categoryId:'1'},{id:'b',name:'طريق | الموسم الثاني',year:'2021',categoryId:'2'},{id:'c',name:'طريق - م٣',year:'2022'},{id:'new',name:'طريق S01',year:'2025'}];
  assert.equal(groupSeasonCards(rows).length,2);
  const info={a:{1:[{id:11,episode_num:1}]},b:{1:[{id:21,episode_num:1},{id:22,episode_num:2}]},c:{1:[{id:31,episode_num:1}]}};
  const load=async(_p,_action,{series_id:id})=>({info:{name:id},episodes:info[id]});
  const show=await seriesFamily({},'b',async()=>rows,load);
  assert.deepEqual(Object.keys(show.episodes),['1','2','3']);assert.deepEqual(show.episodes['2'].map(e=>e.id),[21,22]);assert.equal(show.episodes['3'][0].sourceSeriesId,'c');
  const partial=await seriesFamily({},'a',async()=>rows,async(...args)=>{if(args[2].series_id==='b')throw Error('timeout');return load(...args);});
  assert.deepEqual(partial.unavailableSeasons,[2]);assert.equal(partial.episodes['3'][0].id,31);
});

