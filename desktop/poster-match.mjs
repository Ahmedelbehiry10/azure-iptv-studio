/** Two works of one name look alike in every list, but not on their posters. The subscription's own picture
 *  is compared with the picture of each candidate; only a clear match, with no close second, decides. */
import {spawn} from 'node:child_process';
import {lane} from './title-sources.mjs';

const W=17,H=16,BITS=(W-1)*H;
/** One bit for each neighbouring pair of a small grey copy: size, compression and colour do not change it. */
export function printOf(gray){
  if(!gray||gray.length<W*H)return null;
  const bits=new Uint8Array(BITS);let low=255,high=0;
  for(let i=0;i<W*H;i++){if(gray[i]<low)low=gray[i];if(gray[i]>high)high=gray[i];}
  if(high-low<24)return null;
  for(let y=0,n=0;y<H;y++)for(let x=0;x<W-1;x++)bits[n++]=gray[y*W+x]>gray[y*W+x+1]?1:0;
  return bits;
}
export const apart=(a,b)=>{let n=0;for(let i=0;i<BITS;i++)n+=a[i]^b[i];return n/BITS;};
/** The index of the one picture that is the same, or -1. */
export function samePicture(mine,others){
  if(!mine)return -1;
  const rows=others.map((p,i)=>({i,d:p?apart(mine,p):1})).sort((a,b)=>a.d-b.d);
  return rows.length&&rows[0].d<=.2&&(rows.length<2||rows[1].d-rows[0].d>=.1)?rows[0].i:-1;
}
function decode(ffmpeg,bytes){
  return new Promise(done=>{
    const child=spawn(ffmpeg,['-v','error','-threads','1','-i','pipe:0','-frames:v','1','-vf',`scale=${W}:${H}:flags=area,format=gray`,'-f','rawvideo','pipe:1'],{windowsHide:true,stdio:['pipe','pipe','ignore']}),out=[];
    const timer=setTimeout(()=>child.kill(),6000),end=value=>{clearTimeout(timer);done(value);};
    child.stdout.on('data',b=>out.push(b));child.on('error',()=>end(null));child.on('close',()=>end(Buffer.concat(out)));
    child.stdin.on('error',()=>{});child.stdin.end(bytes);
  });
}
export function posterMatch({fetchImpl=fetch,ffmpeg,read=null}){
  const turns=lane({max:3,start:2}),seen=new Map();
  async function look(url){
    try{
      const res=await fetchImpl(url,{signal:AbortSignal.timeout(9000)});
      if(!res.ok||Number(res.headers.get('content-length'))>4e6){await res.body?.cancel().catch(()=>{});return null;}
      const bytes=Buffer.from(await res.arrayBuffer());if(bytes.length>4e6||bytes.length<200)return null;
      const gray=read?await read(bytes):await decode(await ffmpeg(),bytes);return printOf(gray);
    }catch{return null;}
  }
  function print(url){
    if(!/^https?:\/\//i.test(url||''))return Promise.resolve(null);
    if(!seen.has(url)){seen.set(url,turns(()=>look(url)));if(seen.size>300)seen.delete(seen.keys().next().value);}
    return seen.get(url);
  }
  /** The candidate whose poster this is, or null. */
  return async function choose(logo,works){
    const rows=works.filter(w=>w.poster).slice(0,8);if(!rows.length)return null;
    const mine=await print(logo);if(!mine)return null;
    return rows[samePicture(mine,await Promise.all(rows.map(w=>print(w.poster))))]||null;
  };
}
