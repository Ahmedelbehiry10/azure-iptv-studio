import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import downloads from '../desktop/download-manager.cjs';
import watch from '../desktop/watch-progress.cjs';
import {currentBuffer,buildDiagnosticReport} from '../public/shared/nova-diagnostics.js';
import {queueFromCatalog,nextQueueIndex} from '../public/shared/cinema-pro.js';
import {visibleQueueRange} from '../public/shared/player-queue.js';
import {normalizeSettings} from '../public/shared/nova-settings.js';

test('all three aspect modes are kept in the settings',()=>{
  for(const mode of ['cover','fill','contain'])assert.equal(normalizeSettings({playerFit:mode}).playerFit,mode);
});

test('diagnostics use the active buffer interval and explicitly unknown values',()=>{
  const buffered={length:2,start:i=>[0,40][i],end:i=>[8,55][i]};
  assert.equal(currentBuffer(buffered,5),3);
  assert.equal(currentBuffer(buffered,10),0);
  assert.equal(currentBuffer(buffered,40),15);
  assert.match(buildDiagnosticReport({}),/Dropped frames: unavailable/);
  assert.match(buildDiagnosticReport({dropped:0}),/Dropped frames: 0/);
});

test('episode 801 and channel 251 keep their next item and the visible row count does not grow with the catalog',()=>{
  const series={id:'s',name:'الرحلة'};
  const items=Array.from({length:805},(_,i)=>({id:i+1,title:'حلقة '+(i+1)}));
  const queue=queueFromCatalog('series',series,801,items);
  assert.equal(queue.length,805);assert.equal(queue[nextQueueIndex(queue,'801',1)].id,'802');
  const channels=queueFromCatalog('live',items[250],251,[],items);
  assert.equal(channels[nextQueueIndex(channels,'251',1)].id,'252');
  for(const top of [0,1000,798*64]){
    const {start,end}=visibleQueueRange(queue.length,top,384);assert.ok(end-start<=15);
  }
});

test('episode checkpoints merge into stored history without deleting other episodes, movies or recent entries',()=>{
  const root=mkdtempSync(join(tmpdir(),'azure-561-watch-'));
  try{
    const store=new watch.WatchProgressStore(join(root,'watch.json'));
    const series={episodeId:'800',position:20,duration:400,totalEpisodes:805,episodes:{800:{position:20,duration:400}}};
    store.save({progress:{'A:movie:1':30},recent:[{key:'A:movie:1',profile:'A',type:'movie',item:{id:'1',name:'example',extension:'mkv'}}],seriesProgress:{'A:77':series}});
    store.patch({progress:{'A:series:801':30},progressMeta:{'A:series:801':{position:30,duration:400}},seriesProgress:{'A:77':{...series,episodeId:'801',episodes:{801:{position:30,duration:400}}}}});
    const state=new watch.WatchProgressStore(store.filePath).load();
    assert.equal(state.progress['A:movie:1'],30);
    assert.equal(state.progressMeta['A:series:801'].position,30);
    assert.equal(state.recent[0].item.extension,'mkv');
    assert.deepEqual(Object.keys(state.seriesProgress['A:77'].episodes),['800','801']);
  }finally{rmSync(root,{recursive:true,force:true});}
});

test('download priority moves across finished history and is the same order the scheduler will use',()=>{
  const manager=new downloads.DownloadManager();
  for(const [id,status] of [['A','queued'],['X','completed'],['B','queued'],['C','queued']]){
    manager.tasks.set(id,{id,name:id,status,createdAt:1});
  }
  manager.action('B','up');
  assert.deepEqual(manager.list().filter(row=>row.status==='queued').map(row=>row.id),['B','A','C']);
});
