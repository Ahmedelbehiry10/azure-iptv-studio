import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repair = readFileSync(path.join(root, 'scripts/restore-electron-from-cache.ps1'), 'utf8');
const installer = readFileSync(path.join(root, 'scripts/install-windows-deps.ps1'), 'utf8');
const launcher = readFileSync(path.join(root, 'REPAIR_ELECTRON_FROM_CACHE.bat'), 'utf8');

test('cached ZIP recovery does not use the broken npm ZIP extractor or delete user data', () => {
  assert.match(repair, /System\.IO\.Compression\.ZipFile\]::ExtractToDirectory/);
  assert.match(repair, /LOCALAPPDATA/);
  assert.match(repair, /electron\\Cache/);
  assert.match(repair, /Test-ZipStructure/);
  assert.match(repair, /Test-PE64/);
  assert.match(repair, /Test-ExpectedChecksum/);
  assert.match(repair, /path\.txt/);
  assert.doesNotMatch(repair, /Remove-Item[^\n]*(?:appdata|subscriptions|userData|downloads)/i);
});

test('build automatically tries cached extraction before repeated downloads and after downloaded ZIP', () => {
  const matches = installer.match(/Invoke-CachedElectronRecovery/g) ?? [];
  assert.ok(matches.length >= 3);
  assert.match(installer, /native Windows recovery fixed Electron extraction/i);
  assert.match(installer, /Test-ElectronRuntime/);
  assert.match(launcher, /restore-electron-from-cache\.ps1/);
});
