export async function description(pc,offer){
 if(offer)await pc.setRemoteDescription({type:'offer',sdp:offer});
 await pc.setLocalDescription(offer?await pc.createAnswer():await pc.createOffer());
 if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
  const t=setTimeout(resolve,3500);
  pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);resolve()}};
 });
 return pc.localDescription.sdp;
}
