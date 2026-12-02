import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
export function rangeOf(header,size){
 const m=/^bytes=(\d*)-(\d*)$/i.exec(String(header).trim());if(!m||!m[1]&&!m[2]||!(size>0))return null;
 const first=m[1]?Number(m[1]):Math.max(0,size-Number(m[2])),end=m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1;
 return Number.isSafeInteger(first)&&Number.isSafeInteger(end)&&first>=0&&end>=first?{first,end}:null;
}
export async function transferMedia(req,res,response,out){
 const len=response.headers.get('content-length'),size=len!==null&&['','identity'].includes(response.headers.get('content-encoding')||'')&&Number.isSafeInteger(Number(len))?Number(len):null,range=req.headers.range;
 if(response.status===206){const cr=response.headers.get('content-range'),m=/^bytes (\d+)-(\d+)\/(\d+|\*)$/i.exec(cr||''),bounds=range&&m&&m[3]!=='*'?rangeOf(range,Number(m[3])):null;
  if(!m||Number(m[1])>Number(m[2])||bounds&&(Number(m[1])!==bounds.first||Number(m[2])>bounds.end)){await response.body?.cancel();res.writeHead(502).end();return;}
  out['Content-Range']=cr;out['Accept-Ranges']='bytes';
 }else if(range&&size!==null){const b=rangeOf(range,size);if(!b){await response.body?.cancel();res.writeHead(416,{'Content-Range':'bytes */'+size}).end();return;}
  res.writeHead(206,{...out,'Content-Length':b.end-b.first+1,'Content-Range':'bytes '+b.first+'-'+b.end+'/'+size,'Accept-Ranges':'bytes'});
  if(!response.body||req.method==='HEAD'){await response.body?.cancel();res.end();return;}
  async function* requestedBytes(){let pos=0;const reader=response.body.getReader();try{while(pos<=b.end){const {value,done}=await reader.read();if(done)throw Error('Incomplete video');const start=pos;pos+=value.length;if(pos>b.first)yield value.subarray(Math.max(0,b.first-start),Math.min(value.length,b.end-start+1));}}finally{await reader.cancel().catch(()=>{});}}
  await pipeline(Readable.from(requestedBytes()),res);return;
 }else out['Accept-Ranges']=size!==null||response.headers.get('accept-ranges')==='bytes'?'bytes':'none';
 if(size!==null)out['Content-Length']=size;res.writeHead(response.status,out);if(req.method==='HEAD'||!response.body){await response.body?.cancel();res.end();}else await pipeline(Readable.fromWeb(response.body),res);
}
