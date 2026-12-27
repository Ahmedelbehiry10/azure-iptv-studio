import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {EventEmitter} from 'node:events';
import {Readable} from 'node:stream';
import {tvOutput,tvRelay} from '../desktop/tv-output.mjs';
import {playCast,playDLNA,castPacket,unpackCast} from '../desktop/tv-protocol.mjs';
import {browserReceiver,shiftCues} from '../desktop/tv-receivers.mjs';
import {convertArgs} from '../desktop/tv-convert.mjs';
import {placeNow} from '../public/shared/tv-remote.js';

/** A renderer that behaves like a television: states, places, sound and refusals. */
async function television(t,{refuse=()=>0,gives=()=>false}={}){
  const tv={state:'NO_MEDIA_PRESENT',at:0,volume:20,mute:0,calls:[],mime:''};
  const server=http.createServer(async(q,r)=>{let b='';for await(const c of q)b+=c;const name=q.headers.soapaction.split('#')[1].replace('"',''),field=n=>new RegExp('<'+n+'>([^<]*)').exec(b)?.[1];tv.calls.push(name);
    const J=x=>r.writeHead(200).end('<r>'+x+'</r>'),time=s=>new Date(s*1000).toISOString().slice(11,19);
    if(name==='SetAVTransportURI'){tv.mime=/http-get:\*:([^:]+):/.exec(b)[1];const code=refuse(tv.mime);if(code)return r.writeHead(500).end('<errorCode>'+code+'</errorCode>');tv.url=field('CurrentURI');tv.state='STOPPED';tv.at=0;}
    else if(name==='Play'){tv.state='PLAYING';void fetch(tv.url).then(x=>x.body?.cancel()).catch(()=>{});if(gives(tv.mime))setTimeout(()=>{tv.state='STOPPED';},5);}
    else if(name==='Pause')tv.state='PAUSED_PLAYBACK';else if(name==='Stop')tv.state='STOPPED';
    else if(name==='Seek'){const [h,m,s]=field('Target').split(':').map(Number);tv.at=h*3600+m*60+s;}
    else if(name==='SetVolume')tv.volume=Number(field('DesiredVolume'));else if(name==='SetMute')tv.mute=Number(field('DesiredMute'));
    else if(name==='GetTransportInfo')return J('<CurrentTransportState>'+tv.state+'</CurrentTransportState>');
    else if(name==='GetPositionInfo')return J('<TrackDuration>01:00:00</TrackDuration><RelTime>'+time(tv.at)+'</RelTime>');
    else if(name==='GetVolume')return J('<CurrentVolume>'+tv.volume+'</CurrentVolume>');else if(name==='GetMute')return J('<CurrentMute>'+tv.mute+'</CurrentMute>');J('');});
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));t.after(()=>{server.closeAllConnections();server.close();});
  const control='http://127.0.0.1:'+server.address().port+'/';tv.device={type:'DLNA',name:'TV',ip:'127.0.0.1',local:'127.0.0.1',deviceId:'uuid:1',control,service:'urn:schemas-upnp-org:service:AVTransport:1',render:{control,service:'urn:schemas-upnp-org:service:RenderingControl:1'}};return tv;
}
const settle=ms=>new Promise(ok=>setTimeout(ok,ms));
function setup(tv,more={}){
  const freed=[],made=[];let kept=null;
  const output=tvOutput({discover:async()=>[tv.device],interfaces:()=>[],checkEvery:5,confirmTimeout:1000,relay:(d,s,o)=>tvRelay(d,s,{...o,fetchImpl:async()=>new Response('film')}),
    sourceFor:async()=>({url:'http://127.0.0.1:1/api/external/a',mime:'video/x-matroska',live:false,close:()=>freed.push('source')}),
    convert:async(s,o)=>{made.push(o);return {url:s.url,mime:'video/mp2t',converted:true,offset:o.position,close(){freed.push('made');},open(){return {stream:Readable.from(['film']),close(){}};}};},
    memory:{read:async()=>kept,write:async v=>{kept=structuredClone(v);}},...more});
  return {output,freed,made,kept:()=>kept};
}
test('a DLNA television is moved to the place that was reached, then paused, moved, made louder and followed',async t=>{
  const tv=await television(t),{output,freed}=setup(tv),[d]=await output.list();const r=await output.start(d.id,{position:600,duration:3600,title:'Film'});
  assert.deepEqual([r.device,r.converted],['TV',false]);assert.ok(['seek','pause','volume','mute'].every(a=>r.can.includes(a)));
  let s=await output.live();assert.equal(tv.at,600);assert.equal(s.now.phase,'playing');assert.equal(s.now.position,600);assert.equal(s.now.duration,3600);assert.equal(s.now.volume,20);
  s=await output.control('pause');assert.equal(s.now.phase,'paused');await output.control('seek',1200);assert.equal(tv.at,1200);await output.control('volume',300);assert.equal(tv.volume,100);await output.control('mute',true);assert.equal(tv.mute,1);
  await assert.rejects(output.control('format',1));await assert.rejects(output.control('seek','x'));
  tv.at=3595;await settle(710);await output.live();tv.state='STOPPED';tv.at=0;await settle(710);s=await output.live();assert.equal(s.now.phase,'ended');assert.equal(output.status().device,'');assert.ok(freed.includes('source'));
});
test('stopped early from its own remote is not the end of the film, and the place is kept',async t=>{
  const tv=await television(t),{output}=setup(tv),[d]=await output.list();await output.start(d.id,{duration:3600});tv.at=900;await settle(710);await output.live();tv.state='STOPPED';tv.at=0;await settle(710);
  const s=await output.live();assert.deepEqual([s.now.phase,s.now.position],['stopped',900]);
});
for(const [how,options] of [['refuses the format',{refuse:m=>m==='video/x-matroska'?714:0}],['takes it and gives up quietly',{gives:m=>m==='video/x-matroska'}]])test('a television that '+how+' gets the film converted, and moving in it makes it again from there',async t=>{
  const tv=await television(t,options),{output,made,freed}=setup(tv),[d]=await output.list();
  // The stand-in converter gives an empty film: the television only has to ask for it.
  const r=await output.start(d.id,{position:300,duration:3600});assert.equal(r.converted,true);assert.equal(tv.mime,'video/mp2t');assert.deepEqual(made[0],{position:300,format:'ts'});assert.ok(!tv.calls.slice(tv.calls.lastIndexOf('SetAVTransportURI')).includes('Seek'));
  tv.at=10;await settle(710);let s=await output.live();assert.equal(s.now.position,310);await output.control('seek',2000);assert.equal(made[1].position,2000);assert.ok(freed.includes('made')&&!freed.includes('source'));
  tv.at=5;await settle(710);s=await output.live();assert.equal(s.now.position,2005);assert.equal(s.now.duration,3600);await output.stop();assert.ok(freed.includes('source'));
});
test('another refusal is told as it is, without converting',async t=>{const tv=await television(t,{refuse:()=>501}),{output,made,freed}=setup(tv),[d]=await output.list();await assert.rejects(output.start(d.id,{}),/HTTP 500/);assert.equal(made.length,0);assert.ok(freed.includes('source'));});
test('names stay with the television, and one that was used shows at once',async t=>{
  const tv=await television(t),a=setup(tv),[d]=await a.output.list();await a.output.rename(d.id,' غرفة المعيشة <b> ');await a.output.start(d.id,{});await a.output.stop();await settle(5);assert.doesNotMatch(JSON.stringify(a.kept()),/127\.0\.0\.1:1\/|film/);
  const b=setup(tv,{memory:{read:async()=>a.kept(),write:async()=>{}}}),[k]=await b.output.known();assert.deepEqual([k.id,k.name,k.saved,k.last],[d.id,'غرفة المعيشة b',true,true]);assert.equal((await b.output.start(k.id,{})).device,'غرفة المعيشة b');await b.output.stop();
  const c=setup(tv,{discover:async()=>[],memory:{read:async()=>a.kept(),write:async()=>{}}}),[gone]=await c.output.known();await assert.rejects(c.output.start(gone.id,{}),/غير ظاهر/);
});
test('Google Cast is followed and controlled, and says when the film ended',async()=>{
  const writes=[],s=new EventEmitter();s.destroy=()=>{s.destroyed=true;};s.end=()=>{};const peer=(from,ns,body)=>queueMicrotask(()=>s.emit('data',castPacket(from,'l',ns,body)));let state='PLAYING',at=50,extra={};
  s.write=b=>{const p=unpackCast(b.subarray(4)),v=p.body;writes.push(v);const media=()=>peer('app',p.ns,{type:'MEDIA_STATUS',status:[{mediaSessionId:9,playerState:state,currentTime:at,media:{duration:100},...extra}]});
    if(v.type==='LAUNCH')peer('receiver-0',p.ns,{type:'RECEIVER_STATUS',status:{volume:{level:.4,muted:false},applications:[{appId:'CC1AD845',transportId:'app'}]}});if(v.type==='LOAD'||v.type==='GET_STATUS'&&/media$/.test(p.ns))media();if(v.type==='PAUSE'){state='PAUSED';media();}};
  const tv=await playCast({},{url:'http://x/',mime:'video/mp4',title:'F',tracks:[{trackId:1}]},{connect:()=>{queueMicrotask(()=>s.emit('secureConnect'));return s;}});
  assert.deepEqual(writes.find(v=>v.type==='LOAD').activeTrackIds,[1]);let now=await tv.state();assert.deepEqual([now.phase,Math.round(now.position),now.duration,now.volume],['playing',50,100,40]);
  await tv.control('volume',70);assert.deepEqual(writes.at(-1).volume,{level:.7});await tv.control('seek',80);assert.equal(writes.at(-1).currentTime,80);await tv.control('captions',false);assert.deepEqual(writes.at(-1).activeTrackIds,[]);
  await tv.control('pause');await settle(5);assert.equal((await tv.state()).phase,'paused');state='IDLE';extra={idleReason:'FINISHED'};await tv.state();await settle(5);assert.equal((await tv.state()).phase,'ended');await tv.stop();await assert.rejects(tv.control('play'));
});
test('the browser of a television takes orders, asks for another form once, and changes film without a new code',async t=>{
  const relays=[],again=[];const tv=await browserReceiver({local:'127.0.0.1',mask:'255.0.0.0'},{url:'http://127.0.0.1/a',mime:'video/mp4'},{duration:100,subtitle:'WEBVTT\n\n00:20.000 --> 00:22.000\nhi',relay:async(d,s)=>{const r={url:'http://127.0.0.1/t'+relays.length,text:w=>'http://127.0.0.1/w'+w.length,close(){r.closed=true;}};relays.push(r);return r;},again:async at=>{again.push(at);return {url:'b',mime:'video/mp4',converted:true,offset:at,close(){}};}});
  t.after(()=>tv.stop());const {url,code}=tv.info();await assert.rejects(tv.control('play'));const r=await fetch(url+'/pair',{method:'POST',redirect:'manual',body:new URLSearchParams({code})}),page=new URL(r.headers.get('location'),url);
  const say=async o=>(await fetch(new URL('state',page),{method:'POST',body:new URLSearchParams(o)})).json();assert.match(await(await fetch(new URL('page.js',page))).text(),/setInterval\(report/);
  await tv.control('pause');await tv.control('seek',30);await tv.control('mute',true);assert.deepEqual(await say({p:12,d:100,v:50}),[{pause:1},{seek:30},{mute:1}]);assert.equal((await tv.state()).position,12);
  await say({p:15,error:1});await settle(20);const [o]=await say({p:15,error:1});assert.equal(again[0],15);assert.equal(o.load,'http://127.0.0.1/t1');assert.ok(relays[0].closed);await say({p:2,v:50});let s=await tv.state();assert.deepEqual([s.position,s.duration],[17,100]);
  await tv.control('seek',60);assert.equal(again[1],60);await tv.change({url:'c',mime:'application/vnd.apple.mpegurl'},{position:5});const orders=await say({p:0});assert.deepEqual([orders.at(-1).at,orders.at(-1).list],[5,true]);assert.equal(tv.info().playing,true);
});
test('subtitles follow a film that starts in the middle; the place moves between two answers only while it plays',()=>{
  const v=shiftCues('WEBVTT\n\n00:05.000 --> 00:07.000\nold\n\n1\n01:00:10.000 --> 01:00:12.500 line:80%\nnew',3600);assert.doesNotMatch(v,/old/);assert.match(v,/00:00:10\.000 --> 00:00:12\.500 line:80%\nnew/);
  assert.equal(placeNow({phase:'playing',position:10,duration:100},0,2000),12);assert.equal(placeNow({phase:'paused',position:10},0,2000),10);assert.equal(placeNow({phase:'playing',position:99.5,duration:100},0,3000),100);
});
test('a picture that already fits is not made again; HEVC and 4K are',()=>{
  const args=(codec,height,o={})=>convertArgs({url:'u',streams:[{codec_type:'video',codec_name:codec,pix_fmt:'yuv420p',height},{codec_type:'audio',codec_name:'ac3'}],...o}).join(' ');
  assert.match(args('h264',1080),/-c:v copy -c:a aac/);assert.match(args('h264',2160),/libx264/);assert.match(args('hevc',1080,{format:'ts',position:90}),/-ss 90 -i u .*libx264.*-f mpegts/);
});
