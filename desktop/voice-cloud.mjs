const locales={ar:'ar-EG',en:'en-US',fr:'fr-FR',it:'it-IT',es:'es-ES'};
export function voiceOptions(previous,change){
 const next={...previous};if(change.remove)return {enabled:false,resource:'',key:''};
 if(typeof change.resource==='string'&&change.resource.trim())next.resource=change.resource.trim().toLowerCase();
 if(typeof change.key==='string'&&change.key.trim())next.key=change.key.trim();
 if(typeof change.enabled==='boolean')next.enabled=change.enabled;
 if((next.resource&&!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(next.resource))||(next.key&&(!/^[\w.+/=-]{8,300}$/.test(next.key))))throw Error('راجع اسم مورد Microsoft Speech والمفتاح');
 if(next.enabled&&!(next.resource&&next.key))throw Error('أدخل اسم مورد Microsoft Speech والمفتاح أولًا');
 return next;
}
export async function cloudVoice(config,bytes,language,signal,fetchImpl=fetch){
 if(!locales[language])throw Error('voice-language');const body=Buffer.from(bytes);
 if(body.length<44||body.length>1100000||body.toString('ascii',0,4)!=='RIFF'||body.toString('ascii',8,12)!=='WAVE')throw Error('voice-audio');
 const url='https://'+config.resource+'.cognitiveservices.azure.com/stt/speech/recognition/conversation/cognitiveservices/v1?language='+locales[language]+'&format=detailed';
 const r=await fetchImpl(url,{method:'POST',body,redirect:'error',headers:{'Content-Type':'audio/wav; codecs=audio/pcm; samplerate=16000',Accept:'application/json','Ocp-Apim-Subscription-Key':config.key},signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
 if(!r.ok){await r.body?.cancel();throw Error(r.status===401||r.status===403?'speech-cloud-key':'speech-cloud-network');}
 const result=await r.json();if(result.RecognitionStatus!=='Success')return '';
 return String(result.DisplayText||result.NBest?.[0]?.Display||'').trim().slice(0,550);
}

