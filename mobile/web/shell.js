/* What the Android shell does for the app, as far as a browser can do it: a guest needs only the line to the room and the screen kept awake. */
let lock=null,wanted=false;
async function hold(){if(!wanted||lock||document.hidden)return;try{lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>{lock=null;});}catch{lock=null;}}
document.addEventListener('visibilitychange',hold);
export const shell={
 native:false,
 get small(){return !!document.pictureInPictureEnabled;},
 async signal(base,seat,body,ms=9000){
  const {action}=JSON.parse(body),r=await fetch('/signal',{method:'POST',headers:{'Content-Type':'application/json','X-Seat':seat},body,keepalive:action==='leave',signal:AbortSignal.timeout(ms)});return {status:r.status,text:await r.text()};
 },
 awake(on){wanted=on;if(on)void hold();else{lock?.release().catch(()=>{});lock=null;}}
};
