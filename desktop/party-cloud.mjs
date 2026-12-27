// The host's own room on the internet. Its key stays in the folder of the user, and never reaches the pages of the app.
import {readFile,rm,writeFile} from 'node:fs/promises';
const WORDS={403:'مفتاح الخادم غير صحيح',409:'توجد غرفة مفتوحة بالفعل. انتظر لحظات ثم أعد المحاولة',507:'انتهت الحصة المجانية لهذا الشهر. المشاهدة على الشبكة نفسها متاحة'};
export function partyCloud(file,ask=fetch){
 const kept=async()=>{try{const v=JSON.parse(await readFile(file,'utf8'));return check(v.address,v.key);}catch{return null;}};
 function check(address,key){let u;try{u=new URL(String(address||'').trim());}catch{throw Error('أدخل عنوان HTTPS ومفتاح الخادم');}key=String(key||'').trim().toLowerCase();if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||!/^[0-9a-f]{64}$/.test(key))throw Error('أدخل عنوان HTTPS ومفتاح الخادم');return {address:u.origin,key};}
 async function call({address,key},path){
  let r;try{r=await ask(address+path,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(12000)});}catch{throw Error('تعذر الاتصال بخادم المشاهدة. تأكد من الإنترنت');}
  if(!r.ok)throw Error(WORDS[r.status]||'خادم المشاهدة لا يستجيب الآن');return r.json();
 }
 return {
  /** For a backup: what is kept, and the same back into another folder when it has the right shape. */
  kept,async seal(v,to){const c=check(v?.address,v?.key);await writeFile(to,JSON.stringify(c),{mode:0o600});},
  async state(){const c=await kept();if(!c)return {ready:false};try{const {used,limit}=await call(c,'/usage');return {ready:true,address:c.address,used,limit};}catch(e){return {ready:true,address:c.address,error:e.message};}},
  /** What the user typed is tried first, and kept only if it works. The kept key goes to no other address. */
  async save({address,key}={}){
   if(!key){const old=await kept();if(old&&check(address,old.key).address===old.address)key=old.key;}
   const c=check(address,key),{used,limit}=await call(c,'/usage');await writeFile(file,JSON.stringify(c),{mode:0o600});return {ready:true,address:c.address,used,limit};
  },
  async forget(){await rm(file,{force:true});return {ready:false};},
  async open({address,key}={}){
   const c=address?check(address,key):await kept();if(!c)throw Error('أدخل عنوان HTTPS ومفتاح الخادم');
   const {owner,invite}=await call(c,'/create');if(address)await writeFile(file,JSON.stringify(c),{mode:0o600});
   return {base:c.address,owner,invite};
  }};
}
