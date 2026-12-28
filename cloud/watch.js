// The page of a link: a shared title, or the invitation to an evening. What it leads to stands behind the #, so it never reaches the server.
// Nothing is watched here: the page opens the app, or offers it.
const $=s=>document.querySelector(s),code=location.hash.slice(1),evening=/^(?:[0-9a-f]{48}|[0-9a-f]{64})$/.test(code);
const phone=/Android/.test(navigator.userAgent),windows=/Windows/.test(navigator.userAgent),from='https://github.com/Ahmedelbehiry10/azure-iptv-studio/releases';
function offer(link){
 const open=$('#open'),get=$('#get');open.href='infinity-studio://open?link='+encodeURIComponent(link);
 // A phone goes to the app by itself. Without the app nothing happens, and the page offers it.
 if(phone){get.href=from+'/download/tv/Infinity_Phone.apk';setTimeout(()=>{location.href=open.href;},60);}
 else if(windows&&!evening)get.href=from;
 else{open.hidden=true;get.hidden=true;$('#why').textContent=evening?'افتح الرابط من هاتف أو جهاز لوحي بنظام أندرويد':'التطبيق متاح لأجهزة أندرويد وويندوز';}
}
try{
 if(evening)offer(location.origin+'/#'+code);
 else{
  const [v,k,t,y,s,e]=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))));if(v!==1||typeof t!=='string')throw 0;
  const n=x=>Number.isInteger(x)&&x>0?x:0;$('h1').textContent=t.slice(0,120);
  $('#what').textContent=k==='c'?'قناة':[k==='s'?'مسلسل':'فيلم',n(y)||'',n(e)?`الموسم ${n(s)||1} · الحلقة ${n(e)}`:''].filter(Boolean).join(' · ');offer('?w='+code);
 }
}catch{$('h1').textContent='هذا الرابط ناقص';$('#what').textContent='اطلب من صديقك إرساله مجددا';for(const id of ['#open','#get','#why'])$(id).hidden=true;}
