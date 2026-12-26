// The Android shell, played by the server of mobile/dev.mjs, so that the whole app runs in a browser while it is being made.
if(!globalThis.InfinityShell){
 const port=globalThis.InfinityShell={},video=document.createElement('video');video.id='dev-film';video.style.cssText='position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#000;z-index:-1;display:none';
 document.documentElement.append(video);let token='',live=false,beat=0,far=null;
 const back=x=>port.onmessage?.({data:JSON.stringify(x)}),tell=(event,o)=>back({event,text:typeof o==='string'?o:JSON.stringify(o)});
 const state=()=>{if(token)tell('film',{token,t:video.currentTime,d:live?0:video.duration||0,b:video.buffered.length?video.buffered.end(video.buffered.length-1):0,playing:!video.paused&&!video.ended&&video.readyState>2,want:!video.paused,wait:!video.error&&video.readyState<3,ended:video.ended&&!live,started:video.readyState>1,w:video.videoWidth,h:video.videoHeight,error:video.error?'line':''});};
 for(const e of ['play','pause','playing','waiting','ended','error','loadedmetadata','seeked'])video.addEventListener(e,state);
 const local={
  ready:()=>({link:'',small:true}),
  async play(m){token='';live=!!m.live;video.loop=live;const r=await (await fetch('/__shell',{method:'POST',body:JSON.stringify(m)})).json();if(r.error)return r;token=m.token;video.src='/__film?u='+encodeURIComponent(r.address);video.style.display='block';video.currentTime=m.at||0;video.play().catch(()=>{video.muted=true;video.play().catch(()=>{});});clearInterval(beat);beat=setInterval(state,500);
   setTimeout(()=>tell('tracks',{token,audio:[{k:'1:0',lang:'العربية',name:'',codec:'mp4a-latm',ch:2,h:0,on:true,can:true},{k:'2:0',lang:'الإنجليزية',name:'',codec:'ac3',ch:6,h:0,on:false,can:true}],text:[{k:'3:0',lang:'العربية',name:'',codec:'x-subrip',ch:0,h:0,on:false,can:true}],video:[{k:'0:0',lang:'',name:'',codec:'avc',ch:0,h:1080,on:true,can:true}]}),600);return {};},
  film(m){if(m.cmd==='play')video.play();if(m.cmd==='pause')video.pause();if(m.cmd==='seek')video.currentTime=m.t;if(m.cmd==='duck')video.volume=m.on?.18:1;if(m.cmd==='speed')video.playbackRate=m.v;if(m.cmd==='fit')video.style.objectFit=m.fill?'fill':'contain';state();return {};},
  stop(){token='';clearInterval(beat);video.removeAttribute('src');video.load();video.style.display='none';return {};},
  place(m){const s=video.style;if(m.w){s.inset='auto';s.left=m.x+'px';s.top=m.y+'px';s.width=m.w+'px';s.height=m.h+'px';}else{s.inset='0';s.left=s.top='0';s.width=s.height='100%';}if(m.ground)document.documentElement.style.background=m.ground;return {};},
  // Two televisions that are not there. The film of one of them only counts.
  tvs:async()=>{await new Promise(ok=>setTimeout(ok,900));return {list:[{id:'cast:1',kind:'cast',name:'تليفزيون الصالة'},{id:'dlna:2',kind:'dlna',name:'Samsung QLED 65'},{id:'browser::0',kind:'browser',name:'x'}]};},
  tv(m){local.stop();far={token:m.token,t:m.at,d:m.live?0:m.whole||5400,v:30,playing:false,want:true,wait:true,started:false,error:m.tv==='dlna:2'&&m.live?'format':'',ended:false};if(m.tv.startsWith('browser'))tell('tv-code',{token:m.token,at:'http://192.168.1.7:8080',code:'482913'});else setTimeout(()=>{if(far&&!far.error)Object.assign(far,{playing:true,wait:false,started:true});},800);clearInterval(beat);beat=setInterval(()=>{if(far){if(far.playing)far.t+=.5;tell('tv',far);}},500);return {};},
  'tv-do'(m){if(m.cmd==='seek')far.t=m.v;if(m.cmd==='louder')far.v=Math.max(0,Math.min(100,far.v+m.v));if(m.cmd==='play'||m.cmd==='pause'){far.want=far.playing=m.cmd==='play';}tell('tv',far);return {};},'tv-stop'(){far=null;return {};},mirror:()=>({ok:false}),
  mind(m){if('key' in m)sessionStorage.setItem('mind',m.key);return {key:sessionStorage.getItem('mind')||''};},
  level:m=>({v:Math.max(0,Math.min(1,.5+m.by))}),shrink:()=>({ok:false})
 };
 (port.sent=[]);port.postMessage=async raw=>{const m=JSON.parse(raw);port.sent.push(m);let r={};try{r=local[m.op]?await local[m.op](m):['signal','accounts','join','part','cloud','share-film'].includes(m.op)?await (await fetch('/__shell',{method:'POST',body:raw})).json():{};}catch(e){r={error:'line'};}back({...r,id:m.id});};
}
