'use strict';
// A smoke check of the actual packaged app, not just of development source files.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname,'..');
const dir = path.join(root,'dist','INFINITY_6.7.1_PORTABLE');
const exe = path.join(dir,'Infinity Studio.exe');
const asar = path.join(dir,'resources','app.asar');
for (const file of [exe,asar]) {
  if (!fs.existsSync(file) || !fs.statSync(file).size) { console.error('[ERROR] Missing: '+file); process.exit(1); }
}
const bytes = fs.readFileSync(asar);
const markers = ['voice-search.js','story-search.mjs','localized-story.mjs','azure-core.css','INFINITY 6.7.1','azure-theme.css','library-presentation.js','watchNextUp','NotoSansArabic-Regular.ttf', 'azure-update.js','azure-epg-656.js', 'azureBuildStamp','catalog-sidebar','By Ahmed EL-Behiry'];
for (const marker of markers) {
  if (!bytes.includes(Buffer.from(marker,'utf8'))) {
    console.error('[ERROR] The packaged app is missing fresh UI marker: '+marker);
    process.exit(1);
  }
}
console.log('[OK] Packaged resources/app.asar contains all Azure 6.7.1 UI markers.');
