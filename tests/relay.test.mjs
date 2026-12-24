import {test} from 'node:test';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {relay} from '../relay/server.mjs';
test('single upload, gated fan-out, revocation, bounded replay and expiry',async t=>{
 let now=1;
 const secret=randomBytes(32).toString('hex'),s=relay(secret,()=>now);
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));
 t.after(()=>s.close());
 const base='http://127.0.0.1:'+s.address().port;
 const req=(path,token,data={},extra={})=>fetch(base+'/'+path,{method:'POST',headers:{Authorization:'Bearer '+token,...extra},body:Buffer.isBuffer(data)?data:JSON.stringify(data)});
 const json=async(...args)=>{const response=await req(...args);assert.equal(response.status,200);return response.json()};
 const code=async(expected,...args)=>assert.equal((await req(...args)).status,expected);
 await code(403,'create','invalid');
 const {owner,invite}=await json('create',secret);
 await code(409,'create',secret);
 const join=async()=> (await json('join',invite,{name:'guest'})).id;
 const a=await join(),b=await join(),c=await join(),d=await join();
 for(let i=0;i<30;i++)await json('leave',await join()); // no limit on viewers
 const crowd=[];for(let i=0;i<30;i++)crowd.push(await join());for(const g of crowd)await json('leave',g);
 await code(403,'stop',a);
 await code(403,'approve',b,{id:b});
 await code(204,'read',a);
 await json('approve',owner,{id:a});
 await json('approve',owner,{id:b});
 const upload=(generation,seq,bytes)=>req('part',owner,bytes,{'X-Sequence':String(seq),'X-Generation':String(generation)});
 assert.equal((await upload(1,0,Buffer.from('stale'))).status,409);
 const media=process.env.PARTY_SAMPLE?await readFile(process.env.PARTY_SAMPLE):randomBytes(800000);
 const out=[[],[]];
 for(let i=0;i<25;i++){
  const part=media.subarray(Math.floor(media.length*i/25),Math.floor(media.length*(i+1)/25));
  assert.equal((await upload(2,i,part)).status,200);
  for(const [index,token] of [a,b].entries()){
   const res=await req('read',token,{generation:2,seq:i});
   assert.equal(res.status,200);
   out[index].push(Buffer.from(await res.arrayBuffer()));
  }
 }
 for(const [i,parts] of out.entries()){
  const result=Buffer.concat(parts);
  assert.ok(result.equals(media));
  if(process.env.PARTY_OUTPUT)await writeFile(process.env.PARTY_OUTPUT+i+'.webm',result);
 }
 await code(204,'read',c,{generation:2,seq:24});
 await code(409,'read',b,{generation:2,seq:0});
 assert.equal((await upload(2,27,Buffer.from('bad'))).status,409);
 await json('remove',owner,{id:b});await code(403,'read',b,{generation:2,seq:24});
 await json('approve',owner,{id:c});await code(204,'read',c,{generation:2,seq:24});
 assert.equal((await upload(3,0,Buffer.from('new'))).status,200);
 assert.equal((await json('read',c)).generation,3);
 await json('leave',d);
 await json('stop',owner);await code(410,'read',a);await code(410,'join',invite);
 const next=await json('create',secret);
 await code(403,'join',invite);
 now+=31000;await code(410,'poll',next.owner);
});

test('host relay adapter sends one stream, restarts on admission and stops after last removal',async t=>{
 const {onlineParty}=await import('../public/party/online.js');
 const secret=randomBytes(32).toString('hex'),s=relay(secret);
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+s.address().port,original=globalThis.fetch;
 const recorders=[];
 class Recorder{
  static isTypeSupported(){return true}
  start(){this.state='recording';recorders.push(this)}
  stop(){this.state='inactive'}
 }
 const prev={window:globalThis.window,MediaRecorder:globalThis.MediaRecorder,fetch:original};
 t.after(()=>{Object.assign(globalThis,prev);s.close()});
 globalThis.window={MediaRecorder:Recorder};globalThis.MediaRecorder=Recorder;
 let uploads=0;
 globalThis.fetch=(url,init)=>{
  if(url.endsWith('/part'))uploads++;
  return original(url.replace('https://example.test',base),init);
 };
 const pre=await original(base+'/create',{method:'OPTIONS',headers:{Origin:'http://127.0.0.1:4173'}});
 assert.equal(pre.headers.get('access-control-allow-origin'),'http://127.0.0.1:4173');
 const guest=async(path,token,body={})=>original(base+'/'+path,{method:'POST',headers:{Authorization:'Bearer '+token},body:JSON.stringify(body)});
 const stream={getAudioTracks:()=>[{}]};
 assert.throws(()=>onlineParty('http://example.test',secret,()=>stream));
 const failures=[];
 const adapter=onlineParty('https://example.test',secret,()=>stream,msg=>failures.push(msg));
 const {owner,url}=await adapter.api('create');
 const join=async()=> (await (await guest('join',new URL(url).hash.slice(1))).json()).id;
 const a=await join(),b=await join();
 await adapter.approve(a);await adapter.approve(b);
 assert.equal(recorders[0].state,'inactive');
 recorders[1].ondataavailable({data:new Blob(['sample'])});
 for(let i=0;i<40;i++){
  if((await guest('read',a)).status===200)break;
  await new Promise(resolve=>setTimeout(resolve,10));
 }
 for(const id of [a,b]){
  const res=await guest('read',id,{generation:2,seq:0});
  assert.equal(await res.text(),'sample');
  await adapter.api('remove',owner,{id});
 }
 assert.equal(uploads,1);
 await adapter.api('poll',owner);
 assert.equal(recorders[1].state,'inactive');
 await adapter.api('stop',owner);
 assert.deepEqual(failures,[]);
});
