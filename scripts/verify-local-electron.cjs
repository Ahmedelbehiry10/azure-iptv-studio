// Validate the locally-installed, official npm Electron runtime before packaging.
// electron-builder is configured to copy it via build.electronDist rather than download it again.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const nodeModules = path.join(root, 'node_modules', 'electron');
const dist = path.join(nodeModules, 'dist');
const required = ['electron.exe', 'icudtl.dat', 'resources.pak', path.join('resources', 'default_app.asar')];
let failed = false;
if (process.platform !== 'win32') {
  console.error('[ERROR] This build step runs on Windows only.');
  process.exit(1);
}
try {
  const packageMeta = JSON.parse(fs.readFileSync(path.join(nodeModules, 'package.json'), 'utf8'));
  console.log(`[LOCAL ELECTRON] Installed version: ${packageMeta.version}`);
  const versionFile = path.join(dist, 'version');
  if (fs.existsSync(versionFile)) {
    const runtimeVersion = fs.readFileSync(versionFile, 'utf8').trim().replace(/^v/, '');
    if (runtimeVersion !== packageMeta.version) {
      console.error(`[ERROR] Electron runtime version ${runtimeVersion} is different from installed package ${packageMeta.version}.`);
      failed = true;
    }
  }
  const exePath = path.join(dist, 'electron.exe');
  if (fs.existsSync(exePath)) {
    const fd = fs.openSync(exePath, 'r');
    try {
      const dos = Buffer.alloc(64);
      if (fs.readSync(fd, dos, 0, 64, 0) !== 64 || dos.toString('ascii', 0, 2) !== 'MZ') {
        throw new Error('Electron executable has no valid Windows MZ header');
      }
      const peOffset = dos.readUInt32LE(0x3c);
      if (peOffset < 64 || peOffset > 4096) throw new Error('Electron executable has an invalid PE header offset');
      const pe = Buffer.alloc(6);
      if (fs.readSync(fd, pe, 0, 6, peOffset) !== 6 || pe.toString('binary', 0, 4) !== 'PE\0\0') {
        throw new Error('Electron executable has no valid Windows PE header');
      }
      const machine = pe.readUInt16LE(4);
      if (machine !== 0x8664) {
        throw new Error(`Electron runtime is not Windows x64 (machine=0x${machine.toString(16)})`);
      }
    } finally { fs.closeSync(fd); }
  }

} catch (e) {
  console.error(`[ERROR] Electron is not installed correctly: ${e.message}`);
  failed = true;
}
for (const name of required) {
  const file = path.join(dist, name);
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size < 1) throw new Error('missing/empty file');
  } catch {
    console.error(`[ERROR] Missing Electron runtime file: ${name}`);
    failed = true;
  }
}
if (failed) {
  console.error('[FIX] Close Azure/Electron, then run npm rebuild electron. If that fails, use BUILD_AZURE_WINDOWS_MIRROR.bat.');
  process.exit(1);
}
console.log('[OK] Windows x64 Electron runtime is installed. electron-builder will reuse node_modules\\electron\\dist.');
