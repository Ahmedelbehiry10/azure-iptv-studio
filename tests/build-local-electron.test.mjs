import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => readFileSync(path.join(root, file), 'utf8');

test('Azure 5.10.0 uses installed Electron runtime for Windows packaging', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.version, '5.10.0');
  assert.equal(pkg.build.electronDist, 'node_modules/electron/dist');
  assert.match(pkg.scripts['build:win:dir'], /electron-builder --win dir --x64/);
  const check = read('scripts/verify-local-electron.cjs');
  assert.match(check, /electron\.exe/);
  assert.match(check, /process\.platform !== 'win32'/);
  assert.match(check, /default_app\.asar/);
});

test('clean Windows build uses unique release directory and refuses an old running instance', () => {
  const builder = read('BUILD_WINDOWS.bat');
  const portable = read('BUILD_AZURE_PORTABLE_ONLY.bat');
  assert.match(builder, /tasklist \/FI "IMAGENAME eq Azure IPTV Studio\.exe"/);
  assert.match(builder, /call node scripts\\verify-local-electron\.cjs/);
  assert.match(builder, /rmdir \/s \/q "dist\\win-unpacked"/);
  assert.match(builder, /call npm run build:win:dir/);
  assert.match(builder, /rename "dist\\win-unpacked" "AZURE_5\.10\.0_PORTABLE"/);
  assert.match(builder, /call node scripts\\verify-packaged-azure\.cjs/);
  assert.match(builder, /scripts\\package-windows-zip\.ps1/);
  assert.match(builder, /if \/I "%AZURE_SKIP_INSTALLER%"=="1" goto success/);
  assert.match(portable, /set "AZURE_SKIP_INSTALLER=1"/);
  assert.match(read('scripts/package-windows-zip.ps1'), /Azure IPTV Studio 5\.10\.0 PORTABLE\.zip/);
});
