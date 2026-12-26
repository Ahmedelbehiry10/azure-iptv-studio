import test from 'node:test';
import assert from 'node:assert/strict';
import {readPlan,searchWorks,planInput,emptyPlan,genresOf,planSchema} from '../desktop/smart-search.mjs';
import {aiClient,chooseModel,smallestFirst,chooseGemini,chooseClaude,priceOf,reasonOf} from '../desktop/ai-client.mjs';
import {aiService} from '../desktop/ai-service.mjs';
import {browseWorks} from '../desktop/unified-catalog.mjs';

const g=(name,type='movie',extra={},id=name)=>({key:id,name,type,year:'',sources:[{profile:'p',type,id,name,...extra}]});
const facts={old:{rating:8,story:true,lang:'ar',country:['EG'],year:'1960',genre:'كوميديا, رومانسي',minutes:105},long:{rating:9,story:true,lang:'ar',country:['EG'],year:'1970',genre:'كوميدي',minutes:150},
  us:{rating:7,story:true,lang:'en',country:['US'],year:'1955',genre:'Comedy',minutes:90},new:{rating:6,story:true,lang:'ar',country:['EG'],year:'2015',genre:'Comedy',minutes:100}};
const groups=[g('إشاعة حب','movie',{},'old'),g('فيلم طويل','movie',{},'long'),g('Foreign','movie',{},'us'),g('حديث','movie',{},'new'),g('مجهول','movie',{},'unknown'),g('باب الحارة','series',{},'bab'),g('باب الحارة خلف الكواليس','series',{},'bab2'),g('beIN Sports 1','live',{},'bein')];
const factOf=s=>facts[s.id]||null,run=(plan,extra={})=>searchWorks(groups,readPlan(plan),{factOf,...extra}),ids=rows=>rows.map(r=>r.sources[0].id);

test('every spoken condition holds, and what cannot be checked is set apart',()=>{
  const r=run({type:'movie',genres:['comedy'],countries:['eg'],year_to:1990,minutes_max:119});
  assert.deepEqual(ids(r.rows),['old']);assert.deepEqual(r.rows[0].facts.shared,['comedy']);
  assert.deepEqual(ids(r.unsure),['unknown']);assert.deepEqual(r.unsure[0].facts.unknown,['year','minutes','country','genre']);
  assert.deepEqual(ids(run({type:'movie',without:['comedy']}).rows),['unknown']);
});
test('a named work is found by either spelling, and only the named one is opened',()=>{
  const r=run({action:'open',titles:['Bab Al Hara','باب الحاره'],episode:5});
  assert.deepEqual(ids(r.rows),['bab']);assert.deepEqual(ids(run({titles:['beIN Sports 1','بي ان سبورت 1']}).rows),['bein']);assert.deepEqual(ids(run({titles:['شيء غير موجود']}).rows),[]);
});
test('a person is matched by name and likeness is measured on the story',()=>{
  const cast=s=>s.id==='old'?['عمر الشريف','سعاد حسني']:'';
  assert.deepEqual(ids(run({people:['Omar Sharif','عمر الشريف']},{cast}).rows),['old']);assert.equal(run({people:['عمر الشريف']},{cast}).rows[0].facts.actor,'عمر الشريف');
  const near=new Map([['p|movie|us',.6],['p|movie|new',.1]]);
  assert.equal(ids(run({like:['Inception'],genres:['scifi'],story:'dreams'},{near}).rows)[0],'us');
  assert.equal(ids(run({type:'movie',genres:['comedy'],sort:'newest'}).rows)[0],'new');
});
test('whatever the model writes is reduced to known conditions',()=>{
  const p=readPlan({type:'x',genres:['comedy','hack'],without:['comedy'],countries:['Egypt','eg'],year_from:2000,year_to:1990,rating_min:99,titles:['<b>a</b>',5,null],minutes_max:-4,season:2,extra:'x'});
  assert.deepEqual([p.type,p.genres,p.without,p.countries,p.year_from,p.year_to,p.rating_min,p.minutes_max],['series',['comedy'],[],['EG'],1990,2000,0,0]);assert.ok(!('extra' in p));assert.ok(!p.titles.join().includes('<'));
  assert.ok(emptyPlan(readPlan({})));assert.equal(readPlan(null).action,'find');assert.deepEqual(planSchema.required.sort(),Object.keys(planSchema.properties).sort());
  assert.deepEqual(genresOf('Sci-Fi & Fantasy'),['scifi','fantasy']);assert.deepEqual(genresOf('خيال علمي'),['scifi']);
});
test('the library itself answers through the same grouping as the library page',async()=>{
  const p={id:'p',kind:'xtream',name:'P'},load=async(_,t)=>t==='movie'?[{id:'1',name:'Film HD',genre:'Comedy',duration:'01:30:00'},{id:'2',name:'Film 4K',genre:'Comedy'},{id:'3',name:'Sad',genre:'Drama'}]:[];
  const r=await browseWorks([p],new URLSearchParams('facets=1'),load,async()=>new Map(),(all,o)=>searchWorks(all,readPlan({genres:['comedy'],minutes_max:100}),o));
  assert.equal(r.rows.length+r.unsure.length,1);assert.equal([...r.rows,...r.unsure][0].sources.length,2);
});

const sse=(...events)=>new Response(events.map(e=>'event: '+e.type+'\r\ndata: '+JSON.stringify(e)+'\r\n\r\n').join(''),{headers:{'Content-Type':'text/event-stream'}});
const done=(data,usage={input_tokens:1000,output_tokens:200})=>sse({type:'response.output_text.delta',delta:'x'},{type:'response.completed',response:{output:[{content:[{type:'output_text',text:JSON.stringify(data)}]}],usage}});
const J=(data,status=200)=>new Response(JSON.stringify(data),{status});
test('the newest small model is used and an option that it refuses is left out',async()=>{
  assert.equal(chooseModel(['gpt-6-sol','gpt-5.6-luna','gpt-6-luna','gpt-6.1-terra','gpt-realtime-2.1-mini']),'gpt-6-luna');assert.equal(chooseModel(['gpt-6-luna','gpt-6.1-terra'],'precise'),'gpt-6.1-terra');
  const sent=[];const c=aiClient({fetchImpl:async(url,o)=>{if(url.endsWith('/models'))return J({models:[{slug:'gpt-6-luna',visibility:'list'},{slug:'gpt-9-luna',visibility:'hidden'}]});sent.push(JSON.parse(o.body));return sent.length===1?J({error:{code:'subscription_sharing_unsupported_capability',param:'reasoning.effort'}},400):done({ok:true});}});
  const r=await c.ask({token:async()=>'T',who:'a',instructions:'i',input:[],schema:{}});assert.deepEqual(r.data,{ok:true});assert.equal(r.model,'gpt-6-luna');assert.equal(sent[1].reasoning,undefined);assert.deepEqual([sent[1].store,sent[1].stream],[false,true]);
  for(const k of ['temperature','max_output_tokens','user','metadata','previous_response_id'])assert.ok(!(k in sent[1]));
});
test('on a plan the smallest model that works is used, or the chosen one, and never a larger one',async()=>{
  const all=['gpt-6.3-astra','gpt-6.2-sol','gpt-6.1-terra','gpt-6-luna','gpt-5.6-luna','gpt-image-3'];assert.deepEqual(smallestFirst(all),['gpt-6-luna','gpt-5.6-luna','gpt-6.1-terra','gpt-6.2-sol','gpt-6.3-astra']);
  const make=(ids,bad=[])=>{const used=[],c=aiClient({fetchImpl:async(url,o)=>{if(url.endsWith('/models'))return J({models:ids.map(slug=>({slug,visibility:'list'}))});const {model}=JSON.parse(o.body);used.push(model);return bad.includes(model)?J({error:{code:'model_not_found',param:'model'}},404):done({ok:true});}});return {used,go:model=>c.ask({token:async()=>'T',who:'a',quality:'precise',model,instructions:'',input:[],schema:{}}).then(r=>r.model)};};
  assert.equal(await make(all).go('smallest'),'gpt-6-luna');assert.equal(await make(all).go('gpt-6.2-sol'),'gpt-6.2-sol');
  const a=make(all,['gpt-6-luna']);assert.equal(await a.go('smallest'),'gpt-5.6-luna');assert.equal(await a.go('smallest'),'gpt-5.6-luna');assert.deepEqual(a.used,['gpt-6-luna','gpt-5.6-luna','gpt-5.6-luna']);
  assert.equal(await make(all).go('gpt-6-terra'),'gpt-6-luna');await assert.rejects(make(['gpt-6.3-astra']).go('gpt-6.2-sol'),{reason:'not-eligible'});await assert.rejects(make(['gpt-6.3-astra']).go('smallest'),{reason:'not-eligible'});
  const s=service({ask:async()=>({data:{genres:['comedy']},usage:{input:1,output:1},model:'x'})});await s.s.find('x',null);assert.equal(s.calls[0][1].model,'smallest');await s.s.change({model:'gpt-6.2-sol'});await s.s.change({model:'../x y'});await s.s.find('x',null);assert.equal(s.calls[1][1].model,'gpt-6.2-sol');
  const k=service({ask:async()=>({data:{genres:['comedy']},usage:{input:1,output:1},model:'luna'}),key:'sk-abcdefghijklmnop',options:{source:'key'}});await k.s.find('x',null);assert.equal(k.calls[0][1].model,undefined);
});
test('an answer that breaks off or fails is an error with a plain reason',async()=>{
  const c=reply=>aiClient({fetchImpl:async url=>url.endsWith('/models')?J({data:[{id:'gpt-6-luna'}]}):reply()}).ask({token:async()=>'T',who:'a',instructions:'',input:[],schema:{}});
  await assert.rejects(c(()=>sse({type:'response.output_text.delta',delta:'{"ok":true}'})),{reason:'service'});
  await assert.rejects(c(()=>sse({type:'response.failed',response:{error:{code:'subscription_sharing_usage_limit_exceeded'}}})),{reason:'limit'});
  assert.equal(reasonOf(403,{error:{code:'subscription_sharing_user_not_eligible'}}),'not-eligible');assert.equal(reasonOf(429,{error:{code:'insufficient_quota'}}),'credit');assert.equal(reasonOf(403,{detail:'x'}),'not-eligible');
});

const store=(v=null)=>({read:async()=>v,write:async x=>{v=structuredClone(x);}});
function service({ask,local='',key='',options=null,works,usage=store()}){
  const calls=[],client={ask:async r=>{calls.push(['ask',r]);return ask(r);},askLocal:async()=>{calls.push(['local']);return {data:{genres:['comedy']},usage:{input:0,output:0},model:'qwen'};},localModel:async()=>local,forget(){}};
  return {calls,usage,s:aiService({login:{status:async()=>({email:'a'}),token:async()=>'T'},key:source=>source==='key'?key:'',options:store(options),usage,works,client,search:async plan=>({rows:[plan.genres],unsure:[],total:1})})};
}
const fails=reason=>async()=>{const {AiError}=await import('../desktop/ai-client.mjs');throw new AiError(reason);};
test('a used-up plan falls back to the free model, never to the paid key',async()=>{
  const a=service({ask:fails('limit'),key:'sk-abcdefghijklmnop',local:'qwen'}),r=await a.s.find('كوميدي',null);assert.deepEqual([r.ok,r.source,r.reason],[true,'local','limit']);assert.equal(a.calls.length,2);
  const b=service({ask:fails('limit'),key:'sk-abcdefghijklmnop'});assert.deepEqual(await b.s.find('كوميدي',null),{ok:false,reason:'limit',chosen:'chatgpt'});assert.equal(b.calls.length,1);
  assert.equal((await b.s.status()).keys.key.last,'mnop');
});
test('the monthly limit stops the key before it is passed, and the switch stops everything outside',async()=>{
  const answer=async()=>({data:{genres:['comedy']},usage:{input:1e6,output:1e6},model:'gpt-6-luna'}),a=service({ask:answer,key:'sk-abcdefghijklmnop',options:{source:'key',cap:.5}});
  assert.equal((await a.s.find('x',null)).ok,true);assert.equal((await a.s.status()).spent.cost,priceOf('luna',1e6,1e6));assert.deepEqual(await a.s.find('x',null),{ok:false,reason:'cap',chosen:'key'});assert.equal(a.calls.length,1);
  await a.s.change({external:false,cap:50});assert.deepEqual(await a.s.find('x',null),{ok:false,reason:'off',chosen:'key'});assert.equal(a.calls.length,1);
});
test('only the words and the conditions before them are sent',async()=>{
  const a=service({ask:async()=>({data:{genres:['comedy']},usage:{input:1,output:1},model:'m'})});await a.s.find('أحدث منهم',{q:'كوميدي',plan:{genres:['comedy'],secret:'http://user:pass@host'}});
  const sent=JSON.stringify(a.calls[0][1].input);assert.match(sent,/أحدث منهم/);assert.doesNotMatch(sent,/secret|pass@host/);assert.equal(planInput('a',null).length,1);
});
test('hard titles are sent by name only, up to the agreed number',async()=>{
  const left=Array.from({length:60},(_,i)=>({profile:'sub-1',kind:'movie',id:'id'+i,title:'T'+i,year:'2001'})),said=[];
  const works=()=>({hard:n=>({rows:left.slice(0,n),total:left.length}),suggest:(p,k,id,names)=>{left.splice(left.findIndex(r=>r.id===id),1);said.push([id,names]);return names.length>0;},start(){}});
  const a=service({works,ask:async()=>({data:{works:[{n:1,names:['Real']}]},usage:{input:1,output:1},model:'m'})});assert.equal((await a.s.estimate()).total,60);
  a.s.start(30);while((await a.s.status()).hard.running)await new Promise(r=>setTimeout(r,5));
  assert.equal(said.length,30);assert.deepEqual(said[0],['id0',['Real']]);assert.equal((await a.s.status()).hard.found,2);assert.doesNotMatch(JSON.stringify(a.calls.map(c=>c[1].input)),/sub-1|id0/);
});
test('Gemini is asked in its own form, and a model that takes no thinking level is asked again without it',async()=>{
  assert.equal(chooseGemini(['gemini-2.5-flash-lite','gemini-3.5-flash-lite','gemini-3.6-flash','gemini-3-flash-image']),'gemini-3.5-flash-lite');assert.equal(chooseGemini(['gemini-3.5-flash-lite','gemini-3.6-flash','gemini-4-hydrogen'],'precise'),'gemini-4-hydrogen');
  const sent=[],c=aiClient({fetchImpl:async(url,o)=>{assert.equal(o.headers['x-goog-api-key'],'K');assert.ok(!url.includes('K&')&&!url.includes('key='));if(url.includes('/models?'))return J({models:[{name:'models/gemini-3.5-flash-lite',supportedGenerationMethods:['generateContent']},{name:'models/gemini-9-flash-lite',supportedGenerationMethods:['embedContent']}]});
    sent.push(JSON.parse(o.body));return sent.length===1?J({error:{code:400,message:'thinking level is not supported'}},400):J({candidates:[{finishReason:'STOP',content:{parts:[{text:'{"a":1}'}]}}],usageMetadata:{promptTokenCount:9,candidatesTokenCount:3,thoughtsTokenCount:4}});}});
  const r=await c.askGemini({key:'K',instructions:'i',input:[{role:'user',content:'x'},{role:'assistant',content:'{}'},{role:'user',content:'y'}],schema:{type:'object'}});
  assert.deepEqual([r.data,r.usage,r.model],[{a:1},{input:9,output:7},'gemini-3.5-flash-lite']);assert.deepEqual(sent[1].contents.map(m=>m.role),['user','model','user']);assert.equal(sent[1].generationConfig.thinkingConfig,undefined);
  const bad=(status,error)=>aiClient({fetchImpl:async()=>J({error},status)}).askGemini({key:'K',instructions:'',input:[],schema:{}});
  await assert.rejects(bad(400,{message:'x',details:[{reason:'API_KEY_INVALID'}]}),{reason:'denied'});await assert.rejects(bad(429,{status:'RESOURCE_EXHAUSTED'}),{reason:'limit'});
});
test('Claude is asked in its own form, and an unfinished answer is not used',async()=>{
  assert.equal(chooseClaude(['claude-haiku-4-5-20251001','claude-haiku-5-5','claude-sonnet-5','claude-sonnet-5-6','claude-opus-5-6']),'claude-haiku-5-5');assert.equal(chooseClaude(['claude-haiku-5-5','claude-sonnet-5','claude-sonnet-5-6'],'precise'),'claude-sonnet-5-6');
  let stop='end_turn',sent;const c=aiClient({fetchImpl:async(url,o)=>{assert.equal(o.headers['x-api-key'],'K');if(url.includes('/models?'))return J({data:[{id:'claude-haiku-5-5'}]});sent=JSON.parse(o.body);return J({stop_reason:stop,content:[{type:'thinking',thinking:''},{type:'text',text:'{"a":1}'}],usage:{input_tokens:5,output_tokens:2}});}}),q={key:'K',instructions:'i',input:[{role:'user',content:'x'}],schema:{type:'object'}};
  assert.deepEqual((await c.askClaude(q)).data,{a:1});for(const k of ['temperature','thinking','tool_choice'])assert.ok(!(k in sent));assert.equal(sent.output_config.format.type,'json_schema');
  for(stop of ['refusal','max_tokens','schema_enforcement_failed'])await assert.rejects(c.askClaude(q),{reason:'service'});
  await assert.rejects(aiClient({fetchImpl:async()=>J({error:{type:'invalid_request_error',message:'Your credit balance is too low'}},400)}).askClaude(q),{reason:'credit'});
});
test('Gemini is asked in its own form, and a model that takes no thinking level is asked again without it',async()=>{
  assert.equal(chooseGemini(['gemini-2.5-flash-lite','gemini-3.5-flash-lite','gemini-3.6-flash','gemini-3-flash-image']),'gemini-3.5-flash-lite');assert.equal(chooseGemini(['gemini-3.5-flash-lite','gemini-3.6-flash','gemini-4-hydrogen'],'precise'),'gemini-4-hydrogen');
  const sent=[],c=aiClient({fetchImpl:async(url,o)=>{assert.equal(o.headers['x-goog-api-key'],'K');assert.ok(!url.includes('key='));if(url.includes('/models?'))return J({models:[{name:'models/gemini-3.5-flash-lite',supportedGenerationMethods:['generateContent']},{name:'models/gemini-9-flash-lite',supportedGenerationMethods:['embedContent']}]});
    sent.push(JSON.parse(o.body));return sent.length===1?J({error:{code:400,message:'thinking level is not supported'}},400):J({candidates:[{finishReason:'STOP',content:{parts:[{text:'{"a":1}'}]}}],usageMetadata:{promptTokenCount:9,candidatesTokenCount:3,thoughtsTokenCount:4}});}});
  const r=await c.askGemini({key:'K',instructions:'i',input:[{role:'user',content:'x'},{role:'assistant',content:'{}'},{role:'user',content:'y'}],schema:{type:'object'}});
  assert.deepEqual([r.data,r.usage,r.model],[{a:1},{input:9,output:7},'gemini-3.5-flash-lite']);assert.deepEqual(sent[1].contents.map(m=>m.role),['user','model','user']);assert.equal(sent[1].generationConfig.thinkingConfig,undefined);
  const bad=(status,error)=>aiClient({fetchImpl:async()=>J({error},status)}).askGemini({key:'K',instructions:'',input:[],schema:{}});
  await assert.rejects(bad(400,{message:'x',details:[{reason:'API_KEY_INVALID'}]}),{reason:'denied'});await assert.rejects(bad(429,{status:'RESOURCE_EXHAUSTED'}),{reason:'limit'});
});
test('Claude is asked in its own form, and an unfinished answer is not used',async()=>{
  assert.equal(chooseClaude(['claude-haiku-4-5-20251001','claude-haiku-5-5','claude-sonnet-5','claude-sonnet-5-6','claude-opus-5-6']),'claude-haiku-5-5');assert.equal(chooseClaude(['claude-haiku-5-5','claude-sonnet-5','claude-sonnet-5-6'],'precise'),'claude-sonnet-5-6');
  let stop='end_turn',sent;const c=aiClient({fetchImpl:async(url,o)=>{assert.equal(o.headers['x-api-key'],'K');if(url.includes('/models?'))return J({data:[{id:'claude-haiku-5-5'}]});sent=JSON.parse(o.body);return J({stop_reason:stop,content:[{type:'thinking',thinking:''},{type:'text',text:'{"a":1}'}],usage:{input_tokens:5,output_tokens:2}});}}),q={key:'K',instructions:'i',input:[{role:'user',content:'x'}],schema:{type:'object'}};
  assert.deepEqual((await c.askClaude(q)).data,{a:1});for(const k of ['temperature','thinking','tool_choice'])assert.ok(!(k in sent));assert.equal(sent.output_config.format.type,'json_schema');
  for(stop of ['refusal','max_tokens','schema_enforcement_failed'])await assert.rejects(c.askClaude(q),{reason:'service'});
  await assert.rejects(aiClient({fetchImpl:async()=>J({error:{type:'invalid_request_error',message:'Your credit balance is too low'}},400)}).askClaude(q),{reason:'credit'});
});
