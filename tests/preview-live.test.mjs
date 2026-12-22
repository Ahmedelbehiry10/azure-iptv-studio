import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const src=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const part=(start,end)=>src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)));
function clock(){
 const timers=new Map();
 return {timers,setTimeout(fn,ms){timers.set(fn,ms);return fn},clearTimeout(fn){timers.delete(fn)}};
}
function preview(downloads=new Map()){
 const c=clock(),events={},created=[],calls=[];
 const document={addEventListener(k,f){events[k]=f},createElement(k){
   created.push(k);return {setAttribute(){},style:{setProperty(){}},classList:{add(){}},pause(){},removeAttribute(){},load(){},remove(){},async play(){}};
 }};
 const ctx={...c,document,window:document,$:()=>document,AbortController,MutationObserver:class{observe(){} disconnect(){}},
   settings:{motionPreview:true,animations:true},matchMedia:()=>({matches:false}),app:{view:'home'},localDownloads:downloads,
   makeUrl:x=>x,request:async (url,opts)=>{calls.push({url,opts});return {}}};
 vm.runInNewContext(part('const previewCache','function homeWorkCard'),ctx);
 function hover(textContent='plot'){
   const box={dataset:{name:'A',kind:'movie'},textContent,append(){},isConnected:true};
   const card=new EventTarget();
   Object.assign(card,{isConnected:true,contains:()=>false,matches:()=>true,querySelector:()=>box});
   events.pointerover({type:'pointerover',pointerType:'mouse',target:{closest:()=>card}});
   return ()=>card.dispatchEvent(new Event('pointerleave'));
 }
 return {...c,created,hover,calls};
}
test('fast pointer movement creates no video or pending timers',()=>{
 const p=preview();
 for(let i=0;i<100;i++)p.hover()();
 assert.equal(p.created.length,0);
 assert.equal(p.timers.size,0);
});
test('deliberate hover creates one video after delay and releases it on exit',async()=>{
 const p=preview(),exit=p.hover();
 await [...p.timers.keys()][0]();
 assert.deepEqual(p.created,['video','span']);exit();assert.equal(p.timers.size,0);
});
test('no preview is opened beside a running download',async()=>{
 const p=preview(new Map([['a',{id:'a',status:'downloading'}]]));p.hover();
 await [...p.timers.keys()][0]();assert.deepEqual(p.created,[]);
});
test('leaving a card cancels story lookup before fallback',async()=>{
 const p=preview(),exit=p.hover('');
 const task=[...p.timers].find(([,ms])=>ms===350)[0]();
 exit();await task;
 assert.equal(p.calls.length,1);
 assert.ok(p.calls[0].opts.signal.aborted);
});
function live(){
 const c=clock(),deleted=[],attached=[],opens=[],selected={type:'live'},app={currentPlayback:selected};
 const ctx={...c,selected,app,AbortController,type:'live',liveRequest:signal=>new Promise((resolve,reject)=>opens.push({resolve,reject,signal})),
 request:async url=>deleted.push(url),attach:url=>attached.push(url),$:()=>({paused:false,currentTime:2}),performance};
 vm.runInNewContext(part('function releaseLive(', 'async function recoverLive(')+part('async function connect(){','  selected.connectLive=connect;')+part('function monitorLive()', 'for(const ev of'),ctx);
 return {...ctx,deleted,attached,opens};
}
test('late live session is closed when casting starts and ends during open',async()=>{
 const l=live(),first=l.connect();
 l.selected.casting=true;await l.releaseLive(l.selected);l.selected.casting=false;
 assert.ok(l.opens[0].signal.aborted);
 const second=l.connect();l.opens[1].resolve({key:'b',url:'new'});await second;
 l.opens[0].resolve({key:'a',url:'old'});await first;
 assert.deepEqual(l.attached,['new']);assert.deepEqual(l.deleted,['/api/live/a']);
 assert.equal(l.selected.liveKey,'b');
});
test('channel switch disposes previous response',async()=>{
 const l=live(),first=l.connect();l.app.currentPlayback={};
 l.opens[0].resolve({key:'a',url:'old'});await first;
 assert.deepEqual(l.attached,[]);assert.deepEqual(l.deleted,['/api/live/a']);
});
test('repeated waiting at same position does not postpone stall deadline',()=>{
 const l=live();l.monitorLive();const first=l.selected.stallTimer;
 l.monitorLive();assert.equal(l.selected.stallTimer,first);
 l.releaseLive(l.selected);assert.equal(l.timers.size,0);
});
test('late live failure cannot restart the new session',async()=>{
 const l=live(),first=l.connect();await l.releaseLive(l.selected);
 const second=l.connect();l.opens[1].resolve({key:'b',url:'new'});await second;
 l.opens[0].reject(Error('old timeout'));await first;
 assert.deepEqual(l.attached,['new']);assert.equal(l.selected.liveKey,'b');
});
test('current connection errors still reach recovery',async()=>{
 const l=live(),first=l.connect();l.opens[0].reject(Error('unavailable'));
 await assert.rejects(first,/unavailable/);
});
test('scroll batches by shelf and skips detached nodes',()=>{
 const frames=[],rendered=[];
 const ctx={requestAnimationFrame:f=>frames.push(f),refreshShelf:s=>rendered.push(s)};
 vm.runInNewContext(part('const pendingShelves=',"$('#mainView').addEventListener('scroll'"),ctx);
 const a={isConnected:true},b={isConnected:true};
 for(let i=0;i<60;i++)ctx.scheduleShelfRefresh(a);
 ctx.scheduleShelfRefresh(b);b.isConnected=false;
 assert.equal(frames.length,2);
 frames.splice(0).forEach(f=>f());
 assert.deepEqual(rendered,[a]);
 ctx.scheduleShelfRefresh(a);assert.equal(frames.length,1);
});
test('poster, history, unified and search thumbnails use async decoding',()=>{
 const images=src.match(/<img [^>]*loading="lazy"[^>]*>/g);
 assert.ok(images.length>=5);
 for(const img of images)assert.match(img,/decoding="async"/);
});
