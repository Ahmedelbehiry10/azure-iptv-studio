import {pcmFrames} from './microphone-capture.js';
class SpeechPCM extends AudioWorkletProcessor {
  constructor() {
    super();
    this.feed = pcmFrames(sampleRate, frame => this.port.postMessage(frame, [frame.pcm.buffer]));
  }
  process(inputs) {
    const samples = inputs[0]?.[0];
    if (samples) this.feed(samples);
    return true;
  }
}
registerProcessor('azure-speech-pcm', SpeechPCM);
