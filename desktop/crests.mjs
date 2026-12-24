// Crests of teams for the pictures that the app draws itself. Their servers give them to a page only to be shown, not to be
// drawn with, so the app fetches them: from these servers alone, as pictures, and each one once.
const HOSTS=new Set(['semedia.filgoal.com','a.espncdn.com']),MOST=2e6;
const kind=b=>b[0]===0x89&&b[1]===0x50?'image/png':b[0]===0xff&&b[1]===0xd8?'image/jpeg':b.subarray(0,4).toString('latin1')==='RIFF'&&b.subarray(8,12).toString('latin1')==='WEBP'?'image/webp':b.subarray(0,3).toString('latin1')==='GIF'?'image/gif':'';
export function crestStore({fetchImpl=fetch,agent='AzureIPTVStudio',keep=300}={}){
  const kept=new Map();
  async function bring(url){
    const r=await fetchImpl(url,{redirect:'error',headers:{'user-agent':agent,accept:'image/*'},signal:AbortSignal.timeout(8000)});if(!r.ok||Number(r.headers.get('content-length')||0)>MOST)throw Error('no crest');
    const data=Buffer.from(await r.arrayBuffer()),type=kind(data);if(!type||data.length>MOST)throw Error('no crest');return {data,type};
  }
  /** The picture, or an error when the address is not that of a crest. */
  return async function crest(address){
    let url;try{url=new URL(address);}catch{throw Error('bad address');}if(url.protocol!=='https:'||!HOSTS.has(url.host)||url.username)throw Error('bad address');
    const key=url.href,had=kept.get(key);if(had){kept.delete(key);kept.set(key,had);return had;}
    const job=bring(key);kept.set(key,job);while(kept.size>keep)kept.delete(kept.keys().next().value);job.catch(()=>kept.delete(key));return job;
  };
}
