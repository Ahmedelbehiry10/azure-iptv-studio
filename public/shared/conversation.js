export function conversation(stream,{offer,search,note,end}){
 const peer=new RTCPeerConnection(),speaker=new Audio(),events=peer.createDataChannel('oai-events'),seen=new Set();let closed=false,responding=false,toolsPending=0,needsReply=false;
 let ready,fail,timeout;const connected=new Promise((ok,bad)=>{ready=ok;fail=bad;});connected.catch(()=>{});
 const send=packet=>{if(!closed&&events.readyState==='open')events.send(JSON.stringify(packet));};
 const reply=()=>{if(!closed&&needsReply&&!responding&&!toolsPending&&events.readyState==='open'){needsReply=false;responding=true;send({type:'response.create'});}};
 for(const track of stream.getAudioTracks())peer.addTrack(track,stream);
 peer.ontrack=({streams,track})=>{speaker.srcObject=streams[0]||new MediaStream([track]);speaker.play().catch(()=>note('اضغط لتفعيل صوت الرد'));};
 peer.onconnectionstatechange=()=>{if(!closed&&peer.connectionState==='failed')end('انقطع اتصال المحادثة الصوتية');};
 events.onopen=()=>{clearTimeout(timeout);ready();note('اتكلم، وتقدر تقاطع الرد أو تسأل تاني');};events.onclose=()=>{fail(Error('انتهى الاتصال الصوتي'));if(!closed)end('انتهى الاتصال الصوتي');};
 events.onmessage=async({data})=>{let event;try{event=JSON.parse(data);}catch{return;}
   if(event.type==='response.created'){responding=true;return;}
   if(event.type==='response.done'){responding=false;reply();return;}
   if(event.type==='error'){end('تعذر إكمال المحادثة الصوتية');return;}
   if(event.type!=='response.function_call_arguments.done'||event.name!=='search_media'||!event.call_id||seen.has(event.call_id))return;
   seen.add(event.call_id);toolsPending++;let result=[];
   try{const {query,exclude}=JSON.parse(event.arguments);if(typeof query==='string'&&query.trim())result=await search(query.slice(0,480),Array.isArray(exclude)?exclude.slice(0,30):[]);}catch{}
   send({type:'conversation.item.create',item:{type:'function_call_output',call_id:event.call_id,output:JSON.stringify({results:result})}});toolsPending--;needsReply=true;reply();
 };
 return {async start(){const local=await peer.createOffer();await peer.setLocalDescription(local);const sdp=await offer(peer.localDescription.sdp);if(!closed){timeout=setTimeout(()=>fail(Error('تعذر إنشاء الاتصال الصوتي المباشر')),14000);await peer.setRemoteDescription({type:'answer',sdp});await connected;}},
 close(){if(closed)return;closed=true;clearTimeout(timeout);fail(Error('أُلغي الاتصال'));events.close();peer.close();speaker.pause();speaker.srcObject=null;}};
}
