/** A spoken conversation with Gemini. Runs outside the page, so that the page never holds the key.
 *  `emit` gets: ready, audio, heard, said, turn, interrupted, tool, untool, closed. */
import {keyReason} from './ai-client.mjs';
const HOST='wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';
const LIST='https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000';
/** Two voices of women and two of men. The first is the usual one. */
export const SPEAKERS=['Leda','Aoede','Charon','Orus'];
const version=id=>Number(/(\d+(?:\.\d+)?)/.exec(id)?.[1]||0);
/** The newest conversational model; models for translation, transcription or one language only are left out. */
export function chooseLive(ids){
  const fit=ids.filter(id=>/live|native-audio/.test(id)&&!/duplex|translate|transcribe|thinking/.test(id));
  for(const re of [/^gemini-live-\d/,/^gemini-[\d.]+-live$/,/live/,/native-audio/]){const best=fit.filter(id=>re.test(id)).sort((a,b)=>version(b)-version(a)||a.length-b.length)[0];if(best)return best;}
  return '';
}
export function closeReason(code,said){
  if(/API key|PERMISSION|permission denied|unauthenticated/i.test(said))return 'denied';
  if(/quota|exhausted|rate limit|too many/i.test(said)||code===1013)return 'limit';
  if(/billing|credit/i.test(said))return 'credit';
  return code===1006&&!said?'offline':'service';
}
export async function liveModel(key,{fetchImpl=fetch,list=LIST}={}){
  let r;try{r=await fetchImpl(list,{headers:{'x-goog-api-key':key},signal:AbortSignal.timeout(15000)});}catch{throw Object.assign(Error('offline'),{reason:'offline'});}
  const data=await r.json().catch(()=>null);if(!r.ok)throw Object.assign(Error('key'),{reason:keyReason(r.status,data)});
  const model=chooseLive((data?.models||[]).filter(m=>m.supportedGenerationMethods?.includes('bidiGenerateContent')).map(m=>String(m.name).replace(/^models\//,'')));
  if(!model)throw Object.assign(Error('none-listed'),{reason:'none-listed'});return model;
}
/** What the ears expect. Without it the service guesses the language anew in each sentence, and takes fast Egyptian for something else. */
export const hearing=(tongue='',names=[])=>({languageCodes:[...new Set([({ar:'ar-EG',en:'en-US',fr:'fr-FR',it:'it-IT',es:'es-ES'})[tongue]||'ar-EG','ar-EG','en-US'])],customVocabulary:[...new Set([...(Array.isArray(names)?names:[]).map(x=>String(x??'').replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,60)).filter(x=>x.length>1).slice(0,85),...COMMON])]});
const COMMON=['شغّل','رشّحلي','مسلسل','الحلقة','الموسم','ترجمة','كوميدي','أكشن','رعب','الأهلي','الزمالك','عادل إمام','بي إن سبورت'];
/** `pause` is how long a person may be silent in the middle of a sentence. */
export function liveSession({key,model,rules,tools,speaker='Kore',emit,host=HOST,Socket=WebSocket,clock=Date.now,pause=800,ears=null}){
  let ws=null,open=false,over=false,handle='',leaving=false,tries=0,heardMs=0,saidMs=0,turnOpen=false,told=false,hints=ears;
  const send=packet=>{if(open&&ws?.readyState===1)ws.send(JSON.stringify(packet));};
  function finish(reason,detail=''){if(over)return;over=true;open=false;const old=ws;ws=null;try{old?.close(1000);}catch{}emit({type:'closed',reason,detail:String(detail).slice(0,200),used:used()});}
  const used=()=>({heard:Math.round(heardMs/1000),said:Math.round(saidMs/1000)});
  function connect(){
    open=false;leaving=false;const mine=ws=new Socket(host,{headers:{'x-goog-api-key':key}}),timer=setTimeout(()=>{if(ws===mine&&!open)finish('offline');},15000);
    mine.binaryType='arraybuffer';
    mine.onopen=()=>mine.send(JSON.stringify({setup:{model:'models/'+model,generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:SPEAKERS.includes(speaker)?speaker:SPEAKERS[0]}}}},
      systemInstruction:{parts:[{text:rules}]},tools,inputAudioTranscription:hints||{},outputAudioTranscription:{},sessionResumption:handle?{handle}:{},contextWindowCompression:{slidingWindow:{}},realtimeInputConfig:{automaticActivityDetection:{prefixPaddingMs:300,silenceDurationMs:pause,...(pause>600?{endOfSpeechSensitivity:'END_SENSITIVITY_LOW'}:{})}}}}));
    mine.onmessage=({data})=>{if(ws!==mine||over)return;let m;try{m=JSON.parse(typeof data==='string'?data:Buffer.from(data).toString('utf8'));}catch{return;}read(m,timer);};
    mine.onerror=()=>{};
    mine.onclose=ev=>{
      clearTimeout(timer);if(ws!==mine||over)return;const was=open;open=false;
      const reason=closeReason(ev.code,ev.reason||'');
      // A model that does not know the hints refuses them at the door. It is asked once more without them.
      if(!told&&hints&&reason==='service'){hints=null;return connect();}
      // A connection lives for a limited time; the conversation goes on over a new one.
      if(handle&&(was||leaving)&&['offline','service'].includes(reason)&&tries++<3){if(turnOpen){turnOpen=false;emit({type:'interrupted'});}return connect();}
      finish(reason,ev.reason);
    };
  }
  function read(m,timer){
    if(m.setupComplete){clearTimeout(timer);const first=!told;open=told=true;if(first)emit({type:'ready',model});return;}
    if(m.sessionResumptionUpdate?.resumable&&m.sessionResumptionUpdate.newHandle)handle=m.sessionResumptionUpdate.newHandle;
    if(m.goAway){leaving=true;if(!turnOpen&&handle)renew();}
    const c=m.serverContent;
    if(c){
      if(c.interrupted){turnOpen=false;emit({type:'interrupted'});}
      if(c.inputTranscription?.text)emit({type:'heard',text:c.inputTranscription.text});
      for(const p of c.modelTurn?.parts||[])if(p.inlineData?.data&&/^audio\/pcm/.test(p.inlineData.mimeType||'')){turnOpen=true;tries=0;const pcm=Buffer.from(p.inlineData.data,'base64');saidMs+=pcm.length/48;emit({type:'audio',pcm:new Uint8Array(pcm),rate:Number(/rate=(\d+)/.exec(p.inlineData.mimeType)?.[1])||24000});}
      if(c.outputTranscription?.text)emit({type:'said',text:c.outputTranscription.text});
      if(c.turnComplete){turnOpen=false;emit({type:'turn'});if(leaving&&handle)renew();}
    }
    for(const f of m.toolCall?.functionCalls||[])emit({type:'tool',id:String(f.id||''),name:String(f.name||''),args:f.args&&typeof f.args==='object'?f.args:{}});
    if(m.toolCallCancellation?.ids)emit({type:'untool',ids:m.toolCallCancellation.ids.map(String)});
  }
  function renew(){const old=ws;ws=null;try{old?.close(1000);}catch{}connect();}
  connect();
  return {
    audio(bytes){if(!open||!bytes?.byteLength||bytes.byteLength>32000)return;const b=Buffer.from(bytes.buffer||bytes,bytes.byteOffset||0,bytes.byteLength);heardMs+=b.length/32;send({realtimeInput:{audio:{data:b.toString('base64'),mimeType:'audio/pcm;rate=16000'}}});},
    text(value){send({realtimeInput:{text:String(value).slice(0,2000)}});},
    result(id,name,response){send({toolResponse:{functionResponses:[{id,name,response}]}});},
    close(){finish('ended');},used
  };
}
