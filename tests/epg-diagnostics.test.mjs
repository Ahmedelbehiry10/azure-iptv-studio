import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeEpgText,epgTime,normalizeEpgEntries,nowAndNext,epgClock} from '../public/shared/nova-epg.js';
import {diagnosticEvent,buildDiagnosticReport} from '../public/shared/nova-diagnostics.js';

test('EPG safely decodes base64 Unicode and preserves ordinary text',()=>{
  assert.equal(decodeEpgText('TmV3cw=='),'News');
  assert.equal(decodeEpgText(Buffer.from('الأخبار').toString('base64')),'الأخبار');
  assert.equal(decodeEpgText('مساء الخير'),'مساء الخير');
  assert.equal(decodeEpgText('The News'),'The News');
});
test('EPG selects actual now and next, not the first stale entry',()=>{
  const now=Date.parse('2026-11-08T12:00:00Z');
  const s=n=>Math.round((now+n*60000)/1000);
  const entries=[
    {title:'T2xk',start_timestamp:s(-120),stop_timestamp:s(-90)},
    {title:Buffer.from('Program Now').toString('base64'),start_timestamp:s(-30),stop_timestamp:s(20)},
    {title:Buffer.from('Program Next').toString('base64'),start_timestamp:s(20),stop_timestamp:s(70)}
  ];
  const result=nowAndNext(entries,now);
  assert.equal(result.current.title,'Program Now');
  assert.equal(result.next.title,'Program Next');
  assert.equal(result.isLiveNow,true);
  assert.equal(result.programs.length,2);
  assert.equal(epgTime(s(-30)),now-30*60000);
  assert.equal(epgTime('2026-11-08 12:00:00'),null,'naive provider time must not be guessed as user local offset');
  assert.match(epgClock(result.current),/^\d\d:\d\d$/);
});
test('EPG gracefully handles providers with unavailable timestamps and missing data',()=>{
  const items=normalizeEpgEntries({epg_listings:[{title:'Morning',start:'2026-11-08 12:00:00',end:'2026-11-08 13:00:00'}]});
  assert.equal(items.length,1);
  assert.equal(items[0].startMs,null);
  assert.equal(nowAndNext({epg_listings:[]}).current,null);
  assert.equal(epgClock(items[0]),'12:00');
});
test('diagnostic report strips URL/query fragments, never stores credentials',()=>{
  const event=diagnosticEvent('hls-network','manifestLoadError');
  const unsafe=diagnosticEvent('hls-network','manifestLoadError/?username=user&password=secret');
  const report=buildDiagnosticReport({engine:'HLS.js',resolution:'1920x1080',buffer:11.9,dropped:4,events:[event,unsafe]});
  assert.match(report,/HLS\.js/);
  assert.match(report,/1920x1080/);
  assert.match(report,/manifestLoadError/);
  assert.match(report,/redacted/);
  assert.doesNotMatch(report,/(user|secret|password|username|https?:\/\/)/i);
  assert.equal(buildDiagnosticReport({engine:'arbitrary',resolution:'../../secret'}).includes('../../secret'),false);
});
