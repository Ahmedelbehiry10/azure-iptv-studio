import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {storySearch} from '../desktop/story-search.mjs';
import {webDiscovery} from '../desktop/web-discovery.mjs';
import {driveLibrary} from '../desktop/drive-library.mjs';
import {cloudVoice,voiceOptions} from '../desktop/voice-cloud.mjs';
import {discoveryIntent} from '../public/shared/discovery-intent.js';
import {localQueryPlanner} from '../desktop/query-planner.mjs';

test('Egyptian requests resolve full performing credits, including a credit in a synopsis; a director or unrelated story cannot appear',async t=>{
 const root=await mkdtemp(join(tmpdir(),'azure-search-')),data=[
 {id:'1',name:'النوم في العسل',cast:'Adel Emam',year:1996},
 {id:'2',name:'رسالة إلى الوالي',plot:'فيلم مصري من بطولة يسرا، عادل إمام، ومن إخراج نادر جلال.',year:1998},
 {id:'3',name:'ظلموني الناس',cast:'شادية',plot:'قصة مختلفة من إخراج حسن الإمام.'},
 {id:'4',name:'A foreign story',plot:'A family travels to an island and discovers its history.'}];
 const idx=storySearch({file:join(root,'i.sqlite'),profiles:()=>[{id:'account'}],catalog:async(p,k)=>k==='movie'?data:[],describe:async()=>null,model:{encode:async rows=>rows.map(()=>Float32Array.from([1,0])),close:async()=>{}}});
 t.after(async()=>{await idx.close();await rm(root,{recursive:true,force:true});});await idx.warm();
 for(const q of ['هاتلي فيلم لعادل إمام','عادل امام','رشح لي أفلام من بطولة عادل إمام']){
   const found=await idx.search(q);assert.equal(found.actor,true);assert.deepEqual(found.rows.map(x=>x.id).sort(),['1','2']);
 }
 assert.equal(discoveryIntent('هاتلي فيلم لعادل إمام').text,'عادل امام');
 const web=webDiscovery({fetchImpl:async()=>{throw Error('offline');},matchTitles:w=>idx.matchTitles(w)});
 const out=await web('هاتلي فيلم لعادل إمام');assert.equal(out.actor,true);assert.equal(out.rows.filter(x=>x.remote).length,1);
 assert.ok(out.rows.every(w=>w.matchedCast==='عادل إمام'&&w.source.startsWith('https://elcinema.com/')));
});

test('an online person lookup uses only acting credits, separates movie/series and caches repeated requests',async()=>{
 const req=[];const web=webDiscovery({token:()=> 'test-bearer',fetchImpl:async value=>{
  const u=new URL(value);req.push(u.pathname);
  if(u.pathname==='/3/search/person')return Response.json({results:[{id:11,name:'منى زكي',known_for_department:'Acting'}]});
  if(u.pathname.endsWith('/combined_credits'))return Response.json({cast:[{id:21,title:'عمل تمثيلي',media_type:'movie'},{id:22,name:'مسلسل تجريبي',media_type:'tv'}],crew:[{id:25,title:'عمل إخراجي',media_type:'movie'}]});
  return Response.json({search:[]});
 }});
 const q='هاتلي فيلم لمنى زكي';assert.deepEqual((await web(q)).rows.map(w=>w.name),['عمل تمثيلي']);
 await web(q);assert.equal(req.filter(x=>x.endsWith('/combined_credits')).length,1);
});

test('web plot discovery keeps screen works and asks the semantic ranker to compare their content',async()=>{
 let encoded=false;const fetchImpl=async input=>{
   const u=new URL(input);if(u.searchParams.get('generator')==='search')return Response.json({query:{pages:[{pageid:5,title:'مدار بعيد (فيلم)',extract:'رواد فضاء يبحثون عن عالم جديد.',pageprops:{wikibase_item:'Q15'}},{pageid:6,title:'رحلات فضائية',extract:'تاريخ الرحلات',pageprops:{wikibase_item:'Q16'}}]}});if(u.searchParams.get('action')==='wbgetentities')return Response.json({entities:{Q15:{claims:{P31:[{mainsnak:{datavalue:{value:{id:'Q11424'}}}}]},labels:{ar:{value:'مدار بعيد'}}},Q16:{claims:{}}}});return Response.json({search:[]});
 };
 const out=await webDiscovery({fetchImpl,rankWorks:async(q,rows)=>{assert.match(q,/فضاء/);encoded=true;return rows;}})('رشحلي فيلم عن رواد فضاء يبحثون عن كوكب جديد');
 assert.ok(encoded);assert.deepEqual(out.rows.map(w=>w.name),['مدار بعيد']);assert.equal(out.rows[0].source,'https://ar.wikipedia.org/?curid=5');
});
test('optional model interprets a question but produces no unverified works',async()=>{
 const planner=localQueryPlanner({fetchImpl:async(u,o)=>u.endsWith('tags')?Response.json({models:[{name:'qwen-instruct',size:1}]}):Response.json({message:{content:JSON.stringify({actor:'',type:'movie',ar:'السفر عبر الزمن',en:'time travel',fabricatedTitle:'ignored'})}})});
 assert.deepEqual(await planner('رشحلي فيلم'),{actor:'',type:'movie',ar:'السفر عبر الزمن',en:'time travel'});
});
test('Drive read and write grants stay independent even when account metadata is unavailable',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'azure-drive-'));t.after(()=>rm(dir,{recursive:true,force:true}));const calls=[];
 const run=async(_exe,args)=>{const scope=args[args.indexOf('scope')+1];await writeFile(args.at(-1),'[azureMedia]\nscope = '+scope+'\ntoken = '+JSON.stringify({access_token:scope,refresh_token:'mock',expiry:'2099-01-01T00:00:00Z'}));};
 const drive=driveLibrary(dir,{run,fetchImpl:async(value,opts)=>{const u=new URL(value);calls.push([u.pathname,opts.headers.Authorization]);return u.pathname.endsWith('about')?new Response('',{status:403}):Response.json({files:[]});}});
 await drive.connect(()=>{});await drive.connect(()=>{},true);assert.equal(await drive.canUpload(),true);await drive.list();assert.equal(calls.at(-1)[1],'Bearer drive.readonly');assert.ok(calls.some(x=>x[1]==='Bearer drive.file'));
 assert.match(await readFile(join(dir,'google-drive.conf'),'utf8'),/scope = drive\.readonly/);await drive.disconnect();assert.equal(await drive.canUpload(),false);
});
test('Egyptian and English cloud speech requests use the selected locale and a fixed provider endpoint',async()=>{
 const cfg=voiceOptions({},{resource:'studio-test',key:'fake-key-123',enabled:true});assert.throws(()=>voiceOptions(cfg,{resource:'elsewhere.invalid'}));const wave=Buffer.alloc(64);wave.write('RIFF');wave.write('WAVE',8);
 for(const [language,locale] of [['ar','ar-EG'],['en','en-US']]){
  const words=await cloudVoice(cfg,wave,language,new AbortController().signal,async(u,o)=>{assert.equal(new URL(u).hostname,'studio-test.cognitiveservices.azure.com');assert.equal(new URL(u).searchParams.get('language'),locale);assert.equal(o.headers['Ocp-Apim-Subscription-Key'],cfg.key);return Response.json({RecognitionStatus:'Success',DisplayText:'ok'});});assert.equal(words,'ok');
 }
});

