'use strict';
// A smoke check of the actual packaged app, not just of development source files.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname,'..');
const dir = path.join(root,'dist','AZURE_5.10.0_PORTABLE');
const exe = path.join(dir,'Azure IPTV Studio.exe');
const asar = path.join(dir,'resources','app.asar');
for (const file of [exe,asar]) {
  if (!fs.existsSync(file) || !fs.statSync(file).size) { console.error('[ERROR] Missing: '+file); process.exit(1); }
}
const bytes = fs.readFileSync(asar);
const markers = ['voice-search.js','story-search.mjs','localized-story.mjs','playback510.css','AZURE 5.10.0','cinema-library.css','library-presentation.js','watchNextUp','NotoSansArabic-Regular.ttf', 'azure-player-55.css','azure-layout-54.css', 'azureBuildStamp','catalog-sidebar','By Ahmed EL-Behiry'];
for (const marker of markers) {
  if (!bytes.includes(Buffer.from(marker,'utf8'))) {
    console.error('[ERROR] The packaged app is missing fresh UI marker: '+marker);
    process.exit(1);
  }
}
console.log('[OK] Packaged resources/app.asar contains all Azure 5.10.0 UI markers.');
