import assert from 'node:assert/strict';
const mib=bytes=>Math.round(bytes/1048576*10)/10;
export async function exercisePlayback(page,desktop){
  const session=await page.context().newCDPSession(page);
  const start=Date.now(),samples=[],latencies=[];
  async function sample(cycle){
    await session.send('HeapProfiler.collectGarbage');
    const {usedSize}=await session.send('Runtime.getHeapUsage');
    const {nodes,jsEventListeners}=await session.send('Memory.getDOMCounters');
    const workingSetKiB=await desktop.evaluate(({app})=>app.getAppMetrics().reduce((sum,p)=>sum+p.memory.workingSetSize,0));
    const metrics={cycle,heapMiB:mib(usedSize),workingSetMiB:mib(workingSetKiB*1024),nodes,jsEventListeners};
    console.log('STABILITY sample',JSON.stringify(metrics));
    samples.push(metrics);
  }
  try{
    for(let i=0;i<36;i++){
      const type=i%2?'movie':'live';
      const id=(i%4<2)?(i%2?'128':'10'):(i%2?'118':'11');
      await page.locator('#mediaNavToggle').click({timeout:10000});
      await page.locator('#mediaNavPanel [data-view='+type+']').click();
      const play=page.locator('.catalog-shell[data-type='+type+'] [data-action="card-play"][data-id="'+id+'"]').first();
      await play.waitFor({state:'attached',timeout:12000});
      const tick=Date.now();
      await play.evaluate(el=>el.click());
      await page.waitForFunction(()=>{
        const v=document.querySelector('#video');
        return !document.querySelector('#playerModal').classList.contains('hidden')&&v.videoWidth>0&&v.currentTime>.1&&!v.paused;
      },null,{timeout:20000});
      latencies.push(Date.now()-tick);
      if(type==='movie'){
        await page.evaluate(()=>{document.querySelector('#video').currentTime=1;});
        await page.waitForFunction(()=>{const v=document.querySelector('#video');return !v.seeking&&v.currentTime>=1&&v.currentTime<4;},null,{timeout:10000});
      }
      const position=await page.locator('#video').evaluate(v=>v.currentTime);
      await page.waitForTimeout(5500);
      const advanced=await page.locator('#video').evaluate(v=>v.currentTime);
      assert.ok(advanced>position+2,'Playback stalled on cycle '+(i+1)+' id '+id);
      await page.locator('#watchBack').evaluate(el=>el.click());
      await page.waitForFunction(()=>{
        const v=document.querySelector('#video');
        return document.querySelector('#playerModal').classList.contains('hidden')&&v.paused&&!v.getAttribute('src');
      },null,{timeout:6000});
      if((i+1)%6===0)await sample(i+1);
    }
    latencies.sort((a,b)=>a-b);
    const growth=samples.at(-1).heapMiB-samples[0].heapMiB;
    console.log('STABILITY complete',JSON.stringify({cycles:latencies.length,elapsedSeconds:Math.round((Date.now()-start)/1000),medianStartMs:(latencies[17]+latencies[18])/2,p95StartMs:latencies[34],heapDeltaMiB:Math.round(growth*10)/10}));
    assert.ok(growth<64,'Unexpected retained renderer heap growth');
  }finally{await session.detach();}
}
