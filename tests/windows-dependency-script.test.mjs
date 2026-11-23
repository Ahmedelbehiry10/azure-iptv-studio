import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Regression check for the 5.5.0 Windows PowerShell parser failure.
test('Windows install script has no dangling Boolean continuation operators', () => {
  const source = readFileSync(new URL('../scripts/install-windows-deps.ps1', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /-(?:and|or)\s*`?\s*$/m, 'Dangling PowerShell -and/-or continuation');
  for (const key of ['$hasElectron', '$hasBuilder', '$hasHls', '$hasInstallerPackage', '$hasBuilderPackage', '$hasHlsPackage']) {
    assert.ok(source.includes(key), `${key} missing from independent dependency checks`);
  }
  assert.match(source, /return \(\$hasElectron -and \$hasBuilder -and \$hasHls\)/);
});
