/** One file with everything a person set up, locked with a password of theirs.
 *  Layout: magic · length · header (JSON) · locked, compressed parts · seal. The header holds a locked summary,
 *  so a wrong password is known at once; the seal at the end proves that nothing in the file was changed. */
import crypto from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {open,rename,rm,stat} from 'node:fs/promises';
import {Readable,Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {createGzip,createGunzip} from 'node:zlib';
import {join} from 'node:path';
import {Worker} from 'node:worker_threads';
import {once} from 'node:events';

const MAGIC=Buffer.from('AZUREBK1'),SEAL=16,MAX=12*1024**3;
export const MIN_PASSWORD=8;
const said=(message,reason)=>Object.assign(Error(message),{reason});
const derive=(password,salt)=>new Promise((ok,fail)=>crypto.scrypt(String(password).normalize('NFC'),salt,64,{N:2**16,r:8,p:1,maxmem:128*1024*1024},(e,key)=>e?fail(e):ok({summary:key.subarray(0,32),body:key.subarray(32)})));

/** `parts`: [{name, data} | {name, path}]. The file appears under its name only when it is complete. */
export async function writeBackup({file,password,summary,parts,onProgress=()=>{},signal}){
  if(String(password||'').length<MIN_PASSWORD)throw said('كلمة المرور قصيرة','short');
  const salt=crypto.randomBytes(16),iv=crypto.randomBytes(12),siv=crypto.randomBytes(12),keys=await derive(password,salt);
  const lock=crypto.createCipheriv('aes-256-gcm',keys.summary,siv),sealed=Buffer.concat([lock.update(JSON.stringify(summary),'utf8'),lock.final()]);
  const b=x=>x.toString('base64'),head=Buffer.from(JSON.stringify({v:1,salt:b(salt),iv:b(iv),summary:{iv:b(siv),tag:b(lock.getAuthTag()),data:b(sealed)}})),size=Buffer.alloc(4);size.writeUInt32BE(head.length);
  const sizes=await Promise.all(parts.map(async p=>p.path?(await stat(p.path)).size:p.data.length)),total=sizes.reduce((a,n)=>a+n,0)||1;let done=0;
  const cipher=crypto.createCipheriv('aes-256-gcm',keys.body,iv);cipher.setAAD(head);
  async function* stream(){
    for(const [i,p] of parts.entries()){
      const name=Buffer.from(JSON.stringify({name:p.name,size:sizes[i]})),n=Buffer.alloc(4);n.writeUInt32BE(name.length);yield n;yield name;let sent=0;
      for await(const chunk of p.path?createReadStream(p.path,{highWaterMark:1<<20}):[p.data]){sent+=chunk.length;done+=chunk.length;yield chunk;onProgress(Math.min(1,done/total));}
      if(sent!==sizes[i])throw Error('تغير ملف أثناء الحفظ');
    }
  }
  const temp=file+'.part',out=createWriteStream(temp,{mode:0o600});
  try{
    out.write(MAGIC);out.write(size);out.write(head);
    await pipeline(Readable.from(stream()),createGzip({level:5}),cipher,new Transform({transform(c,_e,ok){ok(null,c);},flush(ok){ok(null,cipher.getAuthTag());}}),out,{signal});
    await rename(temp,file);
  }catch(error){out.destroy();await rm(temp,{force:true}).catch(()=>{});throw error;}
  return {size:(await stat(file)).size};
}
/** Opens a file: its summary at once, and `extract` for what is inside. */
export async function openBackup({file,password}){
  const h=await open(file,'r').catch(()=>{throw said('الملف غير موجود','missing');});let head,start,end;
  try{
    const first=Buffer.alloc(12);await h.read(first,0,12,0);const n=first.readUInt32BE(8);end=(await h.stat()).size-SEAL;start=12+n;
    if(!first.subarray(0,8).equals(MAGIC)||n>200000||start>=end)throw said('هذا ليس ملف نسخة احتياطية من Infinity','format');
    head=Buffer.alloc(n);await h.read(head,0,n,12);
  }finally{await h.close();}
  let info;try{info=JSON.parse(head);}catch{throw said('الملف تالف','damaged');}
  if(info.v!==1)throw said('أنشئ الملف بإصدار أحدث. حدث التطبيق أولا','newer');
  const b=x=>Buffer.from(String(x),'base64'),keys=await derive(password,b(info.salt));let summary;
  try{const d=crypto.createDecipheriv('aes-256-gcm',keys.summary,b(info.summary.iv));d.setAuthTag(b(info.summary.tag));summary=JSON.parse(Buffer.concat([d.update(b(info.summary.data)),d.final()]).toString('utf8'));}
  catch{throw said('كلمة المرور غير صحيحة','password');}
  /** `target(name,size)` gives a path to write to, 'memory', or nothing to skip. Whoever calls must use none of it unless this ends well. */
  async function extract(target,{onProgress=()=>{},signal,max=MAX}={}){
    const tag=Buffer.alloc(SEAL),t=await open(file,'r');try{await t.read(tag,0,SEAL,end);}finally{await t.close();}
    const d=crypto.createDecipheriv('aes-256-gcm',keys.body,b(info.iv));d.setAAD(head);d.setAuthTag(tag);
    const kept={};let hold=Buffer.alloc(0),stage='length',need=4,part=null,left=0,sink=null,all=0,read=0;
    const close=async()=>{if(!sink)return;const s=sink;sink=null;if(s.bytes)kept[part.name]=Buffer.concat(s.bytes);else await new Promise((ok,fail)=>{s.once('error',fail);s.end(ok);});};
    async function eat(chunk){
      while(chunk.length||stage==='data'&&!left){
        if(stage==='data'){
          const piece=chunk.subarray(0,left);chunk=chunk.subarray(piece.length);left-=piece.length;
          if(piece.length&&sink){if(sink.bytes)sink.bytes.push(Buffer.from(piece));else if(!sink.write(piece))await once(sink,'drain');}
          if(!left){await close();stage='length';need=4;hold=Buffer.alloc(0);}
          continue;
        }
        const take=chunk.subarray(0,need-hold.length);chunk=chunk.subarray(take.length);hold=Buffer.concat([hold,take]);if(hold.length<need)return;
        if(stage==='length'){need=hold.readUInt32BE(0);if(!need||need>4096)throw said('الملف تالف','damaged');hold=Buffer.alloc(0);stage='name';continue;}
        part=JSON.parse(hold);left=part.size;all+=left;if(!Number.isSafeInteger(left)||left<0||all>max)throw said('الملف تالف','damaged');
        const to=target(part.name,left);if(to==='memory'&&left>64*1024*1024)throw said('الملف تالف','damaged');
        sink=to==='memory'?{bytes:[]}:to?createWriteStream(to,{mode:0o600}):null;sink?.on?.('error',()=>{});stage='data';hold=Buffer.alloc(0);
      }
    }
    try{
      await pipeline(createReadStream(file,{start,end:end-1,highWaterMark:1<<20}),new Transform({transform(c,_e,ok){read+=c.length;onProgress(Math.min(1,read/(end-start)));ok(null,c);}}),d,createGunzip(),async source=>{for await(const chunk of source)await eat(chunk);},{signal});
      if(stage!=='length'||hold.length)throw said('الملف تالف','damaged');
    }catch(error){sink?.destroy?.();if(error.name==='AbortError'||error.reason||error.code==='ENOSPC')throw error;throw said('الملف تالف أو ناقص','damaged');}
    return kept;
  }
  return {summary,extract};
}
/** A steady copy of a database that is in use. It is one snapshot, so writing goes on meanwhile without starting it over,
 *  and it is made on another thread, so the app does not stand still. */
export function copyLive(from,to){
  return new Promise((ok,fail)=>{
    const w=new Worker(`const {workerData:d}=require('node:worker_threads'),{DatabaseSync}=require('node:sqlite'),db=new DatabaseSync(d.from,{readOnly:true,timeout:5000});try{db.prepare('VACUUM INTO ?').run(d.to);}finally{db.close();}`,{eval:true,workerData:{from,to},execArgv:[]});
    w.once('error',fail);w.once('exit',code=>code?fail(Error('copy stopped')):ok());
  });
}
/** Whether a restored database is whole. */
export async function soundDatabase(file){
  const {DatabaseSync}=await import('node:sqlite');let db;
  try{db=new DatabaseSync(file,{readOnly:true});return db.prepare('PRAGMA quick_check(1)').get()?.quick_check==='ok';}catch{return false;}finally{db?.close();}
}
export const partPath=(dir,name)=>join(dir,name.replace('/','__'));
