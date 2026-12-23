import {driveUploads} from './drive-upload.mjs';
import {spawn} from 'node:child_process';
import {mkdir, readFile as readPlain, writeFile, rename, rm, chmod, appendFile} from 'node:fs/promises';
import {createWriteStream} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';

const remote='azureMedia', api='https://www.googleapis.com/drive/v3/files';
const exe=process.versions.electron&&process.resourcesPath&&import.meta.url.includes('app.asar')?join(process.resourcesPath,'tools','rclone.exe'):fileURLToPath(new URL('../tools/'+(process.platform==='win32'?'rclone.exe':'rclone'),import.meta.url));
const validId=id=>typeof id==='string'&&/^[\w-]{1,200}$/.test(id);
const folderType='application/vnd.google-apps.folder';
export function driveLibrary(directory,{binary=exe,fetchImpl=fetch,run=runHelper,library}={}){
  const config=join(directory,'google-drive.conf');
  const writer=join(directory,'google-drive-upload.conf'),refresh=new Map();
  let pending,authorization,pendingWrite,uploadLabel='';
  // rclone configs hold the Google OAuth refresh token. In the desktop app they are kept
  // encrypted with Windows DPAPI as <name>.protected; plaintext exists only while rclone
  // itself runs a token refresh, and is sealed again right after.
  const protector=()=>{const p=globalThis.__azureKeyProtector;try{return p?.available?.()?p:null;}catch{return null;}};
  const sealedPath=file=>file+'.protected';
  async function seal(file,text){
    const p=protector();if(!p)return false;
    const box=await p.encrypt(Buffer.from(text,'utf8'));
    if((await p.decrypt(box)).toString('utf8')!==text)throw Error('تعذر حماية بيانات Google Drive');
    const tmp=sealedPath(file)+'.'+randomUUID()+'.tmp';
    await writeFile(tmp,box,{mode:0o600});await rename(tmp,sealedPath(file));
    await Promise.all([file,file+'.old'].map(f=>rm(f,{force:true})));
    return true;
  }
  const sealing=new Map();
  async function readFile(file){
    const p=protector();
    if(p){
      try{return (await p.decrypt(await readPlain(sealedPath(file)))).toString('utf8');}catch(error){if(error?.code!=='ENOENT')throw error;}
      // First run after the update: move an existing plaintext config into the protected file.
      const text=await readPlain(file,'utf8');
      if(!file.endsWith('.tmp')){if(!sealing.has(file))sealing.set(file,seal(file,text).catch(()=>false).finally(()=>sealing.delete(file)));await sealing.get(file);}
      return text;
    }
    return readPlain(file,'utf8');
  }
  // Gives rclone a plaintext copy for one command, then seals what it wrote back.
  async function withPlain(file,task){
    if(!protector())return task();
    const text=await readFile(file);
    await writeFile(file,text,{mode:0o600});
    try{await task();}finally{
      const after=await readPlain(file,'utf8').catch(()=>text);
      await seal(file,after).catch(async()=>{await rm(file,{force:true});});
    }
  }
  async function writableFile(){
    for(const file of [writer,config])try{
      if(/^scope\s*=.*\bdrive\.file\b/m.test(await readFile(file,'utf8'))&&(await token(file)).access_token)return file;
    }catch{}
    return null;
  }
  async function token(file=config){
    const contents=await readFile(file,'utf8');
    const match=/^token\s*=\s*(\{[^\r\n]+\})\s*$/m.exec(contents);
    if(!match)throw Error('Google Drive غير متصل');
    return JSON.parse(match[1]);
  }
  async function connected(){return Boolean(await token().then(t=>t.refresh_token||t.access_token).catch(()=>false));}
  async function canUpload(){return Boolean(await writableFile());}
  function connect(openBrowser,writing=false){
    if(writing&&uploads.active())throw Error('انتظر اكتمال الرفع الحالي قبل تغيير حساب الوجهة');
    if(pending)return pendingWrite===writing?pending:pending.then(()=>connect(openBrowser,writing));
    const destination=writing?writer:config,tmp=destination+'.'+randomUUID()+'.tmp';
    authorization=new AbortController();pendingWrite=writing;
    const signal=authorization.signal;
    pending=(async()=>{
      await mkdir(directory,{recursive:true,mode:0o700});
      await run(binary,['config','create',remote,'drive','scope',writing?'drive.file':'drive.readonly','config_is_local','true','config_team_drive','false','config_auth_no_browser','true','--config',tmp],{signal,onLink:openBrowser,timeout:240000});
      const t=await token(tmp);if(!t.access_token)throw Error('تعذر إتمام تسجيل الدخول إلى Google Drive');
      let display='';
      if(writing){
        const auth={Authorization:'Bearer '+t.access_token};
        const checked=await fetchImpl(api+'?pageSize=1&fields=nextPageToken',{headers:auth,signal});
        await checked.body?.cancel();if(!checked.ok)throw Error('تعذر تفعيل صلاحية رفع الملفات إلى Google Drive · HTTP '+checked.status);
        try{const info=await fetchImpl('https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)',{headers:auth,signal:AbortSignal.any([signal,AbortSignal.timeout(3500)])});if(info.ok){const {user}=await info.json();display=user?.emailAddress||user?.displayName||'';}else await info.body?.cancel();}catch{}
      }
      if(writing&&display)await appendFile(tmp,'\n# azure-upload-account: '+display.replace(/[\r\n]/g,' ').slice(0,220)+'\n');
      signal.throwIfAborted();await chmod(tmp,0o600);
      if(!await seal(destination,await readPlain(tmp,'utf8')))await rename(tmp,destination);
      if(writing)uploadLabel=display;
      return true;
    })().finally(async()=>{await rm(tmp,{force:true}).catch(()=>{});pending=null;authorization=null;});
    return pending;
  }
  async function disconnect(){uploads.cancelAll();authorization?.abort();await pending?.catch(()=>{});await Promise.allSettled(refresh.values());await Promise.all([writer,config].flatMap(f=>[f,f+'.old',sealedPath(f)]).map(f=>rm(f,{force:true})));uploadLabel='';}
  async function access(force=false,file=config){
    let t=await token(file);
    if(force||Date.parse(t.expiry)<Date.now()+90000){
      if(!refresh.has(file))refresh.set(file,withPlain(file,()=>run(binary,[...(file===writer?['lsf',remote+':','--max-depth','1','--files-only']:['about',remote+':','--json']),'--config',file],{timeout:30000})).finally(()=>refresh.delete(file)));
      await refresh.get(file);t=await token(file);
    }
    return t.access_token;
  }
  async function get(url,signal,retry=true){
    const send=async(force)=>fetchImpl(url,{headers:{Authorization:'Bearer '+await access(force)},signal});
    let res=await send(false);if(res.status===401&&retry){await res.body?.cancel();res=await send(true);}
    if(!res.ok){await res.body?.cancel();throw Error('Google Drive · HTTP '+res.status);}
    return res;
  }
  async function list(parent='root',page=''){
    if(!validId(parent)||typeof page!=='string'||page.length>2048)throw Error('مجلد غير صالح');
    const q="'"+parent+"' in parents and trashed = false";
    const params=new URLSearchParams({q,fields:'nextPageToken,files(id,name,mimeType,size)',pageSize:'150',orderBy:'folder,name',supportsAllDrives:'true',includeItemsFromAllDrives:'true'});
    if(page)params.set('pageToken',page);
    const data=await (await get(api+'?'+params,AbortSignal.timeout(25000))).json();
    return {rows:(data.files||[]).filter(f=>f.mimeType===folderType||f.mimeType?.startsWith('video/')||/\.(mp4|mkv|webm|mov|m4v|avi|ts|m2ts|mpg|mpeg|wmv)$/i.test(f.name)).map(f=>({id:f.id,name:f.name,folder:f.mimeType===folderType,size:Number(f.size)||0})),next:data.nextPageToken||''};
  }
  async function save(id,library,folder=''){
    if(!validId(id))throw Error('ملف غير صالح');
    const url=api+'/'+id;
    const meta=await (await get(url+'?supportsAllDrives=true&fields=id,name,mimeType,size,md5Checksum',AbortSignal.timeout(25000))).json();
    if(meta.mimeType===folderType||meta.id!==id)throw Error('اختر ملف فيديو');
    return library.importDrive(meta,async (tmp,signal)=>{
      const response=await get(url+'?alt=media&supportsAllDrives=true',signal);
      await pipeline(Readable.fromWeb(response.body),createWriteStream(tmp,{flags:'wx',mode:0o600}),{signal});
    },folder);
  }
  const uploads=driveUploads({access:async force=>access(force,await writableFile()),canUpload:async()=>!(pending&&pendingWrite)&&await canUpload(),fetchImpl,library});
  return {connected,canUpload,uploadAccount:async()=>uploadLabel||await readFile(writer,'utf8').then(s=>(/^# azure-upload-account: (.*)$/m.exec(s)||[])[1]||'').catch(()=>''),uploads,connect,disconnect,list,save,cancel:()=>authorization?.abort()};
}
function runHelper(binary,args,{signal,onLink,timeout=30000}={}){
  return new Promise((resolve,reject)=>{
    const child=spawn(binary,args,{stdio:['ignore','pipe','pipe'],windowsHide:true});
    let tail='',opened=false,settled=false;
    const timer=setTimeout(()=>{child.kill();done(Error('انتهت مهلة Google Drive'));},timeout);timer.unref?.();
    const abort=()=>{child.kill();done(Error('أُلغي ربط Google Drive'));};
    function done(error){if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);error?reject(error):resolve();}
    signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
    child.on('error',()=>done(Error('تعذر تشغيل أداة تسجيل الدخول إلى Google Drive')));
    for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>{
      tail=(tail+chunk.toString()).slice(-4000);
      // A full line prevents opening a partial state parameter when stderr splits a URL.
      const match=tail.match(/(http:\/\/127\.0\.0\.1:\d+\/auth\?state=[\w.-]+)(?=\s|[)'"])/);
      if(onLink&&match&&!opened){opened=true;Promise.resolve(onLink(match[1])).catch(()=>{child.kill();done(Error('تعذر فتح المتصفح'));});}
    });
    child.on('close',code=>done(code===0?null:Error('لم يكتمل ربط Google Drive. يمكنك إعادة المحاولة.')));
  });
}
