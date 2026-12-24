import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const read = async file => readFile(new URL('../' + file, import.meta.url), 'utf8');
const rootFile = file => new URL('../' + file, import.meta.url);

test('the Infinity Studio name, logo and Windows icon are wired into the interface and the packaging', async () => {
  const html = await read('public/index.html'), css = await read('public/infinity.css'), pkg = JSON.parse(await read('package.json')), desktop = await read('desktop/main.cjs');
  assert.match(html, /<title>Infinity Studio/);assert.match(html, /aria-label="Infinity Studio, By Ahmed EL-Behiry"><!--LOGO--><svg/);assert.match(html, /\/azure-theme.css/);
  for (const world of ['light', 'grid', 'stark', 'gate']) assert.match(css, new RegExp('=' + world + '\\]\\{--logo-gold:'));
  assert.equal(pkg.productName, 'Infinity Studio');assert.equal(pkg.build.productName, 'Infinity Studio');
  assert.equal(pkg.build.win.icon, 'desktop/assets/infinity.ico');assert.match(desktop, /'Infinity Studio'/);
  // What ties an installed copy to its data, its updates and Windows does not change with the name.
  assert.equal(pkg.build.appId, 'com.ahmedelbehiry.azureiptvstudio');assert.equal(pkg.azureUpdate.repo, 'Ahmedelbehiry10/azure-iptv-studio');
  assert.ok((await stat(rootFile('desktop/assets/infinity.ico'))).size > 10000);
});
test('nobody reads the old name in the app any more', async () => {
  for (const file of ['public/index.html', 'public/app.js', 'public/shared/azure-i18n.js', 'public/shared/assistant.js', 'public/party/guest.html', 'relay/guest.html', 'desktop/main.cjs', 'desktop/tv-receivers.mjs']) {
    const left = (await read(file)).split('\n').filter(line => /Azure IPTV|AZURE (PLAYER|<)|مساعد Azure/.test(line) && !/'NOVA Studio'/.test(line));
    assert.deepEqual(left, [], file);
  }
});
test('an update may bring the program under its new name', async () => {
  const source = await read('desktop/updater.cjs');
  assert.match(source, /\[EXE, this\.exeName\]\.find/);assert.match(source, /Exe: this\.nextExe\(this\.staged\), Old: this\.exeName/);
});

test('Legacy NOVA user data and settings remain readable after rebranding', async () => {
  const main = await read('desktop/main.cjs');
  const server = await read('server.mjs');
  const app = await read('public/app.js');
  // Earlier folders are copied into the one that every version reads; tests/data-home.test.mjs follows the move itself.
  assert.match(main, /app\.setPath\('userData', HOME\.user\)/);
  assert.match(await read('desktop/data-home.cjs'), /NOVA IPTV Studio/);
  assert.match(server, /\.nova-iptv/);
  assert.match(app, /loadLocal\('nova\.studio\.settings'/);
  assert.match(app, /'Infinity Studio', 'Azure IPTV Studio', 'NOVA Studio'/);
  assert.match(app, /azure\.identity\.migrated\.v1/);
});
