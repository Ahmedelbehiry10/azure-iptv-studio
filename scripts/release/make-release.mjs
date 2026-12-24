#!/usr/bin/env node
// Signs Infinity Studio releases for the built-in updater.
//
//   node make-release.mjs keygen
//       Creates the signing key once, in %USERPROFILE%\.azure-release\ (never share it,
//       keep a backup). Prints the public key that goes into package.json → azureUpdate.publicKey.
//
//   node make-release.mjs sign <build.zip> --version 6.5.6 [--channel preview] [--notes CHANGES.txt]
//       Writes azure-update.json and azure-update.json.sig next to the ZIP and prints the
//       `gh release create` command that uploads the three files.
//
// The app installs a release only if azure-update.json is signed by this key and the ZIP
// matches the SHA-256 and size written in it.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

// AZURE_RELEASE_KEY picks another key file (for example a test key).
const KEY_FILE = process.env.AZURE_RELEASE_KEY || path.join(os.homedir(), '.azure-release', 'azure-release-key.pem');
const KEY_DIR = path.dirname(KEY_FILE);
const args = process.argv.slice(2);
const flag = (name, fallback = '') => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : fallback; };
const die = msg => { console.error('✗ ' + msg); process.exit(1); };
const publicKeyOf = privateKey => crypto.createPublicKey(privateKey).export({ type: 'spki', format: 'der' }).toString('base64');

if (args[0] === 'keygen') {
  if (fs.existsSync(KEY_FILE)) die(`المفتاح موجود بالفعل: ${KEY_FILE}\n  لو عملت مفتاح جديد، النسخ القديمة من التطبيق مش هتقبل تحديثاتك.`);
  const { privateKey } = crypto.generateKeyPairSync('ed25519');
  fs.mkdirSync(KEY_DIR, { recursive: true });
  fs.writeFileSync(KEY_FILE, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600, flag: 'wx' });
  // Only the current Windows user may read the key.
  if (process.platform === 'win32') { try { execFileSync('icacls', [KEY_FILE, '/inheritance:r', '/grant:r', `${process.env.USERNAME}:F`], { stdio: 'ignore' }); } catch {} }
  console.log('✓ اتعمل مفتاح التوقيع:', KEY_FILE);
  console.log('  خد منه نسخة احتياطية في مكان آمن، وما ترفعوش على GitHub ولا تبعته لحد.');
  console.log('\nالمفتاح العام (بيتحط في package.json → azureUpdate.publicKey):\n' + publicKeyOf(privateKey));
} else if (args[0] === 'sign') {
  const zip = args[1];
  if (!zip || !fs.existsSync(zip)) die('حدد ملف الـ ZIP: node make-release.mjs sign <build.zip> --version 6.5.6');
  // The updater of 6.5.5 and earlier looks for the program under its earlier name.
  let inside = []; try { inside = execFileSync('tar', ['-tf', zip], { encoding: 'utf8', maxBuffer: 1 << 26 }).split(/\r?\n/); } catch { die('مش قادر أقرا الـ ZIP'); }
  if (!inside.includes('Infinity Studio.exe')) die('الـ ZIP لازم يكون جواه Infinity Studio.exe في أول مستوى');
  if (!inside.includes('Azure IPTV Studio.exe')) console.warn('! تنبيه: النسخ القديمة (6.5.5 وقبلها) مش هتقدر تتحدث من الـ ZIP ده. حط جواه كمان نسخة من البرنامج باسم Azure IPTV Studio.exe.');
  const version = flag('version').replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) die('اكتب رقم النسخة: --version 6.5.6');
  const channel = flag('channel', 'preview');
  const notesFile = flag('notes');
  const notes = notesFile ? fs.readFileSync(notesFile, 'utf8').replace(/^\uFEFF/, '').slice(0, 6000) : '';
  if (!fs.existsSync(KEY_FILE)) die(`مفيش مفتاح توقيع. شغّل الأول: node make-release.mjs keygen`);
  const privateKey = crypto.createPrivateKey(fs.readFileSync(KEY_FILE));
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(zip, 'r'), buf = Buffer.alloc(8 << 20); let n, size = 0;
  while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) { hash.update(buf.subarray(0, n)); size += n; }
  fs.closeSync(fd);
  const manifest = { version, channel, date: new Date().toISOString(), asset: path.basename(zip), size, sha256: hash.digest('hex'), notes };
  const bytes = Buffer.from(JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  const signature = crypto.sign(null, bytes, privateKey).toString('base64');
  if (!crypto.verify(null, bytes, crypto.createPublicKey(privateKey), Buffer.from(signature, 'base64'))) die('التوقيع فشل');
  const dir = path.dirname(path.resolve(zip));
  fs.writeFileSync(path.join(dir, 'azure-update.json'), bytes);
  fs.writeFileSync(path.join(dir, 'azure-update.json.sig'), signature + '\n');
  console.log(`✓ اتوقّع: ${manifest.asset}  (${(size / 1048576).toFixed(1)} MB)  sha256 ${manifest.sha256.slice(0, 16)}…`);
  console.log('  المفتاح العام:', publicKeyOf(privateKey));
  console.log('\nارفع الإصدار (محتاج GitHub CLI، والـ tag لازم يطابق رقم النسخة):');
  const q = s => `"${s}"`;
  console.log(`gh release create v${version} ${q(path.resolve(zip))} ${q(path.join(dir, 'azure-update.json'))} ${q(path.join(dir, 'azure-update.json.sig'))} --title ${q('Infinity Studio ' + version)}${notesFile ? ' --notes-file ' + q(path.resolve(notesFile)) : ' --notes ""'}${channel === 'preview' ? ' --prerelease' : ''}`);
} else {
  console.log('الاستخدام:\n  node make-release.mjs keygen\n  node make-release.mjs sign <build.zip> --version 6.5.6 [--channel preview] [--notes CHANGES.txt]');
}
