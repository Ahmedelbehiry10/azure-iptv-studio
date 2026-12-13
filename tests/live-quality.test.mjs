import test from 'node:test';
import assert from 'node:assert/strict';
import {channelOptions,liveLabel,lowerChannel,fragmentSample,downgradeAllowed} from '../public/shared/live-quality.js';
const list=['HQ 4M','H265 HD 2M','MINI 512K','SD 2M','PURE 4/8M','LOW 1M'].map((q,i)=>({id:i+1,categoryId:'a',name:'Sports 1 '+q}));
test('group by full channel identity and choose a strictly lower advertised rate',()=>{
 const rows=channelOptions([...list,{...list[1],id:9,name:'Sports 11 HD 2M'},{...list[2],id:10,categoryId:'b'}],1);
 assert.equal(rows.length,6);
 assert.equal(lowerChannel(rows,1).item.id,4);
 assert.equal(lowerChannel(rows,2).item.id,6);
 assert.equal(lowerChannel(rows,5).max,2000);
 assert.equal(lowerChannel(rows,3),null);
 assert.equal(liveLabel('Sports 1 HD'),null);
 assert.equal(liveLabel('MBC 1'),null);
 assert.equal(liveLabel('رياضة 1 H.265 FHD 4M').family,'رياضة 1');
});
test('conflicting EPG identifiers never group',()=>{
 assert.equal(channelOptions(list.map(x=>({...x,epgId:String(x.id)})),1).length,1);
});
test('buffer adapts only to distinct main segments and recovers after four fast loads',()=>{
 const s={},sample=(sn,end,type='main')=>fragmentSample(s,{sn,type,duration:5,stats:{loading:{start:0,end}}});
 const p={enabled:true,played:true,singleLevel:true,waitingMs:1700,buffer:.2};
 sample(1,8680);sample(1,8680);sample(2,7360,'audio');
 assert.equal(s.slow,1);assert.equal(downgradeAllowed(s,p),false);
 sample(2,7360);assert.ok(s.reserve&&downgradeAllowed(s,p));
 for(const change of [{manual:true},{paused:true},{casting:true},{reopening:true},{played:false},{singleLevel:false},{enabled:false},{buffer:2},{waitingMs:200}])
   assert.equal(downgradeAllowed(s,{...p,...change}),false);
 for(let i=3;i<=6;i++)sample(i,2000);
 assert.equal(s.reserve,false);assert.equal(downgradeAllowed(s,p),false);
});
test('separate bitrate categories require the same family and matching declared rates',()=>{
 const items=['HQ 4M','SD 2M','H265 POWER 8M','LOW 1M','MINI 512K'].map((q,i)=>({name:'Arena 1 '+q,id:i+1,categoryId:String(i)}));
 const categories=['Arena HQ 4M','Arena SD 2M','Arena POWER 8M','Region LOW 1M','Arena MINI 1M'].map((name,id)=>({id,name}));
 const rows=channelOptions(items,1,categories);
 assert.deepEqual(rows.map(x=>x.item.id),[3,1,2]);
 assert.equal(lowerChannel(rows,1).label,'SD 2M');
 assert.equal(channelOptions(items,1).length,1);
});
test('slow decoder startup requires two slow samples and eight seconds without playable frames',()=>{
 const s={slow:2},p={played:false,enabled:true,singleLevel:true,decoderStart:true,waitingMs:8050,buffer:0};
 assert.ok(downgradeAllowed(s,p));
 assert.ok(!downgradeAllowed({slow:1},p));
 for(const change of [{manual:true},{paused:true},{casting:true},{decoderStart:false},{waitingMs:7900},{buffer:1}])
   assert.equal(downgradeAllowed(s,{...p,...change}),false);
});
