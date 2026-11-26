export function installVoiceSearch({input,button,selector,status,label,language}){
  const api=window.novaDesktop;
  const pref='azure.voiceLanguage.v1',supported=[...selector.options].map(o=>o.value);
  const prior=localStorage.getItem(pref);selector.value=supported.includes(prior)?prior:(supported.includes(language())?language():'ar');
  selector.addEventListener('change',()=>localStorage.setItem(pref,selector.value));
  let generation=0,recorder,stream,phase='idle',timer,clearStatus;
  const note=key=>{clearTimeout(clearStatus);status.textContent=key?label(key):'';status.hidden=!key;};
  const state=p=>{phase=p;selector.disabled=p!=='idle';button.setAttribute('aria-pressed',String(p!=='idle'));
    const key=p==='record'?'إنهاء التسجيل والبحث':p==='busy'?'إلغاء تحويل الصوت':'بحث بالصوت';button.title=button.ariaLabel=label(key);};
  function release(){clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());stream=null;}
  async function cancel(){generation++;if(recorder?.state==='recording')recorder.stop();release();recorder=null;state('idle');note('');await api?.voiceCancel?.().catch(()=>{});}
  function fail(key){release();state('idle');note(key);clearStatus=setTimeout(()=>note(''),7000);}
  button.addEventListener('click',async()=>{
    if(phase==='record'){recorder.stop();return;}
    if(phase!=='idle'){await cancel();return;}
    if(!api?.voiceArm||!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){fail('البحث الصوتي متاح في تطبيق ويندوز');return;}
    const rev=++generation,spokenLanguage=selector.value;state('permission');note('جاري فتح الميكروفون…');
    try{
      await api.voiceArm();
      const live=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
      if(rev!==generation){live.getTracks().forEach(t=>t.stop());return;}
      stream=live;const chunks=[],mime=['audio/webm;codecs=opus','audio/webm'].find(m=>MediaRecorder.isTypeSupported(m));recorder=new MediaRecorder(live,mime?{mimeType:mime}:{});
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      recorder.onstop=async()=>{if(rev!==generation)return;release();state('busy');note('جاري تحويل الصوت إلى كتابة…');
        try{const words=await api.voiceTranscribe(await new Blob(chunks).arrayBuffer(),spokenLanguage);if(rev!==generation)return;
          if(!words){fail('لم أسمع كلامًا واضحًا. حاول مرة أخرى.');return;}state('idle');note('');input.value=words;input.focus();input.dispatchEvent(new Event('input',{bubbles:true}));
        }catch{if(rev===generation)fail('تعذر تحويل الصوت إلى كتابة');}
      };
      recorder.onerror=()=>{if(rev===generation){generation++;fail('تعذر تشغيل الميكروفون');}};
      recorder.start(400);state('record');note('اتكلم، واضغط الميكروفون لإنهاء التسجيل');timer=setTimeout(()=>{if(recorder?.state==='recording')recorder.stop();},28000);
    }catch(e){if(rev===generation)fail(e.name==='NotAllowedError'?'اسمح للتطبيق باستخدام الميكروفون من إعدادات ويندوز':'تعذر تشغيل الميكروفون');}
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&phase!=='idle'){e.preventDefault();e.stopImmediatePropagation();cancel();}},true);
  window.addEventListener('pagehide',cancel);state('idle');
}
