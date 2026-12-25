const mime='video/webm;codecs="vp8,opus"';
export function onlineParty(address,secret,film,onFailure,onNotice){
 const endpoint=new URL(address);
 if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.pathname!=='/'||endpoint.search||endpoint.hash||!secret)throw Error('أدخل عنوان HTTPS ومفتاح الخادم');
 if(!window.MediaRecorder?.isTypeSupported(mime))throw Error('الجهاز ده مش بيدعم البث عبر الإنترنت');
 const base=endpoint.origin;
 let revision=0,recorder,owner,closed=false,busy=false;
 async function request(action,token,data={},headers={}){
  const binary=data instanceof Blob;
  const response=await fetch(base+'/'+action,{method:'POST',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',
   headers:{Authorization:'Bearer '+token,'Content-Type':binary?'application/octet-stream':'application/json',...headers},
   body:binary?data:JSON.stringify(data),keepalive:action==='stop',signal:AbortSignal.timeout(data?.data?.op==='send'?30000:8500)});
  if(!response.ok)throw Error(response.status===409?'الخادم مشغول أو ترتيب البث غير متاح':'تعذّر الاتصال بخادم المشاهدة');
  return response.json();
 }
 function halt(){
  const old=recorder;recorder=null;
  if(old&&old.state!=='inactive')old.stop();
 }
 function begin(generation){
  halt();
  const stream=film();if(!stream)return;
  if(!stream.getAudioTracks().length)return onNotice('الفيديو ده من غير صوت، ومش هيوصل لضيوف الإنترنت');
  const current=recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:1800000,audioBitsPerSecond:96000});
  let seq=0,queued=0,chain=Promise.resolve();
  current.ondataavailable=({data})=>{
   if(current!==recorder||!data.size)return;
   if(++queued>6)return onFailure('سرعة الرفع غير كافية، توقف البث');
   chain=chain.then(async()=>{
    if(current!==recorder)return;
    await request('part',owner,data,{'X-Generation':String(generation),'X-Sequence':String(seq++)});
    queued--;
   }).catch(()=>{if(current===recorder)onFailure('تعذر رفع البث')});
  };
  current.onerror=()=>{if(current===recorder)onFailure('تعذّر ترميز البث')};
  current.start(1000);
 }
 return {
  halt,
  async api(action,token,data){
   if(action==='create'){
    const info=await request(action,secret);
    secret='';owner=info.owner;
    return {owner,url:base+'/#'+info.invite};
   }
   if(action==='stop'){closed=true;halt()}
   const startRevision=revision;
   const result=await request(action,token,data);
   if(action==='poll'&&startRevision===revision&&!busy&&!result.members.some(g=>g.approved))halt();
   return result;
  },
  async approve(id){
   if(busy||closed)return;
   busy=true;revision++;halt();
   try{
    const {generation}=await request('approve',owner,{id});
    if(!closed)begin(generation);
   }catch{if(!closed)onFailure('تعذر بدء البث')}
   finally{busy=false;revision++}
  }
 };
}
