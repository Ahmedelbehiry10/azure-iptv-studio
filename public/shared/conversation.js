export function conversation(stream,{offer,search,note,end}){
 const peer=new RTCPeerConnection(),speaker=new Audio(),events=peer.createDataChannel('oai-events'),seen=new Set();let closed=false;
 const send=packet=>{if(!closed&&events.readyState==='open')events.send(JSON.stringify(packet));};
 for(const track of stream.getAudioTracks())peer.addTrack(track,stream);
 peer.ontrack=({streams,track})=>{speaker.srcObject=streams[0]||new MediaStream([track]);speaker.play().catch(()=>note('اضغط لتفعيل صوت الرد'));};
 peer.onconnectionstatechange=()=>{if(!closed&&peer.connectionState==='failed')end('انقطع اتصال المحادثة الصوتية');};
 events.onopen=()=>note('اتكلم، وتقدر تقاطع الرد أو تسأل تاني');events.onclose=()=>{if(!closed)end('انتهى الاتصال الصوتي');};
 events.onmessage=async({data})=>{let event;try{event=JSON.parse(data);}catch{return;}
   if(event.type==='error'){end('تعذر إكمال المحادثة الصوتية');return;}
   if(event.type!=='response.function_call_arguments.done'||event.name!=='search_media'||!event.call_id||seen.has(event.call_id))return;
   seen.add(event.call_id);let result=[];
   try{const {query,exclude}=JSON.parse(event.arguments);if(typeof query==='string'&&query.trim())result=await search(query.slice(0,480),Array.isArray(exclude)?exclude.slice(0,30):[]);}catch{}
   send({type:'conversation.item.create',item:{type:'function_call_output',call_id:event.call_id,output:JSON.stringify({results:result})}});send({type:'response.create'});
 };
 return {async start(){const local=await peer.createOffer();await peer.setLocalDescription(local);const sdp=await offer(peer.localDescription.sdp);if(!closed)await peer.setRemoteDescription({type:'answer',sdp});},
 close(){if(closed)return;closed=true;events.close();peer.close();speaker.pause();speaker.srcObject=null;}};
}
