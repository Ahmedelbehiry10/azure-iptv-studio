/* One open line to a room on the internet. When the network drops for a moment, the line opens again by itself and asks what was not answered. */
export function wire(base,token,Socket=WebSocket){
 let socket,n=0,closed=false,again;const waiting=new Map(),TWICE=['send','chat','react','ask'];
 const fail=(id,status)=>{const w=waiting.get(id);if(!w)return;waiting.delete(id);clearTimeout(w.timer);w.no(Object.assign(Error('line'),{status}));};
 const say=w=>{if(socket?.readyState===1){w.sent=true;socket.send(w.text);}};
 function open(){
  if(closed)return;const mine=socket=new Socket(base.replace(/^http/,'ws')+'/room',[token]);
  mine.onopen=()=>{for(const w of waiting.values())if(!w.sent)say(w);};
  mine.onmessage=({data})=>{const {n:id,result,error}=JSON.parse(data),w=waiting.get(id);if(!w)return;if(error)return fail(id,error);waiting.delete(id);clearTimeout(w.timer);w.ok(result);};
  mine.onclose=()=>{
   if(closed||mine!==socket)return;
   // What may not happen twice is given up. The rest is asked again.
   for(const [id,w] of [...waiting])if(w.sent){if(w.once)fail(id,0);else w.sent=false;}
   again=setTimeout(open,900);
  };
 }
 open();
 return {
  ask(action,data={},ms=20000){
   if(closed)return Promise.reject(Error('closed'));
   return new Promise((ok,no)=>{const id=++n,w={ok,no,text:JSON.stringify({n:id,action,data}),once:TWICE.includes(data?.op)||action==='join',sent:false};waiting.set(id,w);w.timer=setTimeout(()=>fail(id,0),ms);say(w);});
  },
  /** From now on the line belongs to this seat, also when it has to open again. */
  seat(id){token=id;},
  close(){closed=true;clearTimeout(again);const s=socket;setTimeout(()=>s?.close(),300);for(const id of [...waiting.keys()])fail(id,0);}
 };
}
