import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,access} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {providerAddress,playlistAddress,xtreamBase} from '../desktop/provider-address.mjs';
import {localizedStories,rtScore,wikiPlot} from '../desktop/localized-story.mjs';
import {detailStory,detailScores} from '../public/shared/story-view.js';
import {storySearch} from '../desktop/story-search.mjs';
import {discoveryIntent} from '../public/shared/discovery-intent.js';
import {transcribeVoice} from '../desktop/voice-search.mjs';
import {createRatingsService} from '../desktop/ratings.mjs';
const identity=x=>x;
test('normalize saved panel, stream redirect, relative M3U and per-channel headers',()=>{
  assert.equal(xtreamBase('iptv.example:8090/panel/get.php?username=test&password=test'),'http://iptv.example:8090/panel');
  assert.equal(providerAddress('https://edge.example:8090:8090/cdn?token=a%2Bb','https://iptv.example'),'https://edge.example:8090/cdn?token=a%2Bb');
  assert.deepEqual(playlistAddress('../ch/14.m3u8|User-Agent=Test%2F1&Referer=https%3A%2F%2Fedge.example%2F','https://feed.example/folder/file.m3u'),{url:'https://feed.example/ch/14.m3u8',referer:'https://edge.example/',userAgent:'Test/1'});
  assert.throws(()=>providerAddress('https://edge.example:8090:8080/'));
});
test('Tomatometer uses the critic score including zero and rejects absent reviews',async()=>{
  const html=c=>'<script id="media-scorecard-json" type="application/json">'+JSON.stringify({criticsScore:c,audienceScore:{scorePercent:99}})+'</script>';
  assert.equal(rtScore(html({reviewCount:8,scorePercent:'0%'}),'https://example.com').display,'0%');
  assert.equal(rtScore(html({reviewCount:0,scorePercent:'98%'}),''),null);
  assert.equal(detailScores(null,{rt:null},identity),'');
  assert.match(detailScores({sources:[{name:'IMDb',rating:7.9}]},{rt:{display:'91%'}},identity),/IMDb.*7\.9.*Rotten Tomatoes.*91%/);
  const service=createRatingsService({omdbKey:'unit',fetchImpl:async()=>Response.json({Response:'True',Title:'Example',Year:'2000',Ratings:[{Source:'Rotten Tomatoes',Value:'0%'}]})});
  assert.equal((await service.lookup({title:'Example',year:'2000',type:'movie'})).sources[0].display,'0%');
});
test('selected-language complete plot uses verified entity and cites article; foreign-only story is labelled',async()=>{
  const title='Blue Planet',paragraph=('تنطلق المركبة بحثًا عن موطن جديد وتواجه صعوبات في الرحلة. ').repeat(11);
  const property=v=>[{mainsnak:{datavalue:{value:v}}}];
  const client=localizedStories({fetchImpl:async u=>{const a=new URL(u).searchParams.get('action');
    if(a==='wbsearchentities')return Response.json({search:[{id:'Q10',label:title}]});
    if(a==='wbgetentities')return Response.json({entities:{Q10:{claims:{P31:property({id:'Q11424'}),P577:property({time:'+2001-01-01'})},labels:{en:{value:title}},sitelinks:{arwiki:{title:'الكوكب الأزرق'}}}}});
    return Response.json({query:{pages:[{extract:'مقدمة قصيرة\n== القصة ==\n'+paragraph+'\n== مراجع ==\nother'}]}});
  }});
  const story=await client.story({title,type:'movie',year:'2001',lang:'ar'});
  assert.equal(story.lang,'ar');assert.ok(story.plot.length>500);assert.match(story.url,/ar.wikipedia/);assert.equal(wikiPlot('Intro\n== Plot ==\nPart.\n== Cast ==\nPeople'),'Part.');
  const markup=detailStory({provider:'A short English description.',detail:{story},lang:'ar',label:identity,escape:identity});
  assert.ok(markup.includes(story.plot));assert.ok(!markup.includes('<details'));assert.ok(!markup.includes('A short English'));
  assert.match(detailStory({provider:'The captain leaves his home.',detail:{},lang:'ar',label:identity,escape:identity}),/عرض النبذة بلغتها الأصلية/);
});
test('Arabic plot recommendation identifies an English movie with the actual bundled model and isolates profiles',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'azure-story-'));let active=[{id:'a'}],idx;
  t.after(async()=>{await idx?.close();await rm(dir,{recursive:true,force:true,maxRetries:3});});
  idx=storySearch({file:join(dir,'stories.sqlite'),profiles:()=>active,catalog:async(_p,type)=>type==='movie'?[{name:'First',id:'1',plot:'Astronauts search for a distant habitable planet to save humanity from a dying Earth.'},{name:'Second',id:'2',plot:'An Italian chef opens a restaurant and makes pasta with his daughter.'}]:[],describe:async()=>null});
  const q='رشحلي فيلم بيحكي عن رواد فضاء بيدوروا على كوكب جديد لإنقاذ البشرية';assert.equal(discoveryIntent(q).type,'movie');
  await idx.warm();let result;
  for(let i=0;i<70;i++){result=await idx.search(q);if(result.ready===2)break;await new Promise(r=>setTimeout(r,180));}
  assert.ok(result.modelAvailable);assert.equal(result.ready,2);assert.equal(result.rows[0].id,'1');assert.equal(result.recommend,true);
  active=[];assert.deepEqual((await idx.search(q)).rows,[]);
});
test('voice accepts only bounded audio, passes the requested language, and clears temporary recordings',async()=>{
  const data=Buffer.alloc(48);data.write('RIFF');data.write('WAVE',8);let outputDir,observed;
  const word=await transcribeVoice(data,'ar',{folder:tmpdir(),ffmpeg:'fixture',run:async(exe,args)=>{
    if(!args.includes('-otxt'))return;observed=args[args.indexOf('-l')+1];outputDir=args.at(-1);await writeFile(outputDir+'.txt','  رشحلي فيلم عن الفضاء  ');
  }});
  assert.equal(observed,'ar');assert.equal(word,'رشحلي فيلم عن الفضاء');await assert.rejects(access(outputDir+'.txt'));
  await assert.rejects(transcribeVoice(Buffer.alloc(50),'en'),/voice-audio/);
});
