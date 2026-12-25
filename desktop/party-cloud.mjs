// The host's own room on the internet. Its key stays in the folder of the user, and never reaches the pages of the app.
import {readFile,writeFile} from 'node:fs/promises';
const WORDS={403:'مفتاح الخادم مش مظبوط',409:'في غرفة مفتوحة بالفعل. استنى ثواني وجرّب تاني',507:'خلص الاستهلاك المجاني للشهر ده. المشاهدة على نفس الشبكة شغالة عادي'};
export function partyCloud(file,ask=fetch){
 const kept=async()=>{try{const v=JSON.parse(await readFile(file,'utf8'));return check(v.address,v.key);}catch{return null;}};
 function check(address,key){const u=new URL(address);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||!/^[0-9a-f]{64}$/.test(key))throw Error('أدخل عنوان HTTPS ومفتاح الخادم');return {address:u.origin,key};}
 async function call({address,key},path){
  let r;try{r=await ask(address+path,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(12000)});}catch{throw Error('تعذّر الاتصال بخادم المشاهدة. تأكد من الإنترنت');}
  if(!r.ok)throw Error(WORDS[r.status]||'خادم المشاهدة مش بيرد دلوقتي');return r.json();
 }
 return {
  async state(){const c=await kept();if(!c)return {ready:false};try{const {used,limit}=await call(c,'/usage');return {ready:true,used,limit};}catch(e){return {ready:true,error:e.message};}},
  async open({address,key}={}){
   const c=address?check(address,key):await kept();if(!c)throw Error('أدخل عنوان HTTPS ومفتاح الخادم');
   const {owner,invite}=await call(c,'/create');if(address)await writeFile(file,JSON.stringify(c),{mode:0o600});
   return {base:c.address,owner,invite};
  }};
}
