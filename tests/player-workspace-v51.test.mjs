import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('5.1: cinema content, transport, and queue share one workspace',()=>{
 const html=read('public/index.html');
 const rootLayout=html.indexOf('id="novaPlayerLayout"'),main=html.indexOf('class="nova-player-main"'),video=html.indexOf('id="video"'),transport=html.indexOf('id="cinemaTransport"'),side=html.indexOf('id="novaPlayerSidebar"'),queue=html.indexOf('id="cinemaQueue"'),advanced=html.indexOf('id="cinemaAdvanced"');
 assert.ok(rootLayout>0&&rootLayout<main&&main<video&&video<transport&&transport<side&&side<queue&&advanced===-1);
 for(const id of ['novaSidebarQueue','novaSidebarCollapse','fullscreenBtn','cinemaFullscreen','novaFullscreenLabel'])assert.match(html,new RegExp(`id="${id}"`));
 assert.match(html,/azure-theme\.css/);
});
test('5.1: fullscreen controls use native Electron window and web fallback',()=>{
 const preload=read('desktop/preload.cjs'),main=read('desktop/main.cjs'),app=read('public/app.js');
 assert.match(preload,/windowFullscreen: .*nova:windowFullscreen/);
 assert.match(main,/ipcMain\.handle\('nova:windowFullscreen'/);
 assert.match(main,/window\.setFullScreen\(desired\)/);
 assert.match(main,/input\.key==='F11'/);
 assert.match(app,/requestFullscreen\(\)/);
 assert.match(app,/novaFullscreenActive\|\|document\.fullscreenElement/);
});
test('5.1: video centers independently of Arabic layout and sidebar scrolls, not entire player',()=>{
 const css=read('public/azure-core.css')+read('public/azure-theme.css');
 assert.match(css,/direction:ltr;overflow:hidden/);
 assert.match(css,/object-position:center center/);
 assert.match(css,/object-fit:contain/);
 assert.match(css,/overflow-y:auto!important/);
 assert.match(css,/grid-template-columns:minmax\(0,1fr\)/);
});
