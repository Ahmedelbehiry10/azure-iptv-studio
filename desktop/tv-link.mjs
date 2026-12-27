// The line between a phone and a television of the same home, as Wire.java speaks it: the first meeting with the number on the screen, and every
// later line behind the long key that came out of it.
import net from 'node:net';
import {createCipheriv,createDecipheriv,createHmac,createPublicKey,diffieHellman,generateKeyPairSync,randomBytes,timingSafeEqual} from 'node:crypto';
export const PORT=47111,ROUNDS=14;const MOST=8<<20;
const mac=(k,...b)=>{const h=createHmac('sha256',k);for(const x of b)h.update(x);return h.digest();},stretch=(salt,from,what)=>mac(mac(salt,from),what,Buffer.from([1]));
const veil=(fresh,mine,theirs,bit,round)=>mac(fresh,mine,theirs,Buffer.from([bit,round])),no=why=>Error(why),b64=b=>b.toString('base64');
const need=(x,k,least,most)=>{const b=typeof x?.[k]==='string'?Buffer.from(x[k],'base64'):null;if(!b||b.length<least||b.length>most)throw no('line');return b;};
const count=n=>{const b=Buffer.alloc(12);b.writeBigUInt64BE(BigInt(n),4);return b;};
const own=()=>{const p=generateKeyPairSync('ec',{namedCurve:'prime256v1'});return {key:p.privateKey,pk:p.publicKey.export({type:'spki',format:'der'})};};
const agree=(key,pk)=>{const publicKey=createPublicKey({key:pk,type:'spki',format:'der'});if(publicKey.asymmetricKeyDetails?.namedCurve!=='prime256v1')throw no('line');return diffieHellman({privateKey:key,publicKey});};
class Line{
 constructor(socket){
  this.socket=socket;this.held=Buffer.alloc(0);this.parts=[];this.size=0;this.waiting=null;this.sent=this.got=0;this.dead=null;socket.setNoDelay(true);
  socket.on('data',d=>{this.parts.push(d);this.size+=d.length;this.serve();});const end=e=>{this.dead||=e instanceof Error?e:no('line');this.serve();};socket.on('error',end);socket.on('close',end);
 }
 serve(){
  if(!this.waiting)return;const w=this.waiting;if(this.size>=4){if(this.parts.length>1&&(this.parts[0].length<4))this.parts=[Buffer.concat(this.parts)];const n=this.parts[0].readUInt32BE(0);
   if(n<1||n>w.most){this.waiting=null;return w.bad(no('line'));}if(this.size>=n+4){const all=this.parts.length>1?Buffer.concat(this.parts):this.parts[0];this.parts=all.length>n+4?[all.subarray(n+4)]:[];this.size=all.length-n-4;this.waiting=null;return w.ok(all.subarray(4,n+4));}}
  if(this.dead){this.waiting=null;w.bad(this.dead);}
 }
 take(most,ms=9000){return new Promise((ok,bad)=>{const t=ms&&setTimeout(()=>{this.waiting=null;bad(no('line'));},ms),end=go=>x=>{clearTimeout(t);go(x);};this.waiting={most,ok:end(ok),bad:end(bad)};this.serve();});}
 put(b){const n=Buffer.alloc(4);n.writeUInt32BE(b.length);this.socket.write(Buffer.concat([n,b]));}
 say(x){this.put(Buffer.from(JSON.stringify(x)));}
 async hear(){const x=JSON.parse((await this.take(4096)).toString());if(x.error)throw no(x.error);return x;}
 lock(n,m,phone){const salt=Buffer.concat([n,m]),up=stretch(salt,this.kept,'up'),down=stretch(salt,this.kept,'down');this.mine=phone?up:down;this.theirs=phone?down:up;}
 send(x){const c=createCipheriv('aes-256-gcm',this.mine,count(this.sent++));this.put(Buffer.concat([c.update(JSON.stringify(x)),c.final(),c.getAuthTag()]));}
 async read(ms=0){const b=await this.take(MOST,ms);if(b.length<17)throw no('line');const c=createDecipheriv('aes-256-gcm',this.theirs,count(this.got++));c.setAuthTag(b.subarray(-16));return JSON.parse(Buffer.concat([c.update(b.subarray(0,-16)),c.final()]).toString());}
 async meet(){const x=await this.read(9000);if(x.op!=='hi'||!/^[0-9a-f]{12}$/.test(x.id))throw no('line');this.id=x.id;this.name=String(x.name||'').slice(0,60);}
 close(){this.socket.destroy();}
}
const same=(a,b)=>a.length===b.length&&timingSafeEqual(a,b);
/** The phone. With `key` it is a known television, without one `code` makes a key, which is `kept` afterwards. */
export async function call({host,port=PORT,id,name,key=null,code=''}){
 const socket=net.connect({host,port});await new Promise((ok,bad)=>{socket.once('connect',ok);socket.once('error',bad);socket.setTimeout(6000,()=>{if(socket.connecting){socket.destroy();bad(no('line'));}});});const line=new Line(socket);
 try{
  const n=randomBytes(16);let m;
  if(key){line.say({v:1,want:'open',id,n:b64(n)});m=need(await line.hear(),'n',16,16);line.kept=key;}
  else{
   const me=own(),a=me.pk;line.say({v:1,want:'pair',id,n:b64(n),pk:b64(a)});const x=await line.hear(),b=need(x,'pk',60,200);m=need(x,'n',16,16);
   for(let i=0;i<ROUNDS;i++){const fresh=randomBytes(16),bit=+code>>i&1;line.say({c:b64(veil(fresh,a,b,bit,i))});const said=need(await line.hear(),'c',32,32);line.say({n:b64(fresh)});if(!same(said,veil(need(await line.hear(),'n',16,16),b,a,bit,i)))throw no('code');}
   line.kept=stretch('infinity tv 1',agree(me.key,b),Buffer.concat([a,b]));
  }
  line.lock(n,m,true);line.send({op:'hi',id,name});await line.meet();return line;
 }catch(e){line.close();throw e;}
}
/** The television. `house.code()` is the number on the screen, `house.key(phone)` the long key of a phone; either may be null. */
export async function answer(socket,{id,name},house){
 const line=new Line(socket),refuse=why=>{line.say({error:why});socket.end();return no(why);};
 try{
  const x=await line.hear();if(x.v!==1||!/^[0-9a-f]{12}$/.test(x.id))throw no('line');if(x.want==='look'){line.say({id,name});socket.end();return null;}
  const n=need(x,'n',16,16),m=randomBytes(16);
  if(x.want==='open'){line.kept=house.key(x.id);if(!line.kept)throw refuse('gone');line.say({n:b64(m)});}
  else if(x.want==='pair'){
   const a=need(x,'pk',60,200),code=house.code();if(code==null)throw refuse('shut');const me=own(),b=me.pk;line.say({pk:b64(b),n:b64(m)});
   for(let i=0;i<ROUNDS;i++){const fresh=randomBytes(16),bit=+code>>i&1,said=need(await line.hear(),'c',32,32);line.say({c:b64(veil(fresh,b,a,bit,i))});if(!same(said,veil(need(await line.hear(),'n',16,16),a,b,bit,i)))throw refuse('code');line.say({n:b64(fresh)});}
   line.kept=stretch('infinity tv 1',agree(me.key,a),Buffer.concat([a,b]));line.fresh=true;
  }else throw no('line');
  line.lock(n,m,false);await line.meet();if(line.id!==x.id)throw no('line');line.send({op:'hi',id,name});return line;
 }catch(e){if(!['gone','shut','code'].includes(e.message))line.close();throw e;}
}
