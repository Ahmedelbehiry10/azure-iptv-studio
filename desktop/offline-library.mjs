import {offlinePosters} from './offline-posters.mjs';
import {mkdir, readFile, writeFile, rename, readdir, stat, realpath, copyFile, open, rm, lstat} from 'node:fs/promises';
import {join, basename, extname, resolve, relative, isAbsolute, sep} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';

const types={mp4:'video/mp4',m4v:'video/mp4',mkv:'video/x-matroska',webm:'video/webm',avi:'video/x-msvideo',mov:'video/quicktime',ts:'video/mp2t',m2ts:'video/mp2t',mpg:'video/mpeg',mpeg:'video/mpeg',wmv:'video/x-ms-wmv'};
const extension=file=>extname(file).slice(1).toLowerCase();
const fileId=file=>createHash('sha256').update(process.platform==='win32'?file.toLowerCase():file).digest('hex').slice(0,32);
const inside=(root,file)=>{const part=relative(root,file);return part!== '..' && !part.startsWith('..'+sep)&&!isAbsolute(part);};
export function createOfflineLibrary(directory){
  const index=join(directory,'offline-library.json'),copies=join(directory,'offline-media');
  let state={roots:[],files:{},folders:[],excluded:{}},chain=Promise.resolve();
  const ready=readFile(index,'utf8').then(raw=>{const data=JSON.parse(raw);if(Array.isArray(data.roots)&&data.files)state={...state,...data};}).catch(error=>{if(error.code!=='ENOENT')throw error;});
  const mutate=fn=>{
    const task=chain.then(async()=>{await ready;const draft=structuredClone(state);const result=await fn(draft);
      await mkdir(directory,{recursive:true});const tmp=index+'.tmp';await writeFile(tmp,JSON.stringify(draft),{mode:0o600});await rename(tmp,index);state=draft;return result;});
    chain=task.catch(()=>{});return task;
  };
  function validFolder(d,id){if(typeof id!=='string'||id&&!d.folders.some(f=>f.id===id))throw Error('المجلد غير موجود');return id;}
  function record(draft,path,source,root='',folder=''){
    const ext=extension(path);if(!types[ext])return;
    const id=fileId(path),previous=draft.files[id];
    draft.files[id]={folder:previous?.folder??folder,...previous,id,path,root,source,name:previous?.displayName||basename(path,extname(path)),extension:ext};
  }
  async function scan(draft,entry){
    const canonical=await realpath(entry.path);
    const pending=[canonical],seen=new Set();
    while(pending.length){const dir=pending.pop();for(const f of await readdir(dir,{withFileTypes:true})){
      const file=join(dir,f.name);if(f.isSymbolicLink())continue;
      if(f.isDirectory()){pending.push(file);continue;}if(!f.isFile()||!types[extension(file)])continue;
      seen.add(fileId(file));if(draft.excluded[fileId(file)])continue;record(draft,file,entry.source,canonical,entry.folder||'');
    }}
    for(const [id,row] of Object.entries(draft.files))if(row.root===canonical&&!seen.has(id)&&!row.copy)delete draft.files[id];
  }
  async function addFolder(folder,source='local',target=''){
    if(!['local','drive'].includes(source))throw Error('Invalid library source');
    const path=await realpath(folder);return mutate(async d=>{const entry={path,source,folder:validFolder(d,target)};await scan(d,entry);const old=d.roots.find(x=>x.path===path);if(old){old.source=source;old.folder=entry.folder;}else d.roots.push(entry);});
  }
  async function addFiles(paths,source='local',target=''){
    return mutate(async d=>{validFolder(d,target);for(const file of paths){try{if(!(await lstat(file)).isFile())continue;const path=await realpath(file);if(source==='download'&&d.excluded[fileId(path)])continue;delete d.excluded[fileId(path)];record(d,path,source,'',target);}catch(error){if(error.code!=='ENOENT')throw error;}}});
  }
  async function refresh(){const unavailable=[];await mutate(async d=>{for(const root of d.roots){try{await scan(d,root);}catch{unavailable.push(basename(root.path));}}});return unavailable;}
  async function list(){await ready;return Object.values(state.files).map(({id,name,extension,source,copy,folder='',kind='video'})=>({id,name,extension,source,folder,kind,available:source!=='drive'||Boolean(copy)})).sort((a,b)=>a.name.localeCompare(b.name));}
  async function folders(){await ready;return state.folders;}
  async function manage({action,id,ids,name,folder,kind}){
    const discarded=[];const result=await mutate(d=>{
      if(action==='folder'){
        name=String(name||'').trim().slice(0,80);if(!name)throw Error('اكتب اسم المجلد');
        const old=d.folders.find(f=>f.name.toLowerCase()===name.toLowerCase());
        if(old)return old.id;const key=randomUUID();d.folders.push({id:key,name});return key;
      }
      if(['remove-many','move-many'].includes(action)){
        if(!Array.isArray(ids)||!ids.length||ids.length>50000||ids.some(k=>typeof k!=='string'||!Object.hasOwn(d.files,k)))throw Error('تغيّرت الملفات المحددة. حدّث المكتبة.');
        if(action==='move-many')validFolder(d,folder);
        for(const k of new Set(ids)){const row=d.files[k];if(action==='move-many')row.folder=folder;else{if(row.copy)discarded.push([k,row]);delete d.files[k];d.excluded[k]=true;}}return ids.length;
      }
      if(!Object.hasOwn(d.files,id))throw Error('الفيديو غير موجود في المكتبة');
      if(action==='remove'){const row=d.files[id];if(row.copy)discarded.push([id,row]);d.excluded[id]=true;delete d.files[id];return;}
      if(action==='move'){
        if(typeof folder!=='string'||(folder&&!d.folders.some(f=>f.id===folder)))throw Error('مجلد غير صالح');
        d.files[id].folder=folder;return id;
      }
      if(action!=='organize'||!['video','movie','series','personal'].includes(kind)||folder&&!d.folders.some(f=>f.id===folder))throw Error('تصنيف أو مجلد غير صالح');
      const displayName=String(name??d.files[id].name).trim().slice(0,200);if(!displayName)throw Error('اكتب اسم الفيديو');
      Object.assign(d.files[id],{kind,folder:folder||'',displayName,name:displayName});
    });
    if(discarded.length)await mutate(async d=>{const root=await realpath(copies);for(const [k,row] of discarded)if(!d.files[k]&&row.copy===join(root,k+'.'+row.extension))await rm(row.copy,{force:true});});return result;
  }
  const imports=new Map();
  async function importDrive(meta,download,folder=''){
    const id=fileId('google-drive:'+meta.id),ext=extension(meta.name);
    if(!types[ext])throw Error('نوع الفيديو غير مدعوم');
    if(imports.has(id))return imports.get(id);
    const task=(async()=>{
      await ready;await mkdir(copies,{recursive:true});const file=join(await realpath(copies),id+'.'+ext);
      const existing=state.files[id];if(existing?.copy&&await stat(existing.copy).then(x=>x.size>0).catch(()=>false))return id;
      const tmp=file+'.'+randomUUID()+'.part',controller=new AbortController();const deadline=setTimeout(()=>controller.abort(),6*3600000);deadline.unref?.();
      try{await download(tmp,controller.signal);const size=(await stat(tmp)).size;
        if(!size||meta.size!=null&&Number(meta.size)!==size)throw Error('لم يكتمل تنزيل الفيديو من Google Drive');
        if(meta.md5Checksum){const h=createHash('md5');for await(const part of createReadStream(tmp))h.update(part);if(h.digest('hex')!==meta.md5Checksum)throw Error('تعذر التحقق من نسخة الفيديو');}
        await mutate(async d=>{validFolder(d,folder);await rename(tmp,file);d.files[id]={folder,...d.files[id],id,name:basename(meta.name,extname(meta.name)),extension:ext,source:'drive',path:file,copy:file};delete d.excluded[id];});return id;
      }finally{clearTimeout(deadline);await rm(tmp,{force:true}).catch(()=>{});}
    })();imports.set(id,task);try{return await task;}finally{imports.delete(id);}
  }
  async function pathFor(id,original=false){
    await ready;const row=state.files[id];if(!row)throw Error('الفيديو غير موجود في المكتبة');
    const managed=!original&&Boolean(row.copy);
    // Windows TEMP and profile directories may be written with DOS 8.3 aliases.
    const file=managed?join(await realpath(copies),id+'.'+row.extension):row.path;
    const actual=await realpath(file);
    if(actual!==file&&(process.platform!=='win32'||actual.toLowerCase()!==file.toLowerCase()))throw Error('تغيّر مسار الملف');
    if(row.root&&!managed&&!inside(row.root,actual))throw Error('تغيّر مجلد المصدر');
    return actual;
  }
  const copying=new Map();
  async function keep(id){
    await ready;const row=state.files[id];if(!row||row.source!=='drive')throw Error('ملف Drive غير موجود');
    if(row.copy&&await stat(row.copy).then(s=>s.isFile()).catch(()=>false))return;
    if(copying.has(id))return copying.get(id);
    const task=(async()=>{const from=await pathFor(id,true);await mkdir(copies,{recursive:true});const file=join(await realpath(copies),id+'.'+row.extension),tmp=file+'.'+randomUUID()+'.part';
      try{await copyFile(from,tmp);const [a,b]=await Promise.all([stat(from),stat(tmp)]);if(!a.size||a.size!==b.size)throw Error('لم يكتمل نسخ الفيديو');
        await rename(tmp,file);await mutate(d=>{d.files[id].copy=file;});}finally{await rm(tmp,{force:true}).catch(()=>{});}
    })();copying.set(id,task);try{return await task;}finally{copying.delete(id);}
  }
  async function stream(id,req,res){
    let handle;
    try{handle=await open(await pathFor(id),'r');const info=await handle.stat();if(!info.isFile())throw Error('ملف غير متاح');
      const size=info.size,range=req.headers.range;let start=0,end=size-1;
      if(range){const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(!m||(!m[1]&&!m[2]))start=size;
        else if(!m[1]){start=Math.max(0,size-Number(m[2]));}else{start=Number(m[1]);if(m[2])end=Math.min(size-1,Number(m[2]));}
        if(!Number.isSafeInteger(start)||start<0||start>=size||end<start){res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return;}}
      const headers={'Content-Type':types[state.files[id].extension],'Accept-Ranges':'bytes','Cache-Control':'no-store','Content-Length':Math.max(0,end-start+1)};
      if(range)headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
      res.writeHead(range?206:200,headers);if(req.method==='HEAD'||!size){res.end();return;}
      await pipeline(handle.createReadStream({start,end,autoClose:false}),res);
    }catch(error){if(!res.headersSent){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end(error.code||error.message);}else if(!res.destroyed)res.destroy();}finally{await handle?.close().catch(()=>{});}
  }
  async function openForUpload(id){await ready;const row=Object.hasOwn(state.files,id)&&state.files[id];if(!row||row.source==='drive'&&!row.copy)throw Error('احفظ الفيديو على الجهاز أولًا');const handle=await open(await pathFor(id),'r');return {handle,name:row.name+'.'+row.extension,mime:types[row.extension]};}
  async function idFor(path){await ready;const id=fileId(await realpath(path));return Object.hasOwn(state.files,id)?id:null;}
  const poster=offlinePosters(directory,pathFor);
  return {addFolder,addFiles,refresh,list,folders,manage,importDrive,keep,stream,poster,openForUpload,idFor};
}
