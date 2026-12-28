/** One question to a language model, answered as JSON. The same request goes to the ChatGPT plan, to an OpenAI, Gemini or
 *  Claude key, or to a model on this computer; nothing here moves a question from one of them to another. */
import {LoginError} from './chatgpt-login.mjs';
const API='https://api.openai.com/v1',LOCAL='http://127.0.0.1:11434',GEMINI='https://generativelanguage.googleapis.com/v1beta',CLAUDE='https://api.anthropic.com/v1';
export class AiError extends Error{constructor(reason){super(reason);this.reason=reason;}}
// US dollars for a million tokens, December 2026. An unknown model is counted as the dearest one here.
const PRICES=[[/flash-lite/i,.30,2.50],[/gemini/i,1.5,7.5],[/haiku/i,.10,.50],[/sonnet/i,2,10],[/claude/i,4,20],[/luna/i,.10,.50],[/terra/i,1,5],[/sol/i,2,10],[/./,10,50]];
export const priceOf=(model,input,output)=>{const [,a,b]=PRICES.find(p=>p[0].test(model));return (input*a+output*b)/1e6;};
export const guessTokens=text=>Math.ceil(String(text).length/2.2);
const version=id=>(id.match(/\d+(?:\.\d+)?/)?.[0]||0)*1;
/** The newest small model for "saver", the newest middle one for "precise". */
export function chooseModel(ids,quality='saver'){
  const order=quality==='precise'?[/terra/i,/sol/i,/luna/i]:[/luna/i,/mini/i,/nano/i,/terra/i,/sol/i],text=ids.filter(id=>/^(?:gpt|o\d)/i.test(id)&&!/realtime|audio|image|transcri|tts|search|codex|embed/i.test(id));
  for(const re of order){const found=text.filter(id=>re.test(id)).sort((a,b)=>version(b)-version(a)||a.length-b.length)[0];if(found)return found;}
  return text[0]||'';
}
/** The models that can write an answer, the smallest first. One of an unknown kind comes after those that are known to be small. */
const SIZES=[/luna|nano/i,/mini/i,/terra/i,/sol/i];
const sizeOf=id=>{const n=SIZES.findIndex(re=>re.test(id));return n>=0?n:/astra|pro/i.test(id)?SIZES.length+1:SIZES.length;};
export const smallestFirst=ids=>[...new Set(ids)].filter(id=>/^(?:gpt|o\d)/i.test(id)&&!/realtime|audio|image|transcri|tts|search|codex|embed/i.test(id)).sort((a,b)=>sizeOf(a)-sizeOf(b)||version(b)-version(a)||a.length-b.length);
const newest=(ids,order,version)=>{for(const re of order){const found=ids.filter(id=>re.test(id)).sort((a,b)=>version(b)-version(a)||a.length-b.length)[0];if(found)return found;}return '';};
export const chooseGemini=(ids,quality)=>newest(ids.filter(id=>/^gemini-/.test(id)&&!/image|tts|live|audio|embed|custom|robot|computer/i.test(id)),quality==='precise'?[/hydrogen/,/helium/,/flash(?!-lite)/,/flash-lite/]:quality==='quick'?[/flash(?!-lite)/,/flash-lite/,/hydrogen/,/helium/]:[/flash-lite/,/flash/,/hydrogen/,/helium/],version);
const claudeVersion=id=>{const m=/-(\d+)(?:-(\d{1,2}))?(?:-|$)/.exec(id);return m?Number(m[1])+Number(m[2]||0)/100:0;};
export const chooseClaude=(ids,quality)=>newest(ids.filter(id=>/^claude-/.test(id)),quality==='precise'?[/sonnet/,/opus/,/haiku/]:[/haiku/,/sonnet/],claudeVersion);
/** Google and Anthropic word their refusals differently from OpenAI. */
export function keyReason(status,data){
  const error=(Array.isArray(data)?data[0]:data)?.error||{},said=JSON.stringify(error);
  if(/API_KEY_INVALID|API key not valid|authentication_error/.test(said)||status===401||status===403)return 'denied';
  if(status===402||/credit balance|billing_error|billing account/i.test(said))return 'credit';
  return status===429?'limit':'service';
}
export function reasonOf(status,data){
  const code=String(data?.error?.code||data?.code||data?.error?.type||'');
  if(/usage_limit|rate_limit/.test(code))return 'limit';
  if(/insufficient_quota|credit_balance|billing/.test(code))return 'credit';
  if(/not_eligible|route_not_supported|scope_not_authorized|invalid_authorization_context/.test(code))return 'not-eligible';
  if(/invalid_user/.test(code)||status===401)return 'denied';
  return status===403?'not-eligible':status===429?'limit':'service';
}
/** Reads server-sent events until the answer is complete. An answer that stops early is not an answer. */
export async function readStream(body){
  const reader=body.getReader(),decoder=new TextDecoder();let rest='',text='',size=0;
  try{for(;;){
    const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4e6)throw new AiError('service');
    rest+=decoder.decode(value,{stream:true}).replace(/\r\n/g,'\n');let at;
    while((at=rest.indexOf('\n\n'))>=0){
      const block=rest.slice(0,at);rest=rest.slice(at+2);
      const line=block.split('\n').filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trim()).join('');if(!line||line==='[DONE]')continue;
      let ev;try{ev=JSON.parse(line);}catch{continue;}
      if(ev.type==='response.output_text.delta')text+=ev.delta||'';
      else if(ev.type==='response.completed'){
        const whole=(ev.response?.output||[]).flatMap(o=>o.content||[]).filter(c=>c.type==='output_text').map(c=>c.text).join('');
        return {text:whole||text,usage:{input:ev.response?.usage?.input_tokens||0,output:ev.response?.usage?.output_tokens||0}};
      }else if(ev.type==='response.failed'||ev.type==='error')throw new AiError(reasonOf(0,{error:ev.response?.error||ev.error||ev}));
      else if(ev.type==='response.incomplete')throw new AiError('service');
    }
  }}finally{reader.cancel().catch(()=>{});}
  throw new AiError('service');
}
const parse=text=>{try{const v=JSON.parse(String(text).replace(/^\s*```(?:json)?|```\s*$/g,''));if(v&&typeof v==='object')return v;}catch{}throw new AiError('service');};

export function aiClient({fetchImpl=fetch,api=API,local=LOCAL,gemini=GEMINI,claude=CLAUDE,clock=Date.now}={}){
  const lists=new Map(),dropped=new Set(),refused=new Set();
  const call=async(url,options,ms,signal)=>{try{return await fetchImpl(url,{redirect:'error',...options,signal:AbortSignal.any([AbortSignal.timeout(ms),...(signal?[signal]:[])])});}catch{if(signal?.aborted)throw new AiError('cancelled');throw new AiError('offline');}};
  const body=async r=>{try{return JSON.parse((await r.text()).slice(0,2e6));}catch{return null;}};
  /** `who` keeps one account's models apart from another's. */
  async function models(token,who){
    const hit=lists.get(who);if(hit?.until>clock())return hit.ids;
    const r=await call(api+'/models',{headers:{Authorization:'Bearer '+token,Accept:'application/json'}},15000),data=await body(r);
    if(!r.ok)throw new AiError(reasonOf(r.status,data));
    const ids=Array.isArray(data?.models)?data.models.filter(m=>m.visibility==='list'||m.visibility===undefined).map(m=>String(m.slug)):(data?.data||[]).map(m=>String(m.id));
    if(!ids.length)throw new AiError('not-eligible');
    lists.set(who,{ids,until:clock()+3600000});return ids;
  }
  /** `model` is one that the person chose; with 'smallest' the smallest that answers is used. Without it, `quality` decides. */
  async function ask({token,who,quality,model:wanted,instructions,input,schema,flat,name='answer',signal}){
    const again=async run=>{let key=await token();try{return await run(key);}catch(error){if(error.reason!=='denied')throw error;key=await token(true);return run(key);}};
    return again(async key=>{
      const ids=await models(key,who),top=sizeOf(wanted==='smallest'?'sol':wanted||''),usable=()=>smallestFirst(ids).filter(id=>sizeOf(id)<=top&&!refused.has(who+' '+id)),fits=wanted?usable():[chooseModel(ids,quality)].filter(Boolean);
      // A chosen model that the plan no longer gives is replaced by the smallest, never by a larger one.
      const line=wanted&&fits.includes(wanted)?[wanted]:fits;if(!line.length)throw new AiError('not-eligible');let model=line.shift();
      for(let turn=0;turn<4;turn++){
        const extra={reasoning:{effort:'low'},text:{format:{type:'json_schema',name,strict:true,schema}}};for(const k of dropped)delete extra[k];
        const r=await call(api+'/responses',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json',Accept:'text/event-stream'},body:JSON.stringify({model,instructions,input,store:false,stream:true,...extra})},45000,signal);
        if(r.ok){let out;try{out=await readStream(r.body);}catch(error){throw error instanceof AiError?error:new AiError(signal?.aborted?'cancelled':'offline');}return {data:parse(out.text),usage:out.usage,model};}
        const data=await body(r),param=String(data?.error?.param||'').split('.')[0];
        if(r.status===400&&param==='text'&&flat)throw new AiError('schema');
        if(wanted&&[400,403,404].includes(r.status)&&(param==='model'||/model_not|unsupported_model/.test(String(data?.error?.code||'')))){refused.add(who+' '+model);if(!line.length)line.push(...usable());if(line.length){model=line.shift();continue;}}
        // An option that this model does not take is left out from then on.
        if(r.status===400&&['reasoning','text'].includes(param)&&!dropped.has(param)){dropped.add(param);continue;}
        throw new AiError(reasonOf(r.status,data));
      }
      throw new AiError('service');
    });
  }
  async function listed(who,url,headers,read){
    const hit=lists.get(who);if(hit?.until>clock())return hit.ids;
    const r=await call(url,{headers},15000),data=await body(r);if(!r.ok)throw new AiError(keyReason(r.status,data));
    const ids=read(data||{});lists.set(who,{ids,until:clock()+3600000});return ids;
  }
  async function askGemini({key,quality,skip=[],instructions,input,schema,flat,signal}){
    const headers={'x-goog-api-key':key,'Content-Type':'application/json'};
    const model=chooseGemini((await listed('gemini',gemini+'/models?pageSize=1000',headers,d=>(d.models||[]).filter(m=>m.supportedGenerationMethods?.includes('generateContent')).map(m=>String(m.name).replace(/^models\//,'')))).filter(id=>!skip.includes(id)),quality);if(!model)throw new AiError('none-listed');
    // Which model it was, for a caller that goes on with another one.
    try{for(const thinking of dropped.has('thinking:'+model)?[false]:[true,false]){
      const r=await call(gemini+'/models/'+encodeURIComponent(model)+':generateContent',{method:'POST',headers,body:JSON.stringify({systemInstruction:{parts:[{text:instructions}]},contents:input.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),
        generationConfig:{responseMimeType:'application/json',responseJsonSchema:schema,maxOutputTokens:8000,...(thinking?{thinkingConfig:{thinkingLevel:'LOW'}}:{})}})},45000,signal),data=await body(r);
      if(r.ok){
        const c=data?.candidates?.[0],u=data?.usageMetadata||{};if(c?.finishReason!=='STOP')throw new AiError('service');
        return {data:parse((c.content?.parts||[]).filter(p=>!p.thought).map(p=>p.text||'').join('')),usage:{input:u.promptTokenCount||0,output:(u.candidatesTokenCount||0)+(u.thoughtsTokenCount||0)},model};
      }
      const why=keyReason(r.status,data);if(flat&&r.status===400&&why==='service'&&/schema/i.test(JSON.stringify(data)))throw new AiError('schema');
      if(thinking&&r.status===400&&why==='service'){dropped.add('thinking:'+model);continue;}
      throw new AiError(why);
    }}catch(e){if(e&&typeof e==='object')e.model||=model;throw e;}
  }
  async function askClaude({key,quality,instructions,input,schema,flat,signal}){
    const headers={'x-api-key':key,'anthropic-version':'2026-10-21','Content-Type':'application/json'};
    const model=chooseClaude(await listed('claude',claude+'/models?limit=100',headers,d=>(d.data||[]).map(m=>String(m.id))),quality);if(!model)throw new AiError('none-listed');
    const r=await call(claude+'/messages',{method:'POST',headers,body:JSON.stringify({model,max_tokens:8000,system:instructions,messages:input,output_config:{effort:'low',format:{type:'json_schema',schema}}})},45000,signal),data=await body(r);
    if(!r.ok)throw new AiError(flat&&r.status===400&&/schema/i.test(JSON.stringify(data))?'schema':keyReason(r.status,data));
    // Any other ending (cut short, refused, or not to the schema) is not an answer.
    if(data?.stop_reason!=='end_turn')throw new AiError('service');
    return {data:parse((data.content||[]).filter(b=>b.type==='text').map(b=>b.text).join('')),usage:{input:data.usage?.input_tokens||0,output:data.usage?.output_tokens||0},model};
  }
  let seen={until:0,name:''};
  async function localModel(){
    if(seen.until>clock())return seen.name;let name='';
    try{const r=await fetchImpl(local+'/api/tags',{redirect:'error',signal:AbortSignal.timeout(500)});if(r.ok)name=((await r.json()).models||[]).filter(m=>!m.name.includes('embed')&&/qwen|llama|mistral|gemma|phi/i.test(m.name)).sort((a,b)=>b.size-a.size)[0]?.name||'';}catch{}
    seen={until:clock()+60000,name};return name;
  }
  async function askLocal({instructions,input,schema,flat,signal}){
    const model=await localModel();if(!model)throw new AiError('none');
    const r=await call(local+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,messages:[{role:'system',content:instructions},...input],format:schema,stream:false,options:{temperature:0,num_predict:500}})},60000,signal);
    const data=await body(r);if(!r.ok)throw new AiError(flat?'schema':'service');return {data:parse(data?.message?.content),usage:{input:0,output:0},model};
  }
  return {ask,askGemini,askClaude,askLocal,localModel,models,forget:()=>{lists.clear();refused.clear();}};
}
export const reasonFrom=error=>error instanceof AiError||error instanceof LoginError?error.reason:'service';
