import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = f => readFileSync(new URL('../'+f,import.meta.url),'utf8');

test('Azure 5.4: primary navigation is horizontal, with all user sections retained',()=>{
 const html=read('public/index.html'),css=read('public/azure-core.css')+read('public/azure-theme.css');
 for(const view of ['home','live','movie','series','unified','favorites','downloads','playlist','settings'])
  assert.match(html,new RegExp('data-view="'+view+'"'));
 assert.match(html,/class="nav-item" data-view="movie"/);
 assert.match(html,/id="manageBtn"/);
 assert.doesNotMatch(html,/id="moreNavToggle"/);
 assert.match(css,/\.sidebar \.nav \{[^}]*flex-direction:row/s);
 assert.match(html,/By Ahmed EL-Behiry/);
 assert.doesNotMatch(html,/Interface language/);
 assert.doesNotMatch(html,/data-view="epg"/);
});

test('Azure 5.4: categories have a real searchable sidebar and home includes shelves',()=>{
 const js=read('public/app.js'),css=read('public/azure-core.css')+read('public/azure-theme.css');
 assert.match(js,/id="catalogSidebarSearch"/);
 assert.match(js,/catalog-shell/);
 assert.match(js,/nova-featured/);
 assert.match(js,/nova-home-shelf/);
 assert.doesNotMatch(js,/class="nova-tool-cards"/);
 assert.match(css,/\.catalog-shell \{display:grid/);
 assert.match(css,/\.catalog-sidebar \{position:sticky/);
});

test('Azure 5.5: a single custom control bar replaces Media Chrome duplicate controls',()=>{
 const html=read('public/index.html'),app=read('public/app.js');
 assert.match(html, /<video id="video" playsinline autoplay preload="metadata"><\/video>/);
 assert.doesNotMatch(html, /<media-controller|<media-control-bar|media-chrome\.js/);
 assert.equal((html.match(/id="cinemaTransport"/g)||[]).length,1);
 assert.equal((html.match(/id="cinemaPlay"/g)||[]).length,1);
 assert.match(html,/id="azureBottomHotspot"/);
 assert.match(html,/id="azureSidebarPin"/);
 assert.match(app,/azureSidebarPinned/);
 assert.match(app,/function setAzureDrawer/);
 assert.match(app,/saveCurrentPlaybackProgress/);
 assert.equal(JSON.parse(read('package.json')).scripts.postinstall,'node scripts/vendor-hls.mjs');
 assert.doesNotMatch(read('scripts/install-windows-deps.ps1'),/media-chrome/);
});

test('Azure 5.5 portable output and displayed version match the source',()=>{
 assert.equal(JSON.parse(read('package.json')).version,'6.7.1');
 assert.match(read('BUILD_WINDOWS.bat'),/INFINITY_6\.7\.1_PORTABLE/);
 assert.match(read('scripts/verify-packaged-azure.cjs'),/azure-theme\.css/);
 assert.match(read('public/app.js'),/const AZURE_UI_RELEASE = '6\.7\.1'/);
 assert.match(read('server.mjs'),/6\.7\.1-windows/);
});
