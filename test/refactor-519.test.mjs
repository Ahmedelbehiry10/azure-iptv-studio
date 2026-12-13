import test from 'node:test';
import assert from 'node:assert/strict';
import {probeSource,bestSource,measureCandidates} from '../public/shared/source-probes.js';
import {fetchRepair} from '../public/shared/library-repair.js';

test('rank responsive sources by selected policy without mutating the queue',()=>{
 const rows=[{name:'HD',probe:{ok:true,ms:10}},{name:'2160p',probe:{ok:true,ms:80}},{name:'4K',probe:{ok:false,ms:1}}];
 assert.equal(bestSource(rows,'fast').name,'HD');
 assert.equal(bestSource(rows,'quality').name,'2160p');
 assert.equal(bestSource(rows.slice(2),'quality'),null);
 assert.equal(rows[0].name,'HD');
});
test('only source coordinates and episode numbers leave the client',async()=>{
 const request=async(url,opts)=>{assert.equal(url,'/api/library/probe');return JSON.parse(opts.body);};
 const row={profile:'p',id:'8',type:'series',url:'private',password:'hidden'};
 assert.deepEqual(await probeSource(request,row,{season:2,episode_num:4}),{profile:'p',id:'8',type:'series',ext:'mp4',season:2,episode:4});
});
test('manual retry bypasses cached failure but reuses good measurements',async()=>{
 let count=0;
 const rows=[{probeUntil:10,probe:{ok:false}},{probeUntil:10,probe:{ok:true,ms:50}}];
 const options={now:()=>1,active:()=>true,request:async()=>{count++;return {ok:true,ms:5};}};
 assert.equal(await measureCandidates(rows,options),rows[1]);
 assert.equal(count,0);
 assert.equal(await measureCandidates(rows,{...options,manual:true}),rows[0]);
 assert.equal(count,1);
});
test('source measurement caps concurrency and discards obsolete playback results',async()=>{
 let active=true,calls=0;
 const result=await measureCandidates([{}, {}, {}, {}],{active:()=>active,request:async()=>{calls++;await Promise.resolve();active=false;return {ok:true,ms:7};}});
 assert.equal(result,null);assert.equal(calls,2);
});
const row={owner:'a',type:'movie',item:{id:'1',name:'Title'},work:{name:'Title'}};
test('repair respects existing fields and selects the localized plot',async()=>{
 const result=await fetchRepair({...row,missing:['نبذة','صورة']},{lang:'ar'},{
 makeUrl:path=>path,historyArt:()=> 'https://example.org/poster?token=123',
 request:async path=>path==='/api/story'?{story:{plot:'النبذة الكاملة'}}:{average:8,plot:'A longer English version'}});
 assert.deepEqual(result,{plot:'النبذة الكاملة'});
});
test('repair succeeds with one provider and does not overwrite manual story',async()=>{
 const result=await fetchRepair({...row,missing:['تقييم']},{lang:'ar'},{
 makeUrl:path=>path,request:async path=>{if(path==='/api/info')throw Error();return {average:8,sources:[{name:'IMDb'}]};}});
 assert.deepEqual(result,{rating:8,ratingCredit:'IMDb'});
});