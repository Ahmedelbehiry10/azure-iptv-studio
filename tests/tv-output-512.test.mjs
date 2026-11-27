import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {EventEmitter} from 'node:events';
import {tvRelay,tvOutput} from '../desktop/tv-output.mjs';
import {playCast,playDLNA,castPacket,unpackCast,castAnswers} from '../desktop/tv-protocol.mjs';

test('a selected TV receives HLS, encryption-key and ranged segment responses without provider URLs or application cookies',async t=>{
 const origin='http://127.0.0.1:3998',source={url:origin+'/api/live/0123/index.m3u8',mime:'application/vnd.apple.mpegurl',headers:{Cookie:'mock-local-session'}};
 const relay=await tvRelay({ip:'127.0.0.1',local:'127.0.0.1'},source,{fetchImpl:async(value,{headers})=>{
  const u=new URL(value);assert.equal(u.origin,origin);assert.equal(headers.Cookie,'mock-local-session');if(u.pathname.endsWith('.m3u8'))return new Response('#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="/api/proxy?u=secret-key"\n/api/proxy?u=secret-video\n',{headers:{'Content-Type':source.mime}});
  assert.equal(u.pathname,'/api/proxy');return new Response(headers.Range?'BCD':'ABCDE',{status:headers.Range?206:200,headers:{'content-type':'video/mp2t',...(headers.Range?{'content-range':'bytes 1-3/5'}:{})}});
 }});t.after(()=>relay.close());const manifest=await (await fetch(relay.url)).text();assert.doesNotMatch(manifest,/secret|mock-local|\/api\//);const segment=manifest.split('\n').find(s=>s.startsWith('http:')),r=await fetch(segment,{headers:{Range:'bytes=1-3'}});assert.equal(r.status,206);assert.equal(await r.text(),'BCD');assert.equal(r.headers.get('content-range'),'bytes 1-3/5');assert.equal((await fetch(new URL('/api/status',relay.url))).status,404);
});
test('DLNA renderer receives the exact media URI and Play / Stop in order',async t=>{
 const calls=[];const server=http.createServer(async(req,res)=>{let text='';for await(const data of req)text+=data;calls.push([req.headers.soapaction,text]);res.writeHead(200).end('<response/>');});await new Promise(ok=>server.listen(0,'127.0.0.1',ok));t.after(()=>new Promise(done=>server.close(done)));
 const output=await playDLNA({service:'urn:schemas-upnp-org:service:AVTransport:1',control:'http://127.0.0.1:'+server.address().port+'/control'},{url:'http://192.168.1.4/watch/fixture',mime:'video/mp4',title:'A & B'});await output.stop();assert.deepEqual(calls.map(c=>c[0].split('#')[1].replace('"','')),['SetAVTransportURI','Play','Stop']);assert.match(calls[0][1],/watch\/fixture/);
});
test('Cast sends a LOAD to the launched receiver and only reports success after the receiver acknowledges playback',async()=>{
 const writes=[],s=new EventEmitter();s.destroy=()=>{s.destroyed=true;};s.end=()=>{};
 const peer=(from,ns,body)=>queueMicrotask(()=>s.emit('data',castPacket(from,'local',ns,body)));
 s.write=b=>{const packet=unpackCast(b.subarray(4)),v=packet.body;writes.push(v);if(v.type==='LAUNCH')peer('receiver-0',packet.ns,{type:'RECEIVER_STATUS',status:{applications:[{appId:'CC1AD845',transportId:'media-app'}]}});
   if(v.type==='LOAD')peer('media-app',packet.ns,{type:'MEDIA_STATUS',status:[{mediaSessionId:9,playerState:'PLAYING'}]});};
 const dest=await playCast({ip:'127.0.0.1',port:8009},{url:'http://192.168.1.1/watch/random',position:17,title:'Film',mime:'video/mp4'},{connect:()=>{queueMicrotask(()=>s.emit('secureConnect'));return s;}});
 assert.equal(writes.find(v=>v.type==='LOAD').currentTime,17);await dest.stop();assert.equal(writes.at(-1).mediaSessionId,9);assert.equal(writes.at(-1).type,'STOP');
});
test('mDNS extracts the advertised Google Cast service port and friendly name',()=>{
 const name=Buffer.concat(['Living','_googlecast','_tcp','local'].flatMap(s=>[Buffer.from([s.length]),Buffer.from(s)]).concat([Buffer.from([0])]));
 const record=(type,data)=>{const b=Buffer.alloc(10);b.writeUInt16BE(type);b.writeUInt16BE(1,2);b.writeUInt16BE(data.length,8);return Buffer.concat([name,b,data]);};
 const hdr=Buffer.alloc(12);hdr[2]=128;hdr.writeUInt16BE(2,6);const srv=Buffer.from([0,0,0,0,31,73,0]),txt=Buffer.from('fn=Living Room');const results=castAnswers(Buffer.concat([hdr,record(33,srv),record(16,Buffer.concat([Buffer.from([txt.length]),txt]))]));
 assert.equal(results[0].port,8009);assert.equal(results[1].name,'Living Room');
});
test('failed receiver setup releases the media and relay',async()=>{
 const freed=[];const output=tvOutput({discover:async()=>[{name:'Fixture',type:'DLNA'}],sourceFor:async()=>({close:()=>freed.push('source')}),relay:async()=>({close:()=>freed.push('relay')}),dlna:async()=>{throw Error('declined');}});
 const [d]=await output.list();await assert.rejects(output.start(d.id,{}),/declined/);assert.deepEqual(freed,['relay','source']);assert.equal(output.status().device,'');
});

