import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const text = readFileSync(new URL('scripts/install-windows-deps.ps1', root), 'utf8');
const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));

test('Electron is pinned and only its reviewed npm install script is approved', () => {
  assert.equal(pkg.devDependencies.electron, '37.10.3');
  assert.equal(pkg.allowScripts['electron@37.10.3'], true);
  assert.equal(Object.keys(pkg.allowScripts).length, 1);
});

test('Windows recovery accepts only checksum-verified exact Electron release ZIP', () => {
  assert.match(text, /SHASUMS256\.txt/);
  assert.match(text, /Get-FileHash\s+-LiteralPath\s+\$zipPath\s+-Algorithm\s+SHA256/);
  assert.match(text, /\$actualHash -cne \$matchingLine/);
  assert.match(text, /archiveVersion -ne \$v/);
  assert.match(text, /--ignore-scripts/);
  assert.match(text, /Get-ElectronVersion/);
  assert.match(text, /Installing JavaScript dependencies; user settings and npm cache are preserved/);
  assert.match(text, /Electron download failed; moving to next source without reinstalling npm packages/);
  assert.match(text, /Test-ElectronRuntime/);
  assert.doesNotMatch(text, /-(?:and|or)\s*`?\s*$/m);
});
