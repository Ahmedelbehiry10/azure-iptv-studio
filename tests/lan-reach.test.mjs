import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {lanIPs} from '../desktop/party.mjs';
import {dlnaMime,playDLNA} from '../desktop/tv-protocol.mjs';
import {labelDevices,tvOutput} from '../desktop/tv-output.mjs';

const v4 = address => [{family: 'IPv4', address, internal: false}];

test('Watch Party invites use the Wi-Fi, not an overlay adapter listed before it', () => {
  const list = {'ZeroTier One [x]': v4('192.168.195.130'), 'vEthernet (WSL)': v4('172.20.0.1'), 'Wi-Fi': v4('192.168.86.250'), 'Loopback': [{family: 'IPv4', address: '127.0.0.1', internal: true}]};
  assert.deepEqual(lanIPs(undefined, list).map(n => n.address), ['192.168.86.250', '192.168.195.130', '172.20.0.1']);
  // The adapter holding the default route wins, even when its name looks virtual.
  assert.equal(lanIPs('192.168.195.130', list)[0].address, '192.168.195.130');
  assert.deepEqual(lanIPs(undefined, {'Ethernet': v4('8.8.8.8')}), []);
});

test('DLNA announces a stream under the name the TV lists for its format', () => {
  const tv = ['video/mp4', 'video/m3u8', 'video/x-mkv', 'video/vnd.dlna.mpeg-tts'];
  assert.equal(dlnaMime('application/vnd.apple.mpegurl', tv), 'video/m3u8');
  assert.equal(dlnaMime('video/mp4', tv), 'video/mp4');
  assert.equal(dlnaMime('video/x-matroska', tv), 'video/x-mkv');
  assert.equal(dlnaMime('video/mp2t', tv), 'video/vnd.dlna.mpeg-tts');
  assert.equal(dlnaMime('video/webm', tv), 'video/webm');
  assert.equal(dlnaMime('application/vnd.apple.mpegurl', undefined), 'application/vnd.apple.mpegurl');
});

test('DLNA retries Play while the TV is still opening the stream and sends the TV\'s format name', async t => {
  const calls = []; let refusals = 1;
  const server = http.createServer(async (req, res) => {
    let text = ''; for await (const d of req) text += d;
    const action = req.headers.soapaction.split('#')[1].replace('"', ''); calls.push([action, text]);
    if (action === 'Play' && refusals-- > 0) return res.writeHead(500).end('<UPnPError><errorCode>701</errorCode></UPnPError>');
    res.writeHead(200).end('<ok/>');
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); t.after(() => new Promise(done => server.close(done)));
  const device = {service: 'urn:schemas-upnp-org:service:AVTransport:1', control: 'http://127.0.0.1:' + server.address().port + '/c', accepts: ['video/m3u8']};
  await playDLNA(device, {url: 'http://192.168.1.4/watch/x.m3u8', mime: 'application/vnd.apple.mpegurl', title: 'Live'}, {retryDelay: 10});
  assert.deepEqual(calls.map(c => c[0]), ['SetAVTransportURI', 'Play', 'Play']);
  assert.match(calls[0][1], /http-get:\*:video\/m3u8:\*/);
});

test('two TVs of the same model get the end of their address in the list', () => {
  const rows = labelDevices([{type: 'DLNA', name: 'Hi TV', ip: '192.168.86.249'}, {type: 'DLNA', name: 'Hi TV', ip: '192.168.86.86'}, {type: 'DLNA', name: 'Den', ip: '192.168.86.5'}]);
  assert.deepEqual(rows.map(r => r.name), ['Hi TV · 249', 'Hi TV · 86', 'Den']);
});

test('a DLNA TV that never asks for the video is reported, and the stream is released', async () => {
  const freed = [];
  const output = tvOutput({discover: async () => [{name: 'TV', type: 'DLNA', ip: '192.168.1.9'}], interfaces: () => [], confirmTimeout: 30,
    sourceFor: async () => ({close: () => freed.push('source')}), relay: async () => ({url: 'http://x/', close: () => freed.push('relay')}),
    dlna: async () => ({stop: async () => freed.push('stop')})});
  const [d] = await output.list();
  await assert.rejects(output.start(d.id, {}), /جدار حماية ويندوز/);
  assert.deepEqual(freed, ['stop', 'relay', 'source']);
  assert.equal(output.status().device, '');
});

test('a DLNA TV that fetches the video is reported as playing', async () => {
  const output = tvOutput({discover: async () => [{name: 'TV', type: 'DLNA', ip: '192.168.1.9'}], interfaces: () => [], confirmTimeout: 2000,
    sourceFor: async () => ({close() {}}), relay: async (_d, _s, {onAsk}) => { setTimeout(onAsk, 20); return {url: 'http://x/', close() {}}; },
    dlna: async () => ({stop: async () => {}})});
  const [d] = await output.list();
  assert.deepEqual(await output.start(d.id, {}), {device: 'TV'});
  await output.stop();
});
