import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const read = async file => readFile(new URL('../' + file, import.meta.url), 'utf8');
const rootFile = file => new URL('../' + file, import.meta.url);

test('Azure brand text and unique Windows icon are wired into application UI and packaging', async () => {
  const html = await read('public/index.html');
  const pkg = JSON.parse(await read('package.json'));
  const desktop = await read('desktop/main.cjs');
  assert.match(html, /Azure <span>IPTV<\/span> Studio/);
  assert.match(html, /By Ahmed EL-Behiry/);
  assert.match(html, /assets\/azure-a-icon.png/);
  assert.match(html, /\/azure-brand.css/);
  assert.equal(pkg.productName, 'Azure IPTV Studio');
  assert.equal(pkg.build.productName, 'Azure IPTV Studio');
  assert.equal(pkg.build.win.icon, 'desktop/assets/azure.ico');
  assert.match(desktop, /title: 'Azure IPTV Studio'/);
  assert.ok((await stat(rootFile('desktop/assets/azure.ico'))).size > 10000);
  assert.ok((await stat(rootFile('public/assets/azure-a-icon.png'))).size > 10000);
});

test('Legacy NOVA user data and settings remain readable after rebranding', async () => {
  const main = await read('desktop/main.cjs');
  const server = await read('server.mjs');
  const app = await read('public/app.js');
  assert.match(main, /legacyUserData/);
  assert.match(main, /app\.setPath\('userData', legacyUserData\)/);
  assert.match(server, /\.nova-iptv/);
  assert.match(app, /loadLocal\('nova\.studio\.settings'/);
  assert.match(app, /Azure IPTV Studio', 'NOVA Studio'/);
  assert.match(app, /azure\.identity\.migrated\.v1/);
});
