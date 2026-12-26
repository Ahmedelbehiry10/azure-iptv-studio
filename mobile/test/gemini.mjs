// Gemini that is not there: the list of its models, typed steps, and a spoken conversation over the same packets. For trials only.
import http from 'node:http';import crypto from 'node:crypto';
const frame=o=>{const b=Buffer.from(JSON.stringify(o)),n=b.length,h=n<126?Buffer.from([0x81,n]):n<65536?Buffer.from([0x81,126,n>>8,n&255]):Buffer.from([0x81,127,0,0,0,0,n>>>24,n>>16&255,n>>8&255,n&255]);return Buffer.concat([h,b]);};
/** `step(contents)` gives a typed step. `talk(line)` is told of each packet and answers with `line.say`, `line.call` and `line.heard`. */
export function gemini({step,talk}){
 const saw={asks:[],packets:[],audio:0},s=http.createServer(async(q,r)=>{
  r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Access-Control-Allow-Headers','*');if(q.method==='OPTIONS')return r.end();let body='';for await(const b of q)body+=b;r.setHeader('Content-Type','application/json');
  if(!/^key-of-the-trial/.test(q.headers['x-goog-api-key']||'')){r.statusCode=400;return r.end(JSON.stringify({error:{status:'INVALID_ARGUMENT',message:'API key not valid.',details:[{reason:'API_KEY_INVALID'}]}}));}
  if(/\/models(\?|$)/.test(q.url))return r.end(JSON.stringify({models:[{name:'models/gemini-3-flash-lite',supportedGenerationMethods:['generateContent']},{name:'models/gemini-live-3',supportedGenerationMethods:['bidiGenerateContent']}]}));
  const ask=JSON.parse(body);saw.asks.push(ask);r.end(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(step(ask.contents,saw.asks.length))}]},finishReason:'STOP'}],usageMetadata:{}}));
 });
 s.on('upgrade',(q,c)=>{
  c.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+crypto.createHash('sha1').update(q.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')+'\r\n\r\n');saw.address=q.url;c.on('error',()=>{});
  const send=o=>c.writable&&c.write(frame(o)),line={send,heard:text=>send({serverContent:{inputTranscription:{text}}}),call:(name,args={},id='c'+Math.random())=>send({toolCall:{functionCalls:[{id,name,args}]}}),
   /** Words with the sound that goes with them: a low hum of the right length. */
   say(text,end=true){for(const w of text.match(/\S+\s*/g)||[]){const n=Math.round(24000*.075*w.length),b=Buffer.alloc(n*2);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(2200*Math.sin(i*.05)*Math.sin(Math.PI*i/n)),i*2);send({serverContent:{outputTranscription:{text:w},modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm;rate=24000',data:b.toString('base64')}}]}}});}if(end)send({serverContent:{turnComplete:true}});}};
  let have=Buffer.alloc(0),parts=[];c.on('data',d=>{have=Buffer.concat([have,d]);for(;;){if(have.length<6)return;let n=have[1]&127,at=2;if(n===126){n=have.readUInt16BE(2);at=4;}else if(n===127){if(have.length<14)return;n=Number(have.readBigUInt64BE(2));at=10;}if(have.length<at+4+n)return;const mask=have.subarray(at,at+4),b=Buffer.from(have.subarray(at+4,at+4+n)).map((x,i)=>x^mask[i&3]),op=have[0]&15,fin=have[0]&128;have=have.subarray(at+4+n);if(op===8)return c.end();if(op>2)continue;parts.push(b);if(!fin)continue;
   const m=JSON.parse(Buffer.concat(parts));parts=[];if(m.setup){saw.setup=m.setup;send({setupComplete:{}});}if(m.realtimeInput?.audio){saw.audio++;continue;}saw.packets.push(m);talk?.(line,m,saw);}});
 });
 return new Promise(ok=>s.listen(0,'127.0.0.1',()=>ok({url:'http://127.0.0.1:'+s.address().port,saw,close(){s.closeAllConnections();s.close();}})));
}
