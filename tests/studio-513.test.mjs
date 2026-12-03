import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {groupSeasonCards,seasonParts} from '../public/shared/series-seasons.js';
import {seriesFamily} from '../desktop/series-family.mjs';
import {localMeaning} from '../public/shared/multilingual.js';
import {identities} from '../desktop/title-identity.mjs';
import {storySearch} from '../desktop/story-search.mjs';
import {createOfflineLibrary} from '../desktop/offline-library.mjs';
import {accountView,editable,readAccount} from '../desktop/subscriptions.mjs';
import {realtimeOffer} from '../desktop/realtime-voice.mjs';
import {conversation} from '../public/shared/conversation.js';
import {followUp} from '../public/shared/voice-search.js';
import {voiceOptions} from '../desktop/voice-cloud.mjs';
import {catalogRatings,aggregate} from '../desktop/catalog-ratings.mjs';
import {createRatingsService} from '../desktop/ratings.mjs';
import {transferMedia} from '../desktop/media-range.mjs';
import {seekCache} from '../desktop/seek-cache.mjs';
import {browserReceiver,classicAirPlay} from '../desktop/tv-receivers.mjs';
async function temp(t, closeResources) {
 const path = await mkdtemp(join(tmpdir(), 'azure-513-'));
 t.after(async () => {
  try {
   await closeResources?.();
  } finally {
   await rm(path, {force: true, recursive: true});
  }
 });
 return path;
}
async function api(t,handler){const s=createServer((q,r)=>Promise.resolve(handler(q,r)).catch(()=>r.destroy()));await new Promise(ok=>s.listen(0,'127.0.0.1',ok));t.after(()=>new Promise(ok=>{s.closeAllConnections();s.close(ok);}));return 'http://127.0.0.1:'+s.address().port;}
test('actor, title and topic requests from different scripts yield identical nonempty ordered catalog cards',async t=>{
 let index;
 const dir=await temp(t,()=>index?.close()),rows=[{id:'1',name:'النوم في العسل',cast:'Adel Emam'},{id:'2',name:'الإرهاب والكباب',cast:'عادل إمام'},{id:'3',name:'7 Dogs'},{id:'4',name:'Quest',genre:'outer space',plot:'Astronauts explore space together.'},{id:'5',name:'Unrelated',plot:'A comedy directed by حسن الإمام.'}];
 index=storySearch({file:join(dir,'index'),profiles:()=>[{id:'p'}],catalog:async(_,type)=>type==='movie'?rows:[],describe:async()=>null,model:{encode:async items=>items.map(()=>Float32Array.from([0,0])),close:async()=>{}}});await index.warm();
 for(const [queries,ids] of [[['عادل إمام','Adel Emam','هاتلي فيلم لعادل إمام'],['1','2']],[['7 Dogs','7 دوجز','٧ دوجز'],['3']],[['الفضاء','space','宇宙'],['4']]]){
  for(const q of queries){assert.ok(localMeaning(q));assert.deepEqual((await index.search(q)).rows.map(r=>r.id),ids,q);}
 }
});
test('a new actor resolves through verified credits and the translated alias is reused offline',async()=>{
 let calls=0;const claim=id=>({mainsnak:{datavalue:{value:{id}}}});
 const resolver=identities({fetchImpl:async u=>{calls++;return Response.json(u.includes('wbsearchentities')?{search:[{id:'Q101',label:'مثال فني'}]}:{entities:{Q101:{id:'Q101',labels:{ar:{value:'مثال فني'},de:{value:'Maria Beispiel'}},claims:{P31:[claim('Q5')],P106:[claim('Q33999')]}}}});}});
 const a=await resolver.resolve('مثال فني');assert.equal(a.mode,'actor');const prior=calls;assert.equal((await resolver.resolve('Maria Beispiel')).id,a.id);assert.equal(calls,prior);
});
test('alternate Lord of the Rings season labels and provider IDs join across categories without including a spinoff or conflicting series',async()=>{
 const list=['The Lord of the Rings: The Rings of Power [US] S01','The Rings of Power | Season II','سيد الخواتم حلقات القوة الموسم الثالث','The War of the Rohirrim S01'].map((name,i)=>({name,id:String(i+1),categoryId:String(i),profile:'p'}));
 const cards=groupSeasonCards(list);assert.equal(cards.length,2);assert.deepEqual(cards[0].seasonVariants.map(x=>x.seasonNumber),[1,2,3]);assert.deepEqual(seasonParts('Show 第三季'),{name:'Show',number:3});assert.equal(seasonParts('Show S03E01').number,3);
 const info=await seriesFamily({},'3',async()=>list,async(_,type,{series_id})=>({episodes:{'01':[{id:'ep'+series_id,season:'01',episode_num:1}]}}));assert.deepEqual(Object.keys(info.episodes),['1','2','3']);assert.equal(info.episodes['3'][0].sourceSeriesId,'3');
 assert.equal(groupSeasonCards([{id:'1',name:'A S01',imdb:'tt1111111'},{id:'2',name:'Other title S02',imdb:'tt1111111'},{id:'3',name:'A S01',imdb:'tt2222222'}]).length,2);
});
test('file and linked-folder imports respect current folder; bulk moves are atomic and removing cards leaves originals intact',async t=>{
 const dir=await temp(t),lib=createOfflineLibrary(join(dir,'data')),f=await lib.manage({action:'folder',name:'أفلام'});const paths=['one.mp4','two.mp4'].map(x=>join(dir,x));await Promise.all(paths.map(x=>writeFile(x,'video')));
 await lib.addFiles(paths,'local',f);let rows=await lib.list();assert.ok(rows.every(r=>r.folder===f));const ids=rows.map(r=>r.id);await assert.rejects(lib.manage({action:'move-many',ids:[...ids,'missing'],folder:''}));
 assert.ok((await lib.list()).every(r=>r.folder===f));await lib.manage({action:'move-many',ids,folder:''});assert.ok((await lib.list()).every(r=>r.folder===''));
 await lib.manage({action:'remove-many',ids});assert.equal((await lib.list()).length,0);assert.equal(await readFile(paths[0],'utf8'),'video');
});
test('expiry uses local calendar dates, records provider status, preserves settings, alerts once in the 15-day window',()=>{
 const info=readAccount({user_info:{exp_date:'2026-12-20',active_cons:'1',max_connections:'3',status:'Active'}}),p={accountInfo:info,...editable({notes:'سنوي',reminder:true})};
 assert.equal(info.max,3);for(const [date,days,due] of [['2026-12-04',16,false],['2026-12-05',15,true],['2026-12-20',0,true],['2026-12-21',-1,false]]){const v=accountView(p,new Date(date+'T12:00:00'));assert.equal(v.days,days);assert.equal(v.due,due);}
 assert.equal(accountView({...p,remindedFor:info.expires},new Date('2026-12-10T12:00:00')).due,false);assert.equal(editable({renewalDate:'2027-12-20'},p).notes,'سنوي');assert.throws(()=>editable({renewalDate:'2027-02-30'},p));
});
test('continuous voice offers encrypted-server credentials separately from search and directly negotiates audio and a catalog tool',async()=>{
 const args=voiceOptions({resource:'egypt',key:'azure_test_key',enabled:true},{mode:'realtime',realtimeKey:'sk-local-integration-example'});assert.equal(args.key,'azure_test_key');assert.equal(voiceOptions(args,{remove:'realtime'}).key,args.key);
 const sdp='v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n';let received;
 assert.equal(await realtimeOffer(args.realtimeKey,sdp,'ar',new AbortController().signal,async(url,s)=>{assert.equal(url,'https://api.openai.com/v1/realtime/calls');assert.equal(s.body.get('sdp'),sdp);received=JSON.parse(await s.body.get('session').text());return new Response(sdp);}),sdp);
 assert.deepEqual(received.output_modalities,['audio']);assert.equal(received.audio.input.transcription,undefined);assert.equal(received.tools[0].name,'search_media');assert.match(received.instructions,/Egyptian Arabic/);
});
test('conversation waits for the spoken turn to finish, deduplicates tool calls, displays matching cards and stops audio on close',async t=>{
 let channel,peer;const sent=[],queries=[];
 class TestPeer{
   constructor(){peer=this;}
   createDataChannel(){channel={readyState:'open',send:msg=>sent.push(JSON.parse(msg)),close:()=>{channel.readyState='closed';}};return channel;}
   addTrack(track){assert.equal(track.kind,'audio');}
   async createOffer(){return {type:'offer',sdp:'v=0\r\nm=audio 9'};}
   async setLocalDescription(s){this.localDescription=s;}
   async setRemoteDescription(s){assert.equal(s.type,'answer');channel.onopen();}
   close(){this.closed=true;}
 }
 const a=globalThis.Audio,p=globalThis.RTCPeerConnection;
 globalThis.Audio=class{pause(){}};globalThis.RTCPeerConnection=TestPeer;t.after(()=>{if(a)globalThis.Audio=a;else delete globalThis.Audio;if(p)globalThis.RTCPeerConnection=p;else delete globalThis.RTCPeerConnection;});
 const call=conversation({getAudioTracks:()=>[{kind:'audio'}]},{offer:async()=> 'v=0',search:async(q,exclude)=>{queries.push([q,exclude]);return [{title:'7 Dogs',available:true}];},note:()=>{},end:()=>{}});await call.start();
 const event=body=>channel.onmessage({data:JSON.stringify(body)});await event({type:'response.created'});
 const query={type:'response.function_call_arguments.done',call_id:'1',name:'search_media',arguments:JSON.stringify({query:'٧ دوجز',exclude:[]})};
 await event(query);await event(query);assert.deepEqual(queries,[['٧ دوجز',[]]]);assert.equal(sent.length,1);assert.equal(JSON.parse(sent[0].item.output).results[0].title,'7 Dogs');
 await event({type:'response.done'});assert.equal(sent[1].type,'response.create');call.close();assert.equal(channel.readyState,'closed');assert.equal(peer.closed,true);
});
test('spoken corrections replace the actor, refinements keep context, and a request for more excludes previous suggestions',()=>{
 assert.deepEqual(followUp('عادل إمام','قصدي أحمد حلمي'),{query:'أحمد حلمي',more:false});
 assert.equal(followUp('فيلم فضاء','بس يكون كوميدي').query,'فيلم فضاء بس يكون كوميدي');assert.deepEqual(followUp('space','other suggestions'),{query:'space',more:true});
});
test('published scores accept one TMDb vote, empty scores stay empty, IMDb import is atomic and coverage persists',async t=>{
 let db;
 const dir=await temp(t,()=>db?.close());const html=r=>'<script type="application/ld+json">'+JSON.stringify({'@type':'Movie',aggregateRating:r})+'</script>';assert.equal(aggregate(html({ratingValue:7,bestRating:10,ratingCount:0})),null);assert.equal(aggregate(html({ratingValue:4,bestRating:5,ratingCount:2})).rating,8);
 const service=createRatingsService({tmdbKey:'a'.repeat(32),fetchImpl:async u=>{assert.ok(u.includes('api_key='));return Response.json({id:2,vote_count:1,vote_average:6.9});}});assert.equal((await service.lookup({title:'فيلم قديم',tmdb:'2'})).sources[0].rating,6.9);
 let invalid=false;const opts={file:join(dir,'r.sqlite'),identity:{resolve:async()=>null},byId:async()=>({}),lookup:async()=>({}),fetchImpl:async()=>new Response(gzipSync(invalid?'wrong\n':'tconst\taverageRating\tnumVotes\ntt1111111\t7.6\t19\n'))};
 db=catalogRatings(opts);db.seed('p','movie',[{name:'فيلم قديم',imdb:'tt1111111'},{name:'عنوان بلا تصويت'}]);assert.equal((await db.importIMDb()).count,1);invalid=true;await assert.rejects(db.importIMDb());assert.equal((await db.score({title:'فيلم قديم',type:'movie'}))[0].votes,19);
 assert.deepEqual(await db.score({title:'عنوان بلا تصويت',type:'movie'}),[]);assert.deepEqual({...db.status()},{total:2,checked:2,rated:1});
});
test('range proxy returns requested bytes, suffix, HEAD and unsatisfiable status for a server ignoring Range',async t=>{
 const data=Buffer.from('0123456789abcdef');const url=await api(t,(req,res)=>transferMedia(req,res,new Response(data,{headers:{'content-length':String(data.length)}}),{}));
 for(const [r,want] of [['bytes=5-7','567'],['bytes=-3','def'],['bytes=0-0','0'],['bytes=12-','cdef']]){const res=await fetch(url,{headers:{range:r}});assert.equal(res.status,206);assert.equal(await res.text(),want);}
 const head=await fetch(url,{method:'HEAD',headers:{range:'bytes=4-8'}});assert.equal(head.headers.get('content-length'),'5');assert.equal(await head.text(),'');assert.equal((await fetch(url,{headers:{range:'bytes=77-'}})).status,416);
});
test('seeks made backwards and forwards reuse one single upstream download even when provider returns full file',async t=>{
 let cache;
 const dir=await temp(t,()=>cache?.close()),data=Buffer.from('abcdefghijklmnopqrst');cache=seekCache({directory:dir});let requests=0;
 const url=await api(t,async(q,r)=>{if(await cache.serve('movie',q,r))return;requests++;await cache.attach('movie',new Response(data,{headers:{'content-length':String(data.length)}}),new AbortController());await cache.serve('movie',q,r);});
 for(const [range,want] of [['bytes=10-14','klmno'],['bytes=2-6','cdefg'],['bytes=17-','rst']])assert.equal(await (await fetch(url,{headers:{range}})).text(),want);assert.equal(requests,1);
});
test('chunked origin without Content-Length supplies middle and suffix seeks',async t=>{
 let cache;
 const dir=await temp(t,()=>cache?.close()),data=Buffer.from('movie-without-size');cache=seekCache({directory:dir});
 const url=await api(t,async(q,r)=>{if(await cache.serve('movie',q,r))return;await cache.attach('movie',new Response(data),new AbortController());await cache.serve('movie',q,r);});
 assert.equal(await(await fetch(url,{headers:{range:'bytes=6-12'}})).text(),data.subarray(6,13).toString());assert.equal(await(await fetch(url,{headers:{range:'bytes=-4'}})).text(),'size');
});
test('AirPlay URL and normalized start position are sent to the selected receiver and errors are reported',async()=>{
 const calls=[];const out=await classicAirPlay({ip:'127.0.0.1',port:7000},{url:'http://127.0.0.1/video',position:30,duration:120},async(u,o)=>{calls.push([u,o.body]);return new Response(null);});await out.stop();assert.equal(calls[0][1],'Content-Location: http://127.0.0.1/video\r\nStart-Position: 0.25\r\n\r\n');assert.match(calls[1][0],/\/stop$/);
 await assert.rejects(classicAirPlay({ip:'127.0.0.1',port:7000},{url:'http://127.0.0.1/video'},async()=>new Response(null,{status:403})),/PIN/);
});
test('TV browser shares only after pairing and reports playback after receiver confirmation',async t=>{
 let opened=0,closed=0;const screen=await browserReceiver({local:'127.0.0.1',mask:'255.0.0.0'},{url:'http://127.0.0.1/private',mime:'video/mp4'},{relay:async d=>{opened++;assert.equal(d.ip,'127.0.0.1');return {url:'http://127.0.0.1/public-ticket',close:()=>closed++};}});
 t.after(()=>screen.stop());const {url,code}=screen.info();assert.doesNotMatch(await (await fetch(url)).text(),/private|public-ticket/);
 const pair=val=>fetch(url+'/pair',{method:'POST',redirect:'manual',body:new URLSearchParams({code:val})});assert.equal((await pair('123')).status,403);assert.equal(opened,0);
 const r=await pair(code);assert.equal(r.status,303);const page=new URL(r.headers.get('location'),url);assert.match(await (await fetch(page)).text(),/public-ticket/);assert.equal(screen.info().playing,false);await fetch(new URL('ready',page),{method:'POST'});assert.equal(screen.info().playing,true);assert.equal(opened,1);
});
