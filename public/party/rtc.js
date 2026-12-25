// The graphics card makes H.264 copies, so many guests do not tire the processor, and every phone can show them.
export function preferCard(pc){
 try{
  const all=RTCRtpSender.getCapabilities('video').codecs,first=all.filter(c=>/h264/i.test(c.mimeType));
  if(first.length)for(const t of pc.getTransceivers())if((t.sender.track||t.receiver.track)?.kind==='video')t.setCodecPreferences([...first,...all.filter(c=>!first.includes(c))]);
 }catch{}
}
export async function description(pc,offer){
 if(offer)await pc.setRemoteDescription({type:'offer',sdp:offer});
 await pc.setLocalDescription(offer?await pc.createAnswer():await pc.createOffer());
 if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
  // The addresses of this device come at once. Some adapters keep the search open for seconds after the last useful one.
  let quiet;const t=setTimeout(finish,3500);
  function finish(){clearTimeout(t);clearTimeout(quiet);pc.onicecandidate=pc.onicegatheringstatechange=null;resolve()}
  pc.onicecandidate=e=>{if(e.candidate){clearTimeout(quiet);quiet=setTimeout(finish,450)}};
  pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')finish()};
 });
 return pc.localDescription.sdp;
}
