import {mkdir, readFile, writeFile, rename, readdir, stat, realpath, copyFile, open, rm, lstat} from 'node:fs/promises';
import {join, basename, extname, resolve, relative, isAbsolute, sep} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {pipeline} from 'node:stream/promises';

const types={mp4:'video/mp4',m4v:'video/mp4',mkv:'video/x-matroska',webm:'video/webm',avi:'video/x-msvideo',mov:'video/quicktime',ts:'video/mp2t',m2ts:'video/mp2t',mpg:'video/mpeg',mpeg:'video/mpeg',wmv:'video/x-ms-wmv'};
const extension=file=>extname(file).slice(1).toLowerCase();
const fileId=file=>createHash('sha256').update(process.platform==='win32'?file.toLowerCase():file).digest('hex').slice(0,32);
const inside=(root,file)=>{const part=relative(root,file);return part!== '..' && !part.startsWith('..'+sep)&&!isAbsolute(part);};
export function createOfflineLibrary(directory){
  const index=join(directory,'offline-library.json'),copies=join(directory,'offline-media');
  let state={roots:[],files:{}},chain=Promise.resolve();
  const ready=readFile(index,'utf8').then(raw=>{const data=JSON.parse(raw);if(Array.isArray(data.roots)&&data.files)state=data;}).catch(error=>{if(error.code!=='ENOENT')throw error;});
  const mutate=fn=>{
    const task=chain.then(async()=>{await ready;const draft=structuredClone(state);const result=await fn(draft);
      await mkdir(directory,{recursive:true});const tmp=index+'.tmp';await writeFile(tmp,JSON.stringify(draft),{mode:0o600});await rename(tmp,index);state=draft;return result;});
    chain=task.catch(()=>{});return task;
  };
  function record(draft,path,source,root=''){
    const ext=extension(path);if(!types[ext])return;
    const id=fileId(path),previous=draft.files[id];
    draft.files[id]={...previous,id,path,root,source,name:basename(path,extname(path)),extension:ext};
  }
  async function scan(draft,entry){
    const canonical=await realpath(entry.path);
    const pending=[canonical],seen=new Set();
    while(pending.length){const dir=pending.pop();for(const f of await readdir(dir,{withFileTypes:true})){
      const file=join(dir,f.name);if(f.isSymbolicLink())continue;
      if(f.isDirectory()){pending.push(file);continue;}if(!f.isFile()||!types[extension(file)])continue;
      seen.add(fileId(file));record(draft,file,entry.source,canonical);
    }}
    for(const [id,row] of Object.entries(draft.files))if(row.root===canonical&&!seen.has(id)&&!row.copy)delete draft.files[id];
  }
  async function addFolder(folder,source='local'){
    if(!['local','drive'].includes(source))throw Error('Invalid library source');
    const path=await realpath(folder);return mutate(async d=>{const entry={path,source};await scan(d,entry);const old=d.roots.find(x=>x.path===path);if(old)old.source=source;else d.roots.push(entry);});
  }
  async function addFiles(paths,source='local'){
    return mutate(async d=>{for(const file of paths){try{if(!(await lstat(file)).isFile())continue;record(d,await realpath(file),source);}catch(error){if(error.code!=='ENOENT')throw error;}}});
  }
  async function refresh(){const unavailable=[];await mutate(async d=>{for(const root of d.roots){try{await scan(d,root);}catch{unavailable.push(basename(root.path));}}});return unavailable;}
  async function list(){await ready;return Object.values(state.files).map(({id,name,extension,source,copy})=>({id,name,extension,source,available:source!=='drive'||Boolean(copy)})).sort((a,b)=>a.name.localeCompare(b.name));}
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
  return {addFolder,addFiles,refresh,list,keep,stream};
}
