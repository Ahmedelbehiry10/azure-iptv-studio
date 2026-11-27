import {randomUUID,createHash} from 'node:crypto';
const endpoint='https://www.googleapis.com/drive/v3/files',block=8*1024*1024;
const retryable=s=>s===408||s===429||s>=500;
const delay=(ms,signal)=>new Promise((resolve,reject)=>{const done=()=>{signal.removeEventListener('abort',abort);resolve();},timer=setTimeout(done,ms);const abort=()=>{clearTimeout(timer);reject(Error('أُلغي الرفع'));};signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();});
export function driveUploads({access,canUpload,fetchImpl,library}){
  const jobs=new Map();let folderTask;
  async function send(url,options,signal){
    const perform=async force=>fetchImpl(url,{...options,headers:{...options.headers,Authorization:'Bearer '+await access(force)},signal:AbortSignal.any([signal,AbortSignal.timeout(90000)])});
    let r=await perform(false);if(r.status===401){await r.body?.cancel();r=await perform(true);}return r;
  }
  async function json(url,opts,signal){const r=await send(url,opts,signal);if(!r.ok){await r.body?.cancel();throw Error('Google Drive · HTTP '+r.status);}return r.json();}
  async function find(q,signal){const params=new URLSearchParams({q:'trashed = false and '+q,fields:'files(id,name,size),nextPageToken',spaces:'drive',pageSize:'2'});return (await json(endpoint+'?'+params,{},signal)).files?.[0];}
  const prop=(key,value)=>"appProperties has { key='"+key+"' and value='"+value+"' }";
  const metadata=value=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)});
  async function folder(signal){
    folderTask??=(async()=>{const f=await find("mimeType = 'application/vnd.google-apps.folder' and "+prop('azureOfflineFolder','v1'),signal);if(f)return f.id;
      return (await json(endpoint+'?fields=id',metadata({name:'Azure IPTV Studio',mimeType:'application/vnd.google-apps.folder',appProperties:{azureOfflineFolder:'v1'}}),signal)).id;})().finally(()=>{folderTask=null;});return folderTask;
  }
  async function transfer(job,id){
    const file=await library.openForUpload(id),signal=job.controller.signal;try{
      const {size,mtimeMs}=await file.handle.stat();if(!size)throw Error('الملف فارغ');job.total=size;
      const stamp=createHash('sha256').update(id+'|'+size+'|'+mtimeMs).digest('hex');
      const parent=await folder(signal);const existing=await find("'"+parent+"' in parents and "+prop('azureOfflineVersion',stamp),signal);
      if(existing&&Number(existing.size)===size){job.bytes=size;job.existing=true;return;}
      const generated=await json(endpoint+'/generateIds?count=1&space=drive',{},signal);const cloudId=generated.ids?.[0];
      if(!cloudId)throw Error('تعذر تحضير ملف Google Drive');
      const start=await send('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,size',
        {...metadata({id:cloudId,name:file.name,parents:[parent],appProperties:{azureOfflineVersion:stamp}}),headers:{'Content-Type':'application/json','X-Upload-Content-Type':file.mime,'X-Upload-Content-Length':String(size)}},signal);
      if(!start.ok){await start.body?.cancel();throw Error('Google Drive · HTTP '+start.status);}
      const session=new URL(start.headers.get('location'));await start.body?.cancel();
      if(session.protocol!=='https:'||!['www.googleapis.com','content.googleapis.com','drive.googleapis.com'].includes(session.hostname))throw Error('رابط رفع Google Drive غير صالح');
      let offset=0,retries=0,probe=false;
      while(offset<size){
        signal.throwIfAborted();const length=Math.min(block,size-offset);let body;
        if(!probe){body=Buffer.allocUnsafe(length);let read=0;while(read<length){const part=await file.handle.read(body,read,length-read,offset+read);if(!part.bytesRead)throw Error('تغيّر الملف أثناء الرفع');read+=part.bytesRead;}}
        let reply;
        try{reply=await send(session.href,{method:'PUT',headers:{'Content-Type':file.mime,'Content-Length':String(probe?0:length),'Content-Range':probe?'bytes */'+size:`bytes ${offset}-${offset+length-1}/${size}`},body:probe?Buffer.alloc(0):body},signal);}
        catch(error){if(signal.aborted||++retries>4)throw error;probe=true;await delay(250*2**retries,signal);continue;}
        if(reply.ok){const record=await reply.json();if(record.id!==cloudId||Number(record.size)!==size)throw Error('تعذر التحقق من حجم النسخة المرفوعة');job.bytes=size;return;}
        if(reply.status===308){const match=/^bytes=0-(\d+)$/i.exec(reply.headers.get('range')||'');const next=match?Number(match[1])+1:0;await reply.body?.cancel();
          if(next<0||next>size||next>offset+length)throw Error('موضع رفع غير صالح');
          if(next<=offset&&!probe){if(++retries>4)throw Error('توقف رفع الملف');}else if(next>offset)retries=0;
          job.bytes=offset=next;probe=false;continue;}
        await reply.body?.cancel();if(!retryable(reply.status)||++retries>4)throw Error('Google Drive · HTTP '+reply.status);
        probe=true;await delay(250*2**retries,signal);
      }
      throw Error('لم يؤكد Google Drive اكتمال الملف');
    }finally{await file.handle.close();}
  }
  function status(job){return {id:job.id,state:job.state,bytes:job.bytes,total:job.total,message:job.message||'',existing:!!job.existing};}
  async function start(id){
    if(!await canUpload())throw Error('اسمح بالرفع إلى Google Drive أولًا');
    for(const job of jobs.values())if(job.file===id&&job.state==='uploading')return status(job);
    if([...jobs.values()].filter(j=>j.state==='uploading').length>=3)throw Error('انتظر اكتمال أحد الملفات المرفوعة');
    for(const [k,j] of jobs)if(j.state!=='uploading'&&jobs.size>=30)jobs.delete(k);
    const job={id:randomUUID(),file:id,state:'uploading',bytes:0,total:0,controller:new AbortController()};jobs.set(job.id,job);
    transfer(job,id).then(()=>{job.state='done';},e=>{job.state=job.controller.signal.aborted?'cancelled':'failed';job.message=String(e.message||'تعذر الرفع').replace(/https?:\/\/\S+/g,'');});return status(job);
  }
  return {start,active:()=>[...jobs.values()].some(j=>j.state==='uploading'),get(id){const j=jobs.get(id);if(!j)throw Error('عملية الرفع غير موجودة');return status(j);},cancel:id=>jobs.get(id)?.controller.abort(),cancelAll(){for(const j of jobs.values())j.controller.abort();}};
}
