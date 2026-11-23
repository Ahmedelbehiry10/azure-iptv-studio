// During npm install, bundle hls.js locally for offline Windows playback.
import { access, mkdir, copyFile } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'node_modules', 'hls.js', 'dist', 'hls.min.js');
const to = join(root, 'public', 'vendor', 'hls.min.js');
try {
  await access(from);
  await mkdir(join(root, 'public', 'vendor'), { recursive: true });
  await copyFile(from, to);
  console.log('Bundled hls.js for offline Windows playback');
} catch {
  console.warn('hls.js is not installed; run npm install to enable offline HLS playback');
}
