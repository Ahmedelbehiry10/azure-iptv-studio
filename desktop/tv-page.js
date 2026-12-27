/* Runs in the browser of the television. Written for old ones too: no arrow functions, no fetch. */
(function(){
  var set=window.AZURE,v=document.getElementById('v'),msg=document.getElementById('msg'),hls=null,failed=false,blank=false,track=null;
  function post(path,body,done){var x=new XMLHttpRequest();x.open('POST',path);x.setRequestHeader('Content-Type','application/x-www-form-urlencoded');x.onload=function(){if(done)done(x.responseText);};x.send(body||'');}
  function text(url){
    if(track){v.removeChild(track);track=null;}if(!url)return;
    track=document.createElement('track');track.kind='subtitles';track.src=url;track.srclang='ar';track['default']=true;v.appendChild(track);
    if(v.textTracks&&v.textTracks[0])v.textTracks[0].mode='showing';
  }
  function load(url,at,list,words){
    failed=false;msg.textContent='';if(hls){hls.destroy();hls=null;}
    if(list&&!v.canPlayType('application/vnd.apple.mpegurl')&&window.Hls&&Hls.isSupported()){hls=new Hls();hls.on(Hls.Events.ERROR,function(e,d){if(d.fatal)fail();});hls.loadSource(url);hls.attachMedia(v);}else v.src=url;
    text(words);
    v.onloadedmetadata=function(){try{if(at&&isFinite(v.duration))v.currentTime=at;}catch(e){}go();};
  }
  function go(){var p=v.play();if(p&&p['catch'])p['catch'](function(){msg.textContent='Press OK / Play · اضغط OK أو تشغيل';});}
  function fail(){if(failed)return;failed=true;msg.textContent='One moment · لحظة، جار تجهيز صيغة أخرى';report();}
  function obey(o){
    if(o.load)load(o.load,o.at,o.list,o.text);
    if(o.play)go();if(o.pause)v.pause();
    if(typeof o.seek==='number')try{v.currentTime=o.seek;}catch(e){}
    if(typeof o.volume==='number'){v.volume=Math.max(0,Math.min(1,o.volume/100));if(o.volume>0)v.muted=false;}
    if(typeof o.mute==='number')v.muted=!!o.mute;
    if(typeof o.captions==='number'&&v.textTracks&&v.textTracks[0])v.textTracks[0].mode=o.captions?'showing':'hidden';
  }
  function report(){
    var d=v.duration;
    post('state','p='+(v.currentTime||0)+(isFinite(d)&&d>0?'&d='+d:'')+'&paused='+(v.paused?1:0)+'&busy='+(!v.paused&&v.readyState<3?1:0)+'&ended='+(v.ended?1:0)+'&v='+Math.round(v.volume*100)+'&m='+(v.muted?1:0)+'&error='+(failed?1:0),function(t){var a=[];try{a=JSON.parse(t);}catch(e){}for(var i=0;i<a.length;i++)obey(a[i]);});
  }
  // Sound without a picture means that this browser does not know the video format. A radio channel has none in any form.
  v.onplaying=function(){if(!v.videoWidth&&!blank){blank=true;fail();return;}msg.textContent='';post('ready');};v.onerror=fail;
  load(set.url,set.at,set.list,set.text);setInterval(report,1000);
})();
