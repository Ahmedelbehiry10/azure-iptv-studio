import {driveUploads} from './drive-upload.mjs';
import {spawn} from 'node:child_process';
import {mkdir, readFile, rename, rm, chmod} from 'node:fs/promises';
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
  let pending,refreshTask,authorization;
  async function token(file=config){
    const contents=await readFile(file,'utf8');
    const match=/^token\s*=\s*(\{[^\r\n]+\})\s*$/m.exec(contents);
    if(!match)throw Error('Google Drive غير متصل');
    return JSON.parse(match[1]);
  }
  async function connected(){return Boolean(await token().then(t=>t.refresh_token||t.access_token).catch(()=>false));}
  async function canUpload(){try{const text=await readFile(config,'utf8');return /^scope\s*=.*\bdrive\.file\b/m.test(text)&&await connected();}catch{return false;}}
  function connect(openBrowser,writing=false){
    if(pending)return pending;
    const tmp=config+'.'+randomUUID()+'.tmp';
    authorization=new AbortController();
    const signal=authorization.signal;
    pending=(async()=>{
      await mkdir(directory,{recursive:true,mode:0o700});
      await run(binary,['config','create',remote,'drive','scope',writing?'drive.readonly,drive.file':'drive.readonly','config_is_local','true','config_team_drive','false','config_auth_no_browser','true','--config',tmp],{signal,onLink:openBrowser,timeout:240000});
      const t=await token(tmp);if(!t.access_token)throw Error('تعذر إتمام تسجيل الدخول إلى Google Drive');
      if(writing&&await connected()){
        const account=async bearer=>{const r=await fetchImpl('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)',{headers:{Authorization:'Bearer '+bearer},signal});if(!r.ok)throw Error('تعذر التحقق من حساب Google');const who=(await r.json()).user?.permissionId;if(!who)throw Error('تعذر التحقق من حساب Google');return who;};
        const [oldId,newId]=await Promise.all([access().then(account),account(t.access_token)]);if(oldId!==newId)throw Error('اختَر نفس حساب Google Drive المرتبط بالمكتبة');
      }
      signal.throwIfAborted();await chmod(tmp,0o600);await rename(tmp,config);
      return true;
    })().finally(async()=>{await rm(tmp,{force:true}).catch(()=>{});pending=null;authorization=null;});
    return pending;
  }
  async function disconnect(){uploads.cancelAll();authorization?.abort();await pending?.catch(()=>{});await refreshTask?.catch(()=>{});await Promise.all([config,config+'.old'].map(f=>rm(f,{force:true})));}
  async function access(force=false){
    let t=await token();
    if(force||Date.parse(t.expiry)<Date.now()+90000){
      refreshTask??=run(binary,['about',remote+':','--json','--config',config],{timeout:30000}).finally(()=>{refreshTask=null;});
      await refreshTask;t=await token();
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
  async function save(id,library){
    if(!validId(id))throw Error('ملف غير صالح');
    const url=api+'/'+id;
    const meta=await (await get(url+'?supportsAllDrives=true&fields=id,name,mimeType,size,md5Checksum',AbortSignal.timeout(25000))).json();
    if(meta.mimeType===folderType||meta.id!==id)throw Error('اختر ملف فيديو');
    return library.importDrive(meta,async (tmp,signal)=>{
      const response=await get(url+'?alt=media&supportsAllDrives=true',signal);
      await pipeline(Readable.fromWeb(response.body),createWriteStream(tmp,{flags:'wx',mode:0o600}),{signal});
    });
  }
  const uploads=driveUploads({access,canUpload,fetchImpl,library});
  return {connected,canUpload,uploads,connect,disconnect,list,save,cancel:()=>authorization?.abort()};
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
