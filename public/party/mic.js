class PartyMic extends AudioWorkletProcessor {
 constructor(){
  super();this.pcm=new Int16Array(3200);this.cursor=0;this.sum=0;
 }
 process(inputs){
  const samples=inputs[0]?.[0];
  if(samples)for(const sample of samples){
   this.sum+=sample*sample;
   this.pcm[this.cursor++]=Math.round(Math.min(1,Math.max(-1,sample))*32767);
   if(this.cursor===3200){
    if(this.sum/3200>0.00006)this.port.postMessage(this.pcm);
    this.cursor=0;this.sum=0;
   }
  }
  return true;
 }
}
registerProcessor('party-mic',PartyMic);
