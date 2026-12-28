/* The line to the model, beside the page. The key of the person is held here and goes to Google only. */
import './node/buffer.js';
import {liveModel,liveSession,hearing} from './desktop/gemini-live.mjs';
import {aiClient,chooseGemini} from './desktop/ai-client.mjs';
import {rules,written,tools,schema,stepOf,stepIn,chatInput} from './manners.js';
let key='',talk=null,model='';const tired=new Map();const client=aiClient({fetchImpl:(u,o)=>fetch(u,o)});
/** A page cannot give a line its headers, so the key goes in the address of the line, as Google has it for pages. */
class Line extends WebSocket{constructor(url,{headers}={}){super(url+'?key='+encodeURIComponent(headers['x-goog-api-key']));}}
const tell=e=>postMessage({talk:e},e.pcm?[e.pcm.buffer]:[]);
const why=e=>e?.reason||'service';
const ops={
 key(x){if(x.key!==key){key=x.key;model='';tired.clear();}return !!key;},
 async test(x){try{await liveModel(x.key);return {ok:true};}catch(e){return {ok:false,reason:why(e)};}},
 async step({messages,now,speaker}){
  const input=chatInput(messages,now);if(!input.length)return {ok:false,reason:'unclear'};if(!key)return {ok:false,reason:'no-key'};
  // Google counts each model by itself: when one has had enough for now, or does not answer, another one goes on.
  let reason='service';for(const quality of ['quick','saver','quick','saver']){const skip=[...tired].filter(([,till])=>till>Date.now()).map(([id])=>id);
   try{const r=await client.askGemini({key,quality,skip,instructions:written(now,speaker),input,schema,flat:true});return {ok:true,step:stepIn(r.data),wrote:JSON.stringify(r.data).slice(0,1900)};}
   catch(e){const none=why(e)==='none-listed'&&skip.length;if(none)break;reason=why(e);if(e.model)tired.set(e.model,Date.now()+(reason==='limit'?10*60000:45000));if(['denied','credit','offline'].includes(reason))break;}}
  return {ok:false,reason};
 },
 async start({history,now,speaker,tongue,names}){
  ops.stop();if(!key)return {ok:false,reason:'no-key'};const turn=ops.turn=(ops.turn||0)+1;
  try{model||=await liveModel(key);}catch(e){return {ok:false,reason:why(e)};}if(turn!==ops.turn)return {ok:false,reason:'cancelled'};
  talk=liveSession({key,model,rules:rules(now,{history,speaker}),tools,speaker,Socket:Line,pause:1000,ears:hearing(tongue,names),emit:e=>{if(turn!==ops.turn)return;if(e.type==='closed')talk=null;tell(e.type==='tool'?{type:'tool',id:e.id,name:e.name,step:stepOf(e.name,e.args)}:e);}});return {ok:true};
 },
 audio({pcm}){talk?.audio(pcm);},text({text}){talk?.text(text);},result({call,name,response}){talk?.result(call,name,response);},
 stop(){ops.turn=(ops.turn||0)+1;const t=talk;talk=null;t?.close();return true;}
};
onmessage=async({data:{id,op,...x}})=>{let ok;try{ok=await ops[op](x);}catch(e){ok={ok:false,reason:why(e)};}if(id)postMessage({id,ok});};
