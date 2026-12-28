// The watch party over the internet, without anything of Cloudflare in it, so that it can be tested anywhere.
// The film goes up once from the host to the SFU, and the SFU hands it to the guests. This keeps the room, its chat and its call.
import {socialRoom,MEDIA} from '../public/party/social.js';
/** The free allowance is 1,000 GB a month. The room closes well before it, so nothing is ever charged. */
export const LIMIT=900e9;
/** How long a host may be silent before the room is gone: a phone that changes its network, or takes a call, keeps its evening. */
const AWAY=90000;
const CALL=['voices','call','ready','hear','heard'],key=()=>[...crypto.getRandomValues(new Uint8Array(32))].map(b=>b.toString(16).padStart(2,'0')).join('');
export const digest=async text=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const no=status=>Object.assign(Error('refused'),{status}),sdpOf=v=>{if(typeof v!=='string'||v.length>60000||!v.startsWith('v=0'))throw no(400);return v;};
/** `sfu(path,body,method)` talks to the SFU, `store` keeps the month's count, `hash` is the SHA-256 of the host key. */
export function cloudRoom({sfu,store,hash,now=Date.now}){
 let room=null,used=null,kept=0;
 const month=()=>new Date(now()).toISOString().slice(0,7);
 async function count(bytes=0,flush=false){
  if(!used)used=await store.get('used')||{month:month(),bytes:0};
  if(used.month!==month())used={month:month(),bytes:0};
  used.bytes+=bytes;
  if(flush||now()-kept>20000){kept=now();await store.put('used',{...used});}
  return used.bytes;
 }
 function sweep(){
  if(!room)return;
  if(now()>room.expires||now()-room.last>AWAY){room=null;return;}
  for(const [id,g] of room.guests)if(now()-g.last>25000)room.guests.delete(id);
 }
 const allowed=async secret=>{if(typeof secret!=='string'||await digest(secret)!==hash)throw no(403);};
 async function open(path,body,method){const r=await sfu(path,body,method);if(!r||r.errorCode||r.tracks?.some(t=>t.errorCode))throw no(502);return r;}
 /** Who a token belongs to: the host, a guest, or somebody at the door with the invitation. */
 function who(token){sweep();return !room||!token?null:token===room.owner?'host':token===room.invite?'door':room.guests.has(token)?'guest':null;}
 async function host(r,action,data){
  r.last=now();
  if(action==='stop'){if(room===r)room=null;await count(0,true);return {};}
  if(action==='social')return r.social.act(data);
  if(CALL.includes(action))return call(r,r.self,null,action,data);
  if(action==='remove'){r.guests.delete(data.id);return {};}
  if(action==='publish'){
   const sdp=sdpOf(data.sdp),lines=Array.isArray(data.lines)?data.lines:[];
   if(!lines.length||lines.length>2||lines.some(l=>!['video','audio'].includes(l.kind)||typeof l.mid!=='string'||l.mid.length>8))throw no(400);
   if(await count()>=LIMIT)throw no(507);
   const {sessionId}=await open('/sessions/new');
   const made=await open(`/sessions/${sessionId}/tracks/new`,{sessionDescription:{type:'offer',sdp},tracks:lines.map(l=>({location:'local',mid:l.mid,trackName:l.kind}))});
   r.cast={gen:++r.gen,session:sessionId,kinds:lines.map(l=>l.kind),live:false};
   return {gen:r.gen,sdp:made.sessionDescription.sdp};
  }
  if(action==='live'){if(r.cast?.gen===data.gen)r.cast.live=true;return {};}
  if(action==='poll'){
   const watching=[...r.guests.values()].filter(g=>!g.own&&r.cast&&g.watching===r.cast.gen).length,sent=Number.isFinite(data.sent)&&data.sent>0?Math.min(data.sent,1e9):0;
   const all=inside(r),speak=all.filter(p=>p.voice?.live).length,hear=all.filter(p=>p.ear).length;
   // A voice takes about 8 KB a second for everybody who hears it.
   const bytes=await count(sent*watching*1.1+speak*Math.max(0,hear-1)*8000);
   return {social:r.social.view(),used:bytes,limit:LIMIT,full:bytes>=LIMIT,members:[...r.guests].map(([id,g])=>({id,name:g.name,admitted:!!g.admitted,number:g.number}))};
  }
  throw no(404);
 }
 const inside=r=>[r.self,...[...r.guests.values()].filter(g=>g.admitted)];
 /** The call. Every voice goes up once on a line of its own, and each person takes the voices of the others from the SFU. */
 async function call(r,p,g,action,data){
  if(action==='voices'){
   const {old,blocked}=r.social.act({op:'voice',talks:data.talks===true},g);
   return {old,blocked,voices:p.ear?inside(r).filter(x=>x!==p&&x.voice?.live&&!x.blocked).map(x=>({number:x.number||0,n:x.voice.n})):[]};
  }
  if(action==='call'){
   if(data.off){p.voice=p.ear=null;return {};}
   if(now()<(p.rang||0))throw no(429);p.rang=now()+800;if(await count()>=LIMIT)throw no(507);
   const sdp=data.listen?'':sdpOf(data.sdp);if(sdp&&(typeof data.mid!=='string'||data.mid.length>8))throw no(400);
   p.voice=p.ear=null;const {sessionId}=await open('/sessions/new');
   if(!sdp){p.ear=sessionId;return {};}
   const made=await open(`/sessions/${sessionId}/tracks/new`,{sessionDescription:{type:'offer',sdp},tracks:[{location:'local',mid:data.mid,trackName:'voice'}]});
   p.ear=sessionId;p.voice={session:sessionId,n:++r.calls,live:false};return {n:p.voice.n,sdp:made.sessionDescription.sdp};
  }
  if(!p.ear)throw no(409);
  if(action==='ready'){if(p.voice&&p.voice.n===data.n)p.voice.live=true;return {};}
  if(action==='hear'){
   const from=inside(r).find(x=>x!==p&&(x.number||0)===data.number&&x.voice?.live&&!x.blocked);if(!from)throw no(409);
   const n=from.voice.n,made=await open(`/sessions/${p.ear}/tracks/new`,{tracks:[{location:'remote',sessionId:from.voice.session,trackName:'voice'}]});
   return {n,mid:made.tracks[0].mid,sdp:made.sessionDescription.sdp};
  }
  await open(`/sessions/${p.ear}/renegotiate`,{sessionDescription:{type:'answer',sdp:sdpOf(data.sdp)}},'PUT');return {};
 }
 async function guest(r,token,action,data){
  const g=r.guests.get(token);g.last=now();
  if(action==='leave'){r.guests.delete(token);return {};}
  if(action==='social'){const s=r.social.act(data,g);return s.phase?{...s,cast:r.cast?.live&&r.social.live()?r.cast.gen:0}:s;}
  if(CALL.includes(action)){if(!g.admitted)throw no(409);return call(r,g,g,action,data);}
  if(!g.admitted||!r.cast?.live||!r.social.live())throw no(409);
  if(action==='watch'){
   if(now()<(g.again||0))throw no(429);g.again=now()+1500;const cast=r.cast;
   const {sessionId}=await open('/sessions/new');
   const made=await open(`/sessions/${sessionId}/tracks/new`,{tracks:cast.kinds.map(k=>({location:'remote',sessionId:cast.session,trackName:k}))});
   if(!r.guests.has(token))throw no(403);
   g.session=sessionId;g.wanted=cast.gen;return {gen:cast.gen,sdp:made.sessionDescription.sdp};
  }
  if(action==='answer'){
   if(!g.session)throw no(409);
   await open(`/sessions/${g.session}/renegotiate`,{sessionDescription:{type:'answer',sdp:sdpOf(data.sdp)}},'PUT');g.watching=g.wanted;return {};
  }
  throw no(404);
 }
 return {who,
  /** The longest message that somebody may send. */
  size(token){const w=who(token);return w==='host'||w==='guest'&&room.guests.get(token).admitted?MEDIA.body:w==='guest'?64000:2048;},
  async create(secret){
   await allowed(secret);sweep();
   if(await count()>=LIMIT)throw no(507);
   if(room&&now()-room.last<8000)throw no(409);
   const owner=key(),invite=key(),guests=new Map();
   room={owner,invite,guests,social:socialRoom(guests,now),expires:now()+14400000,last:now(),gen:0,cast:null,calls:0,self:{number:0}};
   return {owner,invite,used:used.bytes,limit:LIMIT};
  },
  async usage(secret){await allowed(secret);return {used:await count(),limit:LIMIT};},
  async call(token,action,data={},from=''){
   const w=who(token),r=room;if(!data||typeof data!=='object')throw no(400);
   if(!w)throw no(410);
   from=/^[A-Z]{2}$/.test(from)&&from!=='XX'?from:'';
   if(w==='host'&&from)r.social.from(from);
   if(w==='host')return host(r,action,data);
   if(w==='guest')return guest(r,token,action,data);
   if(action==='peek')return r.social.peek();
   if(action!=='join')throw no(403);
   // No limit on viewers. Only requests that the host has not answered are bounded, so a leaked link cannot fill the memory.
   if([...r.guests.values()].filter(g=>!g.admitted).length>=200)throw no(409);
   const id=key();r.guests.set(id,{avatar:data.avatar,name:String(data.name||'إضافة').slice(0,32),last:now(),country:from});return {id};
  }};
}
