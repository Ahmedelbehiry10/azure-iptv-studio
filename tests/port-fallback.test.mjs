import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

await test('NOVA selects another port when the requested one is already taken', async () => {
  const busy = http.createServer((_req, res) => res.end('BUSY'));
  await new Promise(resolve => busy.listen(0, '127.0.0.1', resolve));
  const occupied = busy.address().port;
  const dataDir = await mkdtemp(path.join(os.tmpdir(), 'nova-port-test-'));
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, PORT: String(occupied), NOVA_DATA_DIR: dataDir, NOVA_OPEN_BROWSER: '0' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let output = '';
  child.stdout.on('data', chunk => { output += chunk.toString(); });
  child.stderr.on('data', chunk => { output += chunk.toString(); });
  try {
    let url;
    for (let i = 0; i < 100; i++) {
      url = output.match(/Azure IPTV Studio started at (http:\/\/127\.0\.0\.1:\d+)/)?.[1];
      if (url) break;
      if (child.exitCode !== null) throw Error(`NOVA exited early: ${output}`);
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.ok(url, `startup address was not printed: ${output}`);
    assert.notEqual(Number(new URL(url).port), occupied, 'must avoid the occupied port');
    const res = await fetch(url + '/');
    assert.equal(res.status, 200);
    assert.match(await res.text(), /Azure IPTV Studio/);
    assert.match(output, /is occupied/);
  } finally {
    child.kill('SIGTERM');
    if (child.exitCode === null) await new Promise(resolve => child.once('exit', resolve));
    await new Promise(resolve => busy.close(resolve));
    await rm(dataDir, { recursive: true, force: true });
  }
});
