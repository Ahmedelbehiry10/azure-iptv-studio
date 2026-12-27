// The page of a shared title. Its name stands behind the # of the link, so it never reaches the server.
try{
 const code=location.hash.slice(1),[v,k,t,y,s,e]=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))));
 if(v===1&&typeof t==='string'){
  document.querySelector('h1').textContent=t.slice(0,120);const n=x=>Number.isInteger(x)&&x>0?x:0;
  document.querySelector('#what').textContent=k==='c'?'قناة':[k==='s'?'مسلسل':'فيلم',n(y)||'',n(e)?`الموسم ${n(s)||1} · الحلقة ${n(e)}`:''].filter(Boolean).join(' · ');
  document.querySelector('#open').href='infinity-studio://open?link='+encodeURIComponent('?w='+code);
 }
}catch{document.querySelector('h1').textContent='هذا الرابط ناقص';document.querySelector('#what').textContent='اطلب من صديقك إرساله مجددا';document.querySelector('#open').hidden=true;}
