// Lets a voice through and keeps back what is quieter than the person allows: breath, a fan, the room.
class PartyGate extends AudioWorkletProcessor {
 constructor(){
  super();this.floor=0.006;this.hold=0;this.gain=0;this.smooth=0;this.peak=0;this.count=0;
  // Sound leaves 12 ms late, so the gate is already open when the first letter of a word passes.
  this.late=new Float32Array(Math.max(128,Math.round(sampleRate*0.012)));this.at=0;
  this.port.onmessage=({data})=>{this.floor=data};
 }
 process([input],[output]){
  const samples=input?.[0],out=output[0];if(!out)return true;
  let sum=0;if(samples)for(const x of samples)sum+=x*x;
  const level=samples?.length?Math.sqrt(sum/samples.length):0,block=out.length/sampleRate;
  // A single click is short: only a sound that lasts lifts the smoothed level over the floor.
  this.smooth+=(level-this.smooth)*(level>this.smooth?1-Math.exp(-block/0.008):1-Math.exp(-block/0.06));
  this.hold=this.smooth>this.floor?0.35:this.hold-block;
  const want=this.hold>0?1:0,step=1/(sampleRate*(want?0.006:0.09));
  for(let i=0;i<out.length;i++){
   this.gain=want?Math.min(1,this.gain+step):Math.max(0,this.gain-step);
   out[i]=this.late[this.at]*this.gain;this.late[this.at]=samples?.[i]||0;this.at=(this.at+1)%this.late.length;
  }
  for(let c=1;c<output.length;c++)output[c].set(out);
  this.peak=Math.max(this.peak,this.smooth);this.count+=out.length;
  if(this.count>sampleRate*0.08){this.port.postMessage({level:this.peak,open:this.hold>0});this.count=0;this.peak=0;}
  return true;
 }
}
registerProcessor('party-gate',PartyGate);
