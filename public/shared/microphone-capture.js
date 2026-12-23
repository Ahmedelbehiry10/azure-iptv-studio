// Deliver 100 ms frames at the sample rate used by the recognizer.
export function pcmFrames(inputRate, emit) {
  let frame = new Int16Array(1600), index = 0, phase = 0, sum = 0, count = 0, energy = 0;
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
      if (inputRate < 16000) {
        while (phase >= inputRate) { phase -= inputRate; write(sample); }
        continue;
      }
      sum += sample;
      count++;
      if (phase < inputRate) continue;
      phase -= inputRate;
      write(sum / count);
      sum = 0;
      count = 0;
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

export async function captureMicrophone(stream, context, signal, emit, onError) {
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
