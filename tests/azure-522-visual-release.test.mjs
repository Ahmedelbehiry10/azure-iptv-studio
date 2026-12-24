import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('6.5.5 release stamp and control-center language switch exist in delivered HTML', () => {
  const html = read('public/index.html');
  const css = read('public/azure-core.css')+read('public/azure-theme.css');
  const app = read('public/app.js');
  assert.match(html, /INFINITY 6\.5\.5 · PRO PLAYER/);
  assert.doesNotMatch(html, /id="azureLanguageQuick"/);
  assert.match(app, /\['language','لغة الواجهة','select'/);
  assert.match(html, /data-view="settings"/);
  assert.match(html, /id="azureBuildStamp"/);
  assert.match(html, /azure-theme\.css/);
  assert.doesNotMatch(html, /data-view="epg"/);
  assert.match(app, /const AZURE_UI_RELEASE = '6\.5\.5'/);
  assert.match(app, /AZURE_UI_RELEASE/);
  assert.match(app, /getBuildInfo/);
  assert.match(css, /#playerModal \.cinema-transport\{position:absolute/);
  assert.match(css, /#playerModal \.cinema-transport-actions\{display:grid/);
  assert.match(css, /\.azure-build-stamp/);
});

test('5.3.0 build identity is reported by Electron and static assets cannot be reused from stale HTTP cache', () => {
  const main = read('desktop/main.cjs');
  const preload = read('desktop/preload.cjs');
  const server = read('server.mjs');
  assert.match(main, /ipcMain\.handle\('azure:buildInfo'/);
  assert.match(preload, /getBuildInfo:/);
  assert.match(server, /'Cache-Control': 'no-store, max-age=0'/);
});
