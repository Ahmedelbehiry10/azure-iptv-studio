import {echoFilter} from './echo-filter.js';
/** Keeps what lies above the reach of the recognizer out of the sound. Without it the hiss of س and ش folds back over the words. */
function smooth(inputRate){
  const half=Math.max(8,Math.round(32*inputRate/48000)),size=2*half+1,cut=7400/inputRate,tap=new Float32Array(size),past=new Float32Array(size+1);let sum=0,at=0,begun=false;
  for(let i=0;i<size;i++){const x=i-half;tap[i]=(x?Math.sin(2*Math.PI*cut*x)/(Math.PI*x):2*cut)*(.54-.46*Math.cos(2*Math.PI*i/(size-1)));sum+=tap[i];}
  for(let i=0;i<size;i++)tap[i]/=sum;
  const from=back=>{let v=0,k=at-1-back;for(let i=0;i<size;i++){if(k<0)k+=size+1;v+=tap[i]*past[k--];}return v;};
  return {push(v){if(!begun){begun=true;past.fill(v);}past[at]=v;at=(at+1)%(size+1);},read:between=>between?from(0)*(1-between)+from(1)*between:from(0)};
}
// Deliver 100 ms frames at the sample rate used by the recognizer.
export function pcmFrames(inputRate, emit) {
  let frame = new Int16Array(1600), index = 0, phase = 0, energy = 0;
  const filter = inputRate > 16000 ? smooth(inputRate) : null;
  function write(value) {
    value = Math.max(-1, Math.min(1, value));
    frame[index++] = Math.round(value * 32767);
    energy += value * value;
    if (index === frame.length) {
      emit({pcm: frame, level: Math.sqrt(energy / index)});
      frame = new Int16Array(1600);
      energy = 0;
      index = 0;
    }
  }
  return samples => {
    for (const sample of samples) {
      phase += 16000;
      if (!filter) {
        while (phase >= inputRate) { phase -= inputRate; write(sample); }
        continue;
      }
      filter.push(sample);
      if (phase < inputRate) continue;
      phase -= inputRate;
      write(filter.read(phase / 16000));
    }
  };
}

function bounded(operation, ms, signal) {
  return new Promise((resolve, reject) => {
    let timer;
    const settle = (callback,value) => {
      clearTimeout(timer);
      signal.removeEventListener('abort',aborted);
      callback(value);
    };
    const aborted = () => settle(reject,new Error('Microphone capture stopped'));
    timer = setTimeout(() => settle(reject,new Error('Audio input timed out')),ms);
    signal.addEventListener('abort',aborted,{once:true});
    if (signal.aborted) aborted();
    Promise.resolve(operation).then(value=>settle(resolve,value),error=>settle(reject,error));
  });
}

/** Opens the microphone without what this computer itself is playing, whichever program plays it. Where that is not possible, without this app's own sound. */
export async function openMicrophone(){
  const ask=echoCancellation=>navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation,noiseSuppression:true,autoGainControl:true},video:false});
  try { return await ask('all'); }
  catch (error) { if (error.name === 'NotAllowedError' || error.name === 'NotFoundError') throw error; return ask(true); }
}

// What the computer plays, for the filter. It is asked of the app's own process, lives only while a microphone is open, and never leaves this page.
let reference=null,room=null;
async function playingSound(){
  const api=globalThis.window?.novaDesktop;if(!api?.hearPlaying)return null;
  if(!reference){
    const r=reference={users:0,filters:new Set(),stop:new AbortController(),stream:null};
    r.ready=(async()=>{
      const asked=new Promise((ok,bad)=>{const t=setTimeout(()=>bad(Error('timeout')),4000);addEventListener('azure:hear-playing',()=>{clearTimeout(t);
        navigator.mediaDevices.getDisplayMedia({video:{width:16,height:16,frameRate:1},audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}}).then(ok,bad);},{once:true});});
      asked.catch(()=>{});await api.hearPlaying();const stream=await asked;for(const t of stream.getVideoTracks())t.stop();
      const sound=new MediaStream(stream.getAudioTracks());if(!sound.getAudioTracks().length)throw Error('no sound');r.stream=stream;if(r.stop.signal.aborted){stream.getTracks().forEach(t=>t.stop());return;}
      if(!await trackInput(sound,r.stop.signal,f=>{const now=performance.now();for(const x of r.filters)x.playing(f.pcm,now);},()=>{if(reference===r)reference=null;}))throw Error('no frames');
    })();
    r.ready.catch(()=>{r.stop.abort();r.stream?.getTracks().forEach(t=>t.stop());if(reference===r)reference=null;});
  }
  const r=reference;r.users++;return r;
}
const letGo=r=>{if(--r.users>0)return;r.stop.abort();r.stream?.getTracks().forEach(t=>t.stop());if(reference===r)reference=null;};
/** Every frame goes through the filter first. Without the sound of the computer the frames pass as they are. */
async function withoutFilm(signal,emit){
  let filter=null;const r=await playingSound().catch(()=>null);if(!r)return emit;
  signal.addEventListener('abort',()=>{room=filter?.learned()||room;if(filter)r.filters.delete(filter);letGo(r);},{once:true});if(signal.aborted){letGo(r);return emit;}
  r.ready.then(()=>{if(!signal.aborted){filter=echoFilter(room);r.filters.add(filter);}}).catch(()=>{});
  return f=>{if(!filter)return emit(f);for(const x of filter.clean(f.pcm,performance.now()))emit(x);};
}

// Not every Chromium release exposes audio track processors. Prove that a real
// frame arrived before selecting this path, including on hosts without speakers.
async function trackInput(stream, signal, emit, onError) {
  if (typeof MediaStreamTrackProcessor !== 'function') return false;
  let reader, track, rate, feed;
  function consume(frame) {
    try {
      if (rate !== frame.sampleRate) { rate = frame.sampleRate; feed = pcmFrames(rate,emit); }
      const mono = new Float32Array(frame.numberOfFrames);
      frame.copyTo(mono,{planeIndex:0,format:'f32-planar'});
      feed(mono);
    } finally { frame.close(); }
  }
  const stop = () => { track?.stop(); reader?.cancel().catch(()=>{}); };
  try {
    track = stream.getAudioTracks()[0].clone();
    reader = new MediaStreamTrackProcessor({track}).readable.getReader();
    signal.addEventListener('abort',stop,{once:true});
    const first = await bounded(reader.read(),1000,signal);
    if (first.done || !first.value) throw new Error('No microphone frames');
    consume(first.value);
  } catch {
    signal.removeEventListener('abort',stop);
    stop();
    return false;
  }
  (async()=>{
    try {
      while (!signal.aborted) {
        const {value,done} = await reader.read();
        if (done) break;
        if (signal.aborted) { value.close(); break; }
        consume(value);
      }
      if (!signal.aborted) onError();
    } catch { if (!signal.aborted) onError(); }
    finally { signal.removeEventListener('abort',stop);stop();reader.releaseLock(); }
  })();
  return true;
}

export async function captureMicrophone(stream, context, signal, give, onError) {
  const emit = await withoutFilm(signal,give);
  if (await trackInput(stream,signal,emit,onError)) return;
  signal.throwIfAborted();
  await bounded(context.resume(),4500,signal);
  signal.throwIfAborted();
  const source = context.createMediaStreamSource(stream);
  const mute = context.createGain();
  mute.gain.value = 0;
  let node;
  try {
    await bounded(context.audioWorklet.addModule('/shared/speech-pcm.js'),1200,signal);
    signal.throwIfAborted();
    node = new AudioWorkletNode(context,'azure-speech-pcm',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});
    node.port.onmessage = event => { if (!signal.aborted) emit(event.data); };
  } catch {
    signal.throwIfAborted();
    // Some desktop audio drivers open the microphone but never start the worklet.
    const feed = pcmFrames(context.sampleRate,emit);
    node = context.createScriptProcessor(2048,1,1);
    node.onaudioprocess = event => { if (!signal.aborted) feed(event.inputBuffer.getChannelData(0)); };
  }
  source.connect(node);
  node.connect(mute);
  mute.connect(context.destination);
  signal.addEventListener('abort',() => {
    source.disconnect();node.disconnect();mute.disconnect();
    if (node.port) node.port.onmessage = null;
    else node.onaudioprocess = null;
  },{once:true});
}
