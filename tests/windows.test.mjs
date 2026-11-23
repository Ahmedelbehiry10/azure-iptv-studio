import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { EventEmitter } from 'node:events';
import os from 'node:os';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { validatePlaybackUrl, mpvArgs, isExecutable, discoverMpv, spawnMpv } = require('../desktop/mpv.cjs');
const origin = 'http://127.0.0.1:4173';
const token = 'b'.repeat(48);

test('native MPV playback URL is limited to temporary local grant', () => {
  assert.equal(validatePlaybackUrl(`${origin}/api/external/${token}`, origin), `${origin}/api/external/${token}`);
  for (const u of [
    'https://evil.example/api/external/' + token,
    `${origin}/api/play?profile=1`,
    `${origin}/api/external/${token}?x=1`,
    `${origin}/api/external/${token}#fragment`,
    `${origin}/api/external/${'z'.repeat(48)}`,
    `http://127.0.0.1:4174/api/external/${token}`
  ]) assert.throws(() => validatePlaybackUrl(u, origin));
});

test('MPV subprocess arguments cannot contain arbitrary options', () => {
  const args = mpvArgs(`${origin}/api/external/${token}`);
  assert.ok(args.includes('--no-config'));
  assert.equal(args.at(-2), '--');
  assert.equal(args.at(-1), `${origin}/api/external/${token}`);
});

test('MPV binary can be located and launched without shell expansion', async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'nova-mpv-test-'));
  try {
    const exe = path.join(folder, 'mpv.exe');
    await writeFile(exe, 'stub');
    assert.equal(await isExecutable(exe), true);
    assert.equal(await discoverMpv(exe, { PATH: '' }), exe);
    const fallback=await discoverMpv(path.join(folder,'other.exe'),{PATH:''});
    if(process.platform==='win32'&&fallback){assert.equal(path.basename(fallback),'mpv.exe');assert.equal(await isExecutable(fallback),true);}
    else assert.equal(fallback,null);
    let call;
    const fakeSpawn = (binary, args, options) => {
      call = { binary, args, options };
      const child = new EventEmitter();
      child.unref = () => {};
      queueMicrotask(() => child.emit('spawn'));
      return child;
    };
    await spawnMpv(exe, `${origin}/api/external/${token}`, origin, fakeSpawn);
    assert.equal(call.binary, exe);
    assert.equal(call.options.shell, false);
    assert.equal(call.args.at(-1), `${origin}/api/external/${token}`);
  } finally { await rm(folder, { recursive: true, force: true }); }
});
