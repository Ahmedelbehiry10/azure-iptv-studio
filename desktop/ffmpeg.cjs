'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
async function isFfmpegExecutable(candidate) {
  if (!candidate || !/ffmpeg(?:\.exe)?$/i.test(path.basename(candidate))) return false;
  try { return (await fs.stat(candidate)).isFile(); } catch { return false; }
}
async function findFfmpeg(savedPath = '', env = process.env) {
  if (await isFfmpegExecutable(savedPath)) return savedPath;
  // The bundled, known-version build comes before anything found on PATH.
  const bundled = process.resourcesPath && path.join(process.resourcesPath, 'tools', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
  if (bundled && await isFfmpegExecutable(bundled)) return bundled;
  const sep = process.platform === 'win32' ? ';' : path.delimiter;
  const names = process.platform === 'win32' ? ['ffmpeg.exe'] : ['ffmpeg','ffmpeg.exe'];
  for (const folder of String(env.PATH || '').split(sep)) for (const name of names) {
    const file = path.join(folder, name);
    if (await isFfmpegExecutable(file)) return file;
  }
  return require('./studio-download.cjs').locateTool('ffmpeg');
}
module.exports = { findFfmpeg, isFfmpegExecutable };
