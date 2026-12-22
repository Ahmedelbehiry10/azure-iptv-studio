/** What may be said about the rating keys: never the key itself, and no balance that the service does not announce. */
import {readFile,writeFile} from 'node:fs/promises';
export const lastFour=key=>String(key||'').length>=12?String(key).slice(-4):'';
const today=now=>{const d=new Date(now);return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');};

/** Counts the requests this app sends to OMDb each day; OMDb itself does not say how many are left. */
export function dailyUsage({file,clock=Date.now}){
  let state={day:'',omdb:0},timer=null;
  const ready=readFile(file,'utf8').then(text=>{const d=JSON.parse(text);if(d?.day===today(clock())&&d.omdb>0)state={day:d.day,omdb:state.omdb+Math.trunc(d.omdb)};}).catch(()=>{});
  const turn=()=>{const day=today(clock());if(state.day!==day)state={day,omdb:0};};
  turn();
  const save=()=>{clearTimeout(timer);timer=null;return writeFile(file,JSON.stringify(state)).catch(()=>{});};
  return {
    note(url){let host='';try{host=new URL(String(url?.url||url)).hostname;}catch{}if(!/(?:^|\.)omdbapi\.com$/.test(host))return;turn();state.omdb++;timer??=setTimeout(save,1500);timer.unref?.();},
    async read(){await ready;turn();return {omdb:state.omdb};},save
  };
}
/** Asks the service about the saved key. The answer is one word; the service's own text may repeat the key. */
export async function testKey(service,key,fetchImpl=fetch){
  if(!key)return {ok:false,reason:'missing'};
  const options={signal:AbortSignal.timeout(9000),headers:{Accept:'application/json'}};let url;
  if(service==='tmdb'){url=new URL('https://api.themoviedb.org/3/authentication');if(/^[a-f0-9]{32}$/i.test(key))url.searchParams.set('api_key',key);else options.headers.Authorization='Bearer '+key;}
  else if(service==='omdb'){url=new URL('https://www.omdbapi.com/');url.searchParams.set('apikey',key);url.searchParams.set('i','tt0111161');}
  else throw Error('Unknown service');
  let r;try{r=await fetchImpl(url.href,options);}catch{return {ok:false,reason:'offline'};}
  const data=await r.json().catch(()=>null);
  if(r.ok&&(service==='tmdb'?data?.success!==false:data?.Response==='True'))return {ok:true};
  if(r.status===429||/limit/i.test(data?.Error||''))return {ok:false,reason:'limit'};
  return {ok:false,reason:[401,403].includes(r.status)||/key/i.test(data?.Error||'')?'invalid':'service'};
}
