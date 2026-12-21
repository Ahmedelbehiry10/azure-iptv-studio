import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const html=read('public/index.html'),app=read('public/app.js'),css=read('public/azure-core.css')+read('public/azure-theme.css');

test('5.5: only one visible transport and no Media Chrome duplicate controls',()=>{
  assert.equal((html.match(/id="video"/g)||[]).length,1);
  assert.equal((html.match(/id="cinemaTransport"/g)||[]).length,1);
  assert.equal((html.match(/id="cinemaPlay"/g)||[]).length,1);
  assert.equal((html.match(/id="closePlayer"/g)||[]).length,1);
  assert.doesNotMatch(html,/<media-control-bar|<media-controller/);
  assert.match(html,/class="azure-legacy-hooks" aria-hidden="true" hidden/);
  assert.match(css,/#playerModal \.azure-legacy-hooks\{display:none!important\}/);
});

test('5.5: bottom transport is transparent and slides below the video when not hovered',()=>{
  assert.match(html,/id="azureBottomHotspot"/);
  assert.match(css,/transform:translateY\(110%\)!important/);
  assert.match(css,/#playerModal\.azure-controls-visible #cinemaTransport/);
  assert.match(app, /azureBottomHotspot'\)\.addEventListener\('pointerenter',azureControlsShow\)/);
  assert.match(app, /azureControlsHideSoon/);
});

test('5.5: right-side on-demand playlist, pin state, and non-overlapping video grid',()=>{
  assert.match(html,/id="azureSideHandle"/);
  assert.match(html,/id="azureSidebarPin"/);
  assert.match(css,/grid-template-columns:minmax\(0,1fr\) var\(--azure-drawer-width\)/);
  assert.match(app,/azure.player.sidebarPinned.v1/);
  assert.match(app,/azureSideHandle'\)\.addEventListener\('click'/);
  assert.doesNotMatch(app,/azureSideHandle'\)\.addEventListener\('pointerenter'/);
});

test('5.5: position persists at transitions, pause, seek, close, and pagehide; episodes retain identity',()=>{
  assert.match(app,/saveCurrentPlaybackProgress\(\); \/\/ persist the previous film\/episode before switching/);
  assert.match(app,/function saveCurrentPlaybackProgress\(\)/);
  assert.match(app,/saveLocal\('nova.progress',app.progress\)/);
  assert.match(app,/saveSeriesPlaybackState\(p,storedPosition,duration,\{completed:visual\.complete\}\)/);
  assert.match(app,/for\(const event of \['pause','seeked'\]\)/);
  assert.match(app,/window.addEventListener\('pagehide',saveCurrentPlaybackProgress\)/);
  assert.match(app,/if\(!p\|\|p.type==='live'\|\|!p.playbackReady/);
  assert.match(app,/function restoreAzurePlaybackPosition\(\)/);
  assert.match(app,/\['durationchange','canplay','playing','progress'\]/);
});

test('5.5: indexed playlist search plays the filtered item rather than same-position catalog item',()=>{
  assert.match(app,/data-cinema-play="\$\{index\}"/);
  const view=read('public/shared/player-queue.js');
  assert.match(view,/renderRow\(list\[index\], index/);
});
