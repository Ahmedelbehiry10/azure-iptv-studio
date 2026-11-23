import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const installer = readFileSync(path.join(root, 'scripts/install-windows-deps.ps1'), 'utf8');

test('Windows Electron recovery tries official source then two documented mirror path layouts', () => {
  assert.match(installer, /official GitHub Electron release/);
  assert.match(installer, /https:\/\/npmmirror\.com\/mirrors\/electron\//);
  assert.match(installer, /Dir = 'v\{\{ version \}\}'/);
  assert.match(installer, /Dir = '\{\{ version \}\}'/);
  assert.match(installer, /\$env:ELECTRON_MIRROR = \[string\]\$source\.Mirror/);
  assert.match(installer, /\$env:ELECTRON_CUSTOM_DIR = \[string\]\$source\.Dir/);
  assert.match(installer, /Remove-Item Env:ELECTRON_MIRROR/);
});

test('Windows Electron recovery reuses installed npm packages and retains verified offline option', () => {
  assert.match(installer, /REUSE.*npm JavaScript dependencies/);
  assert.match(installer, /--ignore-scripts/);
  assert.match(installer, /Get-FileHash -LiteralPath \$zipPath -Algorithm SHA256/);
  assert.match(installer, /Install-OfflineElectron/);
  assert.match(installer, /Test-ElectronRuntime/);
  assert.match(installer, /Remove-Item -LiteralPath \$pathTxt -Force/);
  assert.match(installer, /\$initialMirror = \$env:ELECTRON_MIRROR/);
  assert.doesNotMatch(installer, /Remove-Item[^\n]*(?:appdata|subscriptions|userData)/i);
});

