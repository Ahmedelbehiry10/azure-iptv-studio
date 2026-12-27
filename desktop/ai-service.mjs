/** What the app does with a language model: understand a request, and suggest names for titles nothing else could place.
 *  Holds the person's choices, one monthly limit for all API keys, and the order of what is tried. */
import {aiClient,smallestFirst,AiError,priceOf,guessTokens,reasonFrom} from './ai-client.mjs';
import {planSchema,planRules,planInput,readPlan,emptyPlan} from './smart-search.mjs';
import {typedRules,chatInput,stepSchema,briefSchema,readStep} from './assistant-chat.mjs';
import {SPEAKERS} from './gemini-live.mjs';
import {lastFour} from './rating-keys.mjs';
import {fitName} from '../public/shared/wake-name.js';

const month=now=>{const d=new Date(now);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');};
const NAMES={type:'object',additionalProperties:false,required:['works'],properties:{works:{type:'array',items:{type:'object',additionalProperties:false,required:['n','names'],properties:{n:{type:'integer'},names:{type:'array',items:{type:'string'}}}}}}};
const NAME_RULES='Each line is a film or series title as an IPTV provider wrote it: number, type, title, year if known. The spelling may be a transliteration, a translation or a mistake. For each line give up to 3 names under which film databases list that same work: its original title and its usual English or Arabic title. If you do not recognise the work, give an empty list. Never guess and never explain. Return JSON.';
const BATCH=25;
export const defaults={source:'chatgpt',quality:'saver',model:'smallest',cap:2,free:false,external:true,voice:'gemini',speaker:SPEAKERS[0],name:'',wake:false,heard:[]};
// Google's prices for a minute of listening and of speaking. With a free key nothing is billed and this is only an estimate.
const VOICE_MINUTE={heard:.005,said:.018};

/** Each choice that is billed to a key, with the models that its limit is reckoned by. */
export const KEYED={key:{saver:'luna',precise:'terra'},gemini:{saver:'flash-lite',precise:'gemini'},claude:{saver:'haiku',precise:'sonnet'}};
const SOURCES=['chatgpt',...Object.keys(KEYED),'local'];
/** `options` and `usage` are small stores with read() and write(); `key(source)` is the saved key of a choice. */
export function aiService({login,key,options,usage,works,search,client=aiClient(),clock=Date.now}){
  let set={...defaults},spent={month:'',cost:0,asks:0,plan:0,voice:0},job=null;const pause={};
  const ready=(async()=>{const a=await options.read().catch(()=>null),b=await usage.read().catch(()=>null);if(a)set={...set,...clean(a)};if(b?.month)spent={...spent,...b};turn();})();
  function clean(v){const out={};if(SOURCES.includes(v.source))out.source=v.source;if(['saver','precise'].includes(v.quality))out.quality=v.quality;if(['gemini','windows'].includes(v.voice))out.voice=v.voice;if(SPEAKERS.includes(v.speaker))out.speaker=v.speaker;if(typeof v.external==='boolean')out.external=v.external;if(typeof v.free==='boolean')out.free=v.free;if(typeof v.model==='string'&&/^[\w.-]{1,60}$/.test(v.model))out.model=v.model;const cap=Number(v.cap);if(v.cap!==undefined&&Number.isFinite(cap)&&cap>=0&&cap<=100)out.cap=Math.round(cap*100)/100;
    // How the person's voice sounds to the recogniser belongs to one name.
    if(typeof v.name==='string'){out.name=fitName(v.name);if(out.name!==set.name)out.heard=[];if(!out.name)out.wake=false;}if(typeof v.wake==='boolean')out.wake=v.wake&&Boolean(out.name??set.name);if(Array.isArray(v.heard))out.heard=[...new Set(v.heard.map(fitName).filter(Boolean))].slice(0,8);return out;}
  const turn=()=>{const m=month(clock());if(spent.month!==m)spent={month:m,cost:0,asks:0,plan:0,voice:0};};
  /** The person said that their Gemini key is a free one: Google bills nothing, and stops by itself at its own limit. */
  const unbilled=source=>source==='gemini'&&set.free;
  async function record(source,result){turn();if(KEYED[source]){if(!unbilled(source))spent.cost+=priceOf(result.model,result.usage.input,result.usage.output);spent.asks++;}else if(source==='chatgpt')spent.plan++;await usage.write(spent).catch(()=>{});}
  // `flat` is a simpler form of the same schema, for a service that refuses the first one. It is remembered.
  const simple=new Set();
  async function ask(source,request){
    const plain=()=>{const {flat,...rest}=request;return {...rest,schema:flat||rest.schema};};
    if(simple.has(source))return askOnce(source,plain());
    try{return await askOnce(source,request);}catch(error){if(error?.reason!=='schema')throw error;simple.add(source);return askOnce(source,plain());}
  }
  const plan=async()=>({who:'chatgpt:'+(await login.status()).email,token:force=>login.token(force)});
  /** What the ChatGPT plan offers, the smallest first. */
  async function models(){
    await ready;const me=await login.status();if(!set.external||!me.planUse)return {ok:false,reason:set.external?'signin':'off',models:[]};
    try{const {who,token}=await plan();let ids;try{ids=await client.models(await token(),who);}catch(error){if(reasonFrom(error)!=='denied')throw error;ids=await client.models(await token(true),who);}return {ok:true,models:smallestFirst(ids)};}
    catch(error){return {ok:false,reason:reasonFrom(error),models:[]};}
  }
  async function askOnce(source,request){
    if(source==='local')return client.askLocal(request);
    if(!set.external)throw new AiError('off');
    if((pause[source]||0)>clock())throw new AiError('limit');
    if(KEYED[source]){
      if(!key(source))throw new AiError('no-key');turn();
      if(!unbilled(source)&&spent.cost+priceOf(KEYED[source][set.quality],guessTokens(request.instructions+JSON.stringify(request.input)),600)>set.cap)throw new AiError('cap');
    }
    try{
      const asked={...request,quality:set.quality};
      const result=source==='gemini'?await client.askGemini({...asked,key:key(source)}):source==='claude'?await client.askClaude({...asked,key:key(source)}):
        await client.ask({...asked,...(source==='key'?{who:'key',token:async()=>key(source)}:{model:set.model,...await plan()})});
      await record(source,result);return result;
    }catch(error){if(reasonFrom(error)==='limit')pause[source]=clock()+60000;throw error;}
  }
  /** The chosen source, then the free model on this computer. A paid key is never used unless it was chosen. */
  async function answer(request,read){
    await ready;let reason='';
    for(const source of set.source==='local'?['local']:[set.source,'local']){
      if(source==='local'&&reason&&!await client.localModel())break;
      try{const r=await ask(source,request);return {...read(r.data),source,model:r.model,...(reason?{reason}:{})};}
      catch(error){const why=reasonFrom(error);if(why==='cancelled')throw error;reason||=why;}
    }
    return {reason,failed:true};
  }
  const year=()=>new Date(clock()).getFullYear();
  const understand=(q,previous,signal)=>answer({instructions:planRules(year()),input:planInput(q,previous),schema:planSchema,name:'library_search',signal},data=>({plan:readPlan(data)}));
  /** The next step of a typed conversation. The page carries it out and comes back with what happened. */
  async function chat(messages,now,signal){
    const input=chatInput(messages,now);if(!input.length)return {ok:false,reason:'unclear'};
    const {failed,...r}=await answer({instructions:typedRules(year(),set.name,now,set.speaker),input,schema:briefSchema,flat:stepSchema,name:'assistant_step',signal},data=>({step:readStep(data),wrote:JSON.stringify(data).slice(0,1900)}));
    return failed?{ok:false,reason:r.reason,chosen:set.source}:{ok:true,...r};
  }
  /** How the next spoken conversation runs: with Gemini when its key is there and usable, otherwise on this computer. */
  async function voice(){
    await ready;turn();const local=reason=>({mode:'local',reason,speaker:set.speaker});
    if(set.voice!=='gemini')return local('');if(!set.external)return local('off');if(!key('gemini'))return local('no-key');
    if((pause.voice||0)>clock())return local('limit');if(!set.free&&spent.cost>=set.cap)return local('cap');
    return {mode:'gemini',key:key('gemini'),speaker:set.speaker,...(!set.free&&spent.cost>=set.cap*.8?{reason:'cap-near'}:{})};
  }
  const called=async()=>{await ready;return {name:set.name,wake:set.wake,heard:set.heard};};
  async function spoke({heard=0,said=0},reason=''){turn();spent.voice+=heard;if(!set.free)spent.cost+=heard/60*VOICE_MINUTE.heard+said/60*VOICE_MINUTE.said;if(['limit','credit'].includes(reason))pause.voice=clock()+600000;await usage.write(spent).catch(()=>{});}
  async function find(q,previous,signal,given=null){
    const heard=given?{plan:readPlan(given),source:'edit'}:await understand(q,previous,signal);
    if(heard.failed)return {ok:false,reason:heard.reason,chosen:set.source};
    if(emptyPlan(heard.plan))return {ok:false,reason:'unclear'};
    return {ok:true,...heard,...await search(heard.plan)};
  }
  async function status(){
    await ready;turn();const me=await login.status(),keys=Object.fromEntries(Object.keys(KEYED).map(k=>[k,{configured:Boolean(key(k)),last:lastFour(key(k))}])),local=await client.localModel();
    return {...set,chatgpt:me,keys,local,spent:{cost:Math.round(spent.cost*10000)/10000,asks:spent.asks,plan:spent.plan,voice:Math.round((spent.voice||0)/60)},hard:names()};
  }
  async function change(v){await ready;set={...set,...clean(v)};await options.write(set);if(!set.external)stop();return status();}
  async function test(source){
    await ready;
    try{const r=await ask(source,{instructions:'Return JSON.',input:[{role:'user',content:'Set ok to true.'}],schema:{type:'object',properties:{ok:{type:'boolean'}},required:['ok'],additionalProperties:false},name:'check'});return {ok:true,model:r.model};}
    catch(error){return {ok:false,reason:reasonFrom(error)};}
  }

  const names=()=>job?{running:job.running,done:job.done,total:job.total,found:job.found,reason:job.reason}:null;
  const lines=rows=>rows.map((r,i)=>`${i+1}. ${r.kind==='series'?'series':'film'}: ${r.title}${r.year?' ('+r.year+')':''}`).join('\n');
  /** What it would send and, for the key, about what it would cost. Nothing is sent. */
  async function estimate(){
    await ready;const {rows,total}=works().hard(BATCH*4),each=rows.length?guessTokens(lines(rows))/rows.length:0,input=Math.ceil(total*each+Math.ceil(total/BATCH)*(guessTokens(NAME_RULES)+120)),output=total*45;
    return {total,requests:Math.ceil(total/BATCH),source:set.source,cost:KEYED[set.source]&&!unbilled(set.source)?Math.round(priceOf(KEYED[set.source][set.quality],input,output)*10000)/10000:0,left:Math.max(0,set.cap-spent.cost)};
  }
  /** `agreed` is the number of titles the person saw before saying yes; no more than that is sent. */
  function start(agreed){
    if(job?.running)return names();
    const mine=job={running:true,done:0,found:0,total:agreed,reason:'',stop:new AbortController()};
    (async()=>{
      await ready;
      while(!mine.stop.signal.aborted&&mine.done<agreed){
        const {rows}=works().hard(Math.min(BATCH,agreed-mine.done));if(!rows.length)break;
        const r=await ask(set.source,{instructions:NAME_RULES,input:[{role:'user',content:lines(rows)}],schema:NAMES,name:'title_names',signal:mine.stop.signal});
        const said=new Map((Array.isArray(r.data.works)?r.data.works:[]).map(w=>[Number(w.n),Array.isArray(w.names)?w.names.map(String):[]]));
        rows.forEach((row,i)=>{if(works().suggest(row.profile,row.kind,row.id,said.get(i+1)||[]))mine.found++;});mine.done+=rows.length;works().start();
      }
    })().catch(error=>{if(!mine.stop.signal.aborted)mine.reason=reasonFrom(error);}).finally(()=>{mine.running=false;});
    return names();
  }
  function stop(){job?.stop.abort();return names();}
  return {find,chat,voice,called,spoke,status,change,test,models,estimate,start,stop,external:()=>set.external,ready,clearPause(){for(const k of Object.keys(pause))delete pause[k];client.forget();}};
}
