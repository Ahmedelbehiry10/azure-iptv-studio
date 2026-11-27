class SpeechPCM extends AudioWorkletProcessor{
 constructor(){super();this.buffer=new Int16Array(1600);this.index=0;this.energy=0;this.ticks=0;this.total=0;this.n=0;}
 process(inputs){
   const data=inputs[0]?.[0];if(!data)return true;
   for(const sample of data){
     this.total+=sample;this.n++;this.ticks+=16000;
     if(this.ticks<sampleRate)continue;this.ticks-=sampleRate;
     const s=Math.max(-1,Math.min(1,this.total/this.n));this.total=0;this.n=0;
     this.buffer[this.index++]=Math.round(s*32767);this.energy+=s*s;
     if(this.index===1600){const pcm=this.buffer;this.port.postMessage({pcm,level:Math.sqrt(this.energy/1600)},[pcm.buffer]);this.buffer=new Int16Array(1600);this.index=0;this.energy=0;}
   }return true;
 }
}
registerProcessor('azure-speech-pcm',SpeechPCM);

