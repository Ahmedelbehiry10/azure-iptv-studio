// Pure, credential-free player health report. Never include source URLs, profile IDs or headers.
function safeErrorCode(value) {
  const input=String(value||'');
  return /^[A-Za-z][A-Za-z0-9_.-]{0,49}$/.test(input) && !/(?:password|username|secret|token|auth|key|url)/i.test(input) ? input : 'redacted';
}
export function diagnosticEvent(kind, details='') {
  const kinds = new Set(['hls-network', 'hls-media', 'video', 'stall', 'recovery', 'ready']);
  const safeKind = kinds.has(kind) ? kind : 'video';
  const safeDetail = safeErrorCode(details);
  return { kind: safeKind, details: safeDetail, time: new Date().toISOString() };
}
export function currentBuffer(ranges,position) {
  if(!ranges || !Number.isFinite(position))return null;
  for(let i=0;i<ranges.length;i++)if(ranges.start(i)<=position && position<ranges.end(i))return ranges.end(i)-position;
  return 0;
}
export function buildDiagnosticReport({engine='HTML5',resolution='',buffer=null,dropped=null,events=[]}={}) {
  const safeEngine=['HLS.js','HTML5','MPV'].includes(engine)?engine:'HTML5';
  const res=/^\d{1,5}x\d{1,5}$/.test(String(resolution))?resolution:'unknown';
  const reading=value=>Number.isFinite(value)?String(Math.max(0,Math.round(value))):'unavailable';
  const lines=['Infinity Player diagnostics (no streaming URLs or account details)',`Engine: ${safeEngine}`,`Resolution: ${res}`,`Buffered seconds: ${reading(buffer)}`,`Dropped frames: ${reading(dropped)}`];
  for(const ev of events.slice(-15)){
    const date=Number.isFinite(Date.parse(ev.time))?new Date(ev.time).toISOString():'unknown';
    const type=String(ev.kind||'video').replace(/[^a-z-]/g,'').slice(0,30);
    const detail=safeErrorCode(ev.details);
    lines.push(`${date}: ${type}${detail?' / '+detail:''}`);
  }
  return lines.join('\n');
}
