// The Android shell, played by the server of mobile/dev.mjs, so that the whole app runs in a browser while it is being made.
if(!globalThis.InfinityShell){
 const port=globalThis.InfinityShell={},video=document.createElement('video');video.id='dev-film';video.style.cssText='position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#000;z-index:-1;display:none';
 document.documentElement.append(video);let token='',live=false,beat=0,far=null;
 const back=x=>port.onmessage?.({data:JSON.stringify(x)}),tell=(event,o)=>back({event,text:typeof o==='string'?o:JSON.stringify(o)});
 const state=()=>{if(token)tell('film',{token,t:video.currentTime,d:live?0:video.duration||0,b:video.buffered.length?video.buffered.end(video.buffered.length-1):0,playing:!video.paused&&!video.ended&&video.readyState>2,want:!video.paused,wait:!video.error&&video.readyState<3,ended:video.ended&&!live,started:video.readyState>1,w:video.videoWidth,h:video.videoHeight,error:video.error?'line':''});};
 for(const e of ['play','pause','playing','waiting','ended','error','loadedmetadata','seeked'])video.addEventListener(e,state);
 const kept=[];let coming=0;const bring=()=>{tell('saves',kept);clearInterval(coming);coming=setInterval(()=>{const s=kept.find(s=>s.state==='run')||kept.find(s=>s.state==='wait');if(!s)return clearInterval(coming);s.state='run';s.speed=9e6;s.got=Math.min(s.size,s.got+s.size/12);if(s.got>=s.size){s.state='done';s.speed=0;}tell('saves',kept);},400);};
 const local={
  ready:()=>({link:'',small:true}),
  async play(m){token='';live=!!m.live;video.loop=live;const r=await (await fetch('/__shell',{method:'POST',body:JSON.stringify(m)})).json();if(r.error)return r;token=m.token;video.src='/__film?u='+encodeURIComponent(r.address);video.style.display='block';video.currentTime=m.at||0;video.play().catch(()=>{video.muted=true;video.play().catch(()=>{});});clearInterval(beat);beat=setInterval(state,500);
   setTimeout(()=>tell('tracks',{token,audio:[{k:'1:0',lang:'العربية',name:'',codec:'mp4a-latm',ch:2,h:0,on:true,can:true},{k:'2:0',lang:'الإنجليزية',name:'',codec:'ac3',ch:6,h:0,on:false,can:true}],text:[{k:'3:0',lang:'العربية',name:'',codec:'x-subrip',ch:0,h:0,on:false,can:true}],video:[{k:'0:0',lang:'',name:'',codec:'avc',ch:0,h:1080,on:true,can:true}]}),600);return {};},
  film(m){if(m.cmd==='play')video.play();if(m.cmd==='pause')video.pause();if(m.cmd==='seek')video.currentTime=m.t;if(m.cmd==='duck')video.volume=m.on?.18:1;if(m.cmd==='speed')video.playbackRate=m.v;if(m.cmd==='fit')video.style.objectFit=m.fill?'fill':'contain';state();return {};},
  stop(){token='';clearInterval(beat);video.removeAttribute('src');video.load();video.style.display='none';return {};},
  place(m){const s=video.style;if(m.w){s.inset='auto';s.left=m.x+'px';s.top=m.y+'px';s.width=m.w+'px';s.height=m.h+'px';}else{s.inset='0';s.left=s.top='0';s.width=s.height='100%';}if(m.ground)document.documentElement.style.background=m.ground;return {};},
  // Two televisions that are not there. The film of one of them only counts.
  tvs:async()=>{await new Promise(ok=>setTimeout(ok,900));return {list:[{id:'cast:1',kind:'cast',name:'تلفاز غرفة المعيشة'},{id:'dlna:2',kind:'dlna',name:'Samsung QLED 65'},{id:'browser::0',kind:'browser',name:'x'}]};},
  tv(m){local.stop();far={token:m.token,t:m.at,d:m.live?0:m.whole||5400,v:30,playing:false,want:true,wait:true,started:false,error:m.tv==='dlna:2'&&m.live?'format':'',ended:false};if(m.tv.startsWith('browser'))tell('tv-code',{token:m.token,at:'http://192.168.1.7:8080',code:'482913'});else setTimeout(()=>{if(far&&!far.error)Object.assign(far,{playing:true,wait:false,started:true});},800);clearInterval(beat);beat=setInterval(()=>{if(far){if(far.playing)far.t+=.5;tell('tv',far);}},500);return {};},
  'tv-do'(m){if(m.cmd==='seek')far.t=m.v;if(m.cmd==='louder')far.v=Math.max(0,Math.min(100,far.v+m.v));if(m.cmd==='play'||m.cmd==='pause'){far.want=far.playing=m.cmd==='play';}tell('tv',far);return {};},'tv-stop'(){far=null;return {};},mirror:()=>({ok:false}),
  mind(m){if('key' in m)sessionStorage.setItem('mind',m.key);return {key:sessionStorage.getItem('mind')||''};},
  // Ears that hear what a trial wrote down for them, and a voice that takes its time.
  async listen(){const text=(port.words||[]).shift();if(text===undefined)return {text:'',why:'quiet'};tell('heard',text.split(' ')[0]);await new Promise(ok=>setTimeout(ok,300));return {text,why:''};},
  speak:m=>new Promise(ok=>{(port.spoken||=[]).push(m.text);setTimeout(()=>ok({}),250);}),
  // Films that come down in a few steps, and hold only a number.
  'save-offers':async m=>{await new Promise(ok=>setTimeout(ok,300));return {offers:Number(m.i)%2?{list:[{h:1080,rate:5e6,real:4.2e6},{h:720,rate:25e5,real:22e5},{h:480,rate:12e5,real:11e5}],size:0}:{list:[],size:21e8}};},
  saves:()=>({list:kept}),save(m){const id=(m.account+m.type+m.i).toLowerCase();let s=kept.find(s=>s.id===id);if(!s)kept.push(s={id,title:m.title,row:m.row,at:Date.now(),got:0,size:1.4e9,speed:0,why:''});s.state='wait';bring();return {};},
  'save-do'(m){const s=kept.find(s=>s.id===m.save);if(m.cmd==='remove')kept.splice(kept.indexOf(s),1);else if(s&&s.state!=='done'){s.state=m.cmd==='rest'?'rest':'wait';s.speed=0;}bring();return {};},
  level:m=>({v:Math.max(0,Math.min(1,.5+m.by))}),shrink:()=>({ok:false})
 };
 // The line between a television and a phone that are both pages of this server.
 if(/[?&](?:tv|far)\b/.test(location.search))setInterval(async()=>{for(const m of await (await fetch('/__line?to='+(/[?&]tv\b/.test(location.search)?'tv':'phone'))).json().catch(()=>[]))back(m);},120);
 (port.sent=[]);port.postMessage=async raw=>{const m=JSON.parse(raw);if(/[?&]tv\b/.test(location.search))m.tv??=true;port.sent.push(m);let r={};try{r=local[m.op]?await local[m.op](m):['signal','accounts','join','part','cloud','share-film','studio','apps','gift','renewal'].includes(m.op)||/^(?:hub|home)/.test(m.op)?await (await fetch('/__shell',{method:'POST',body:JSON.stringify(m)})).json():{};if(m.op==='studio'&&m.cmd==='track'){port.picked={...port.picked,[m.kind]:m.k};if(m.kind==='text')tell('studio-words',{token:port.shared,words:m.k==='off'?'':'سطر من ترجمة الفيلم'});}
  if(m.op==='share-film'&&m.studio){port.shared=m.studio;setTimeout(()=>tell('studio-tracks',{token:m.studio,audio:[{k:'1:0',lang:'العربية',name:'',codec:'mp4a-latm',ch:2,on:true,can:true},{k:'2:0',lang:'الإنجليزية',name:'',codec:'ac3',ch:6,on:false,can:true}],text:[{k:'3:0',lang:'العربية',name:'',codec:'x-subrip',ch:0,on:false,can:true}],video:[]}),700);clearInterval(port.deck);port.deck=setInterval(async()=>{const d=await (await fetch('/__deck')).json();if(d.token)tell('studio',d);},400);}if(m.op==='share-stop')clearInterval(port.deck);}catch(e){r={error:'line'};}back({...r,id:m.id});};
}
