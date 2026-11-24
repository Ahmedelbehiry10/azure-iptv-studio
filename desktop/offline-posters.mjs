import {spawn} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {mkdir,stat,rename,rm,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import ffmpeg from './ffmpeg.cjs';

export function offlinePosters(directory,sourceFor){
  const folder=join(directory,'offline-previews'),tasks=new Map(),waiting=[];
  let active=0;
  async function slot(){if(active<2){active++;return;}if(waiting.length>=24)throw Error('busy');await new Promise(resolve=>waiting.push(resolve));}
  function release(){const next=waiting.shift();if(next)next();else active--;}
  async function generate(source,file){
    await slot();const tmp=file+'.'+randomUUID()+'.jpg';
    try{
      const binary=await ffmpeg.findFfmpeg();if(!binary)throw Error('missing');
      await mkdir(folder,{recursive:true});
      await new Promise((resolve,reject)=>{
        const child=spawn(binary,['-nostdin','-loglevel','error','-i',source,'-an','-vf','thumbnail=24,scale=400:300:force_original_aspect_ratio=decrease','-frames:v','1','-threads','1','-q:v','4','-y',tmp],{windowsHide:true,stdio:'ignore'});
        const timer=setTimeout(()=>child.kill(),15000);timer.unref?.();
        child.once('error',error=>{clearTimeout(timer);reject(error);});child.once('close',code=>{clearTimeout(timer);code===0?resolve():reject(Error('preview'));});
      });
      if(!(await stat(tmp)).size)throw Error('empty');
      await rename(tmp,file);return await readFile(file);
    }finally{release();await rm(tmp,{force:true}).catch(()=>{});}
  }
  return async function poster(id){
    const source=await sourceFor(id);const info=await stat(source);
    const key=createHash('sha256').update(id+'|'+info.size+'|'+info.mtimeMs).digest('hex'),file=join(folder,key+'.jpg');
    try{return await readFile(file);}catch(err){if(err.code!=='ENOENT')throw err;}
    if(!tasks.has(key))tasks.set(key,generate(source,file).finally(()=>tasks.delete(key)));
    return tasks.get(key);
  };
}
