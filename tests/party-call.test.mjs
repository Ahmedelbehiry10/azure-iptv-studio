import {test} from 'node:test';
import assert from 'node:assert/strict';
import https from 'node:https';
import {X509Certificate} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createParty} from '../desktop/party.mjs';
import {selfSigned} from '../desktop/self-cert.mjs';
import {socialRoom} from '../public/party/social.js';
import {floorOf,loudOf} from '../public/party/voice.js';
const call=(origin,body)=>new Promise((ok,no)=>{const q=https.request(origin+'/signal',{method:'POST',rejectUnauthorized:false,headers:{origin,'Content-Type':'application/json'}},r=>{let t='';r.on('data',d=>t+=d);r.on('end',()=>ok({status:r.statusCode,...JSON.parse(t||'{}')}))});q.on('error',no);q.end(JSON.stringify(body))});
test('the certificate of the room names its address and signs itself',()=>{
 const x=new X509Certificate(selfSigned('192.168.1.7').cert);
 assert.equal(x.checkIP('192.168.1.7'),'192.168.1.7');assert.equal(x.checkIP('192.168.1.8'),undefined);assert.ok(x.verify(x.publicKey));assert.equal(x.ca,false);
});
test('a guest keeps the seat on the secure page and calls the host from it',async t=>{
 const r=await createParty('127.0.0.1',selfSigned('127.0.0.1'));t.after(()=>r.handle({token:r.owner,action:'stop'}));
 const {origin,hash}=new URL(r.url),plain=async body=>{const q=await fetch(origin+'/signal',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:q.status,...await q.json()}};
 const {id,secure}=await plain({token:hash.slice(1),action:'join',name:'A'});assert.match(secure,/^https:\/\/127\.0\.0\.1:\d+$/);
 assert.equal((await plain({token:id,action:'voice',sdp:'offer'})).status,403,'not before the host lets the guest in');
 r.handle({token:r.owner,action:'social',data:{op:'admit',id}});
 await plain({token:id,action:'moving'});assert.equal((await call(secure,{token:id,action:'resume'})).status,200);
 assert.equal((await call(secure,{token:'x',action:'resume'})).status,403);
 const {n}=await call(secure,{token:id,action:'voice',sdp:'offer'});
 let [m]=r.handle({token:r.owner,action:'poll'}).members;assert.deepEqual(m.voice,{n,sdp:'offer'});assert.equal(m.epoch,1);
 r.handle({token:r.owner,action:'voiceAnswer',id,n:n+1,sdp:'late'});assert.equal((await call(secure,{token:id,action:'voice'})).answer,undefined);
 r.handle({token:r.owner,action:'voiceAnswer',id,n,sdp:'answer'});assert.equal((await call(secure,{token:id,action:'voice'})).answer,'answer');
 await call(secure,{token:id,action:'voice',data:{off:true}});[m]=r.handle({token:r.owner,action:'poll'}).members;assert.equal(m.voice,undefined);
});
test('only the host says who is in the call and who speaks',()=>{
 const a={name:'A'},guests=new Map([['a',a]]);let time=100;const s=socialRoom(guests,()=>time);s.admit(a);
 s.act({op:'call',inside:[0,1],talking:[1]},a);assert.deepEqual(s.view().inside,[]);
 s.act({op:'call',inside:[0,1],talking:[1]});assert.deepEqual(s.view(a).inside,[0,1]);assert.deepEqual(s.view(a).speaking,[1]);
 time+=4000;assert.deepEqual(s.view().inside,[]);
});
test('the gate keeps breath back, lets speech through, and follows the slider',()=>{
 let Gate;runInNewContext(readFileSync(new URL('../public/party/gate.js',import.meta.url),'utf8'),{AudioWorkletProcessor:class{constructor(){this.port={postMessage(){}}}},registerProcessor:(_,c)=>Gate=c,sampleRate:48000});
 const run=(sensitivity,volume)=>{const g=new Gate();g.port.onmessage({data:floorOf(sensitivity)});let sum=0;for(let i=0;i<300;i++){const input=Float32Array.from({length:128},(_,j)=>volume*Math.sin((i*128+j)*0.05)),out=new Float32Array(128);g.process([[input]],[[out]]);if(i>100)for(const x of out)sum+=x*x;}return Math.sqrt(sum/(199*128));};
 assert.equal(run(55,0.004),0);assert.ok(run(55,0.1)>0.06);assert.ok(run(100,0.004)>0.002);assert.equal(run(0,0.05),0);
 assert.ok(floorOf(0)>floorOf(50)&&floorOf(50)>floorOf(100));
});
test('without a limit the microphone keeps nothing back, and only a voice counts as speaking',()=>{
 let Gate;runInNewContext(readFileSync(new URL('../public/party/gate.js',import.meta.url),'utf8'),{AudioWorkletProcessor:class{constructor(){this.port={postMessage(){}}}},registerProcessor:(_,c)=>Gate=c,sampleRate:48000});
 const g=new Gate();g.port.onmessage({data:0});let sum=0;for(let i=0;i<300;i++){const input=Float32Array.from({length:128},(_,j)=>0.002*Math.sin((i*128+j)*0.05)),out=new Float32Array(128);g.process([[input]],[[out]]);if(i>100)for(const x of out)sum+=x*x;}
 assert.ok(Math.sqrt(sum/(199*128))>0.0013);
 assert.ok(loudOf(new Int16Array(3200).fill(100))<0.012&&loudOf(new Int16Array(3200).fill(1500))>0.012);
 const a={name:'A'},b={name:'B'},s=socialRoom(new Map([['a',a],['b',b]]),()=>0),block=n=>({op:'voice',blocks:[Buffer.from(new Int16Array(3200).fill(n).buffer).toString('base64')]});s.admit(a);s.admit(b);
 s.act(block(100),a);assert.deepEqual(s.view(b).speaking,[]);assert.equal(s.act({op:'voice'},b).frames.length,1);
 s.act(block(1500),a);assert.deepEqual(s.view(b).speaking,[1]);
});
