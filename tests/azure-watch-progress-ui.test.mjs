import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {progressVisual,seriesProgressVisual} from '../public/shared/azure-watch-resume.js';
const require=createRequire(import.meta.url);
const {WatchProgressStore}=require('../desktop/watch-progress.cjs');
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('watch progress visual keeps partial media visible and marks >=95% complete',()=>{
  assert.deepEqual(progressVisual({position:500,duration:1000}),{visible:true,percent:50,complete:false,position:500,duration:1000});
  const done=progressVisual({position:955,duration:1000});
  assert.equal(done.percent,100);
  assert.equal(done.complete,true);
  assert.equal(progressVisual({position:0,duration:1000}).visible,false);
});

test('series poster progress aggregates completed and partial episodes over known episode count',()=>{
  const summary=seriesProgressVisual({totalEpisodes:4,episodes:{
    '1':{position:1000,duration:1000},
    '2':{position:500,duration:1000}
  }});
  assert.equal(summary.visible,true);
  assert.equal(summary.percent,38); // (1 + .5) / 4 = 37.5%
  assert.equal(summary.completedEpisodes,1);
  assert.equal(summary.totalEpisodes,4);
  assert.equal(summary.complete,false);
});

test('poster and episode UI expose one progress bar without adding playback controls',()=>{
  const app=read('public/app.js'),css=read('public/azure-core.css')+read('public/azure-theme.css');
  assert.match(app,/poster-watch-progress/);
  assert.match(app,/episode-watch-progress/);
  assert.match(app,/seriesProgressVisual\(app\.seriesProgress/);
  assert.match(app,/saveSeriesPlaybackState\(p,duration,duration,\{completed:true\}\)/);
  assert.match(css,/\.poster-watch-progress\{/);
  assert.match(css,/\.episode-watch-progress\{/);
});

test('disk watch history preserves safe per-episode series aggregate progress',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'azure-progress-ui-'));
  try{
    const file=path.join(dir,'watch.json');
    const store=new WatchProgressStore(file);
    store.save({seriesProgress:{'p:900':{
      episodeId:'22',season:'1',episode:'2',title:'Episode 2',ext:'mp4',position:400,duration:1000,totalEpisodes:10,
      episodes:{
        '21':{position:1000,duration:1000,completed:true,season:'1',episode:'1',title:'Episode 1',url:'https://secret.invalid/a'},
        '22':{position:400,duration:1000,season:'1',episode:'2',title:'Episode 2'}
      }
    }}});
    const loaded=new WatchProgressStore(file).load().seriesProgress['p:900'];
    assert.equal(loaded.totalEpisodes,10);
    assert.equal(loaded.episodes['21'].completed,true);
    assert.equal(loaded.episodes['22'].position,400);
    assert.equal('url' in loaded.episodes['21'],false);
    assert.doesNotMatch(fs.readFileSync(file,'utf8'),/secret\.invalid/);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
