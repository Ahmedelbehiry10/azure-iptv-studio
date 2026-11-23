'use strict';
// Native playback uses the bundled Windows player or a user-selected installation.
const fs = require('node:fs/promises');
const path = require('node:path');
const { spawn } = require('node:child_process');

function validatePlaybackUrl(value, origin) {
  if (typeof value !== 'string') throw new Error('Invalid playback URL');
  const u = new URL(value);
  if (u.origin !== origin || u.search || u.hash || u.username || u.password ||
      !/^\/api\/external\/[a-f0-9]{48}$/.test(u.pathname)) throw new Error('Unsafe playback URL');
  return u.href;
}
function mpvArgs(url, wid = null) {
  if(wid!==null && (!Number.isSafeInteger(wid)||wid<1||wid>0xffffffff))throw new Error('معرّف نافذة MPV غير صالح');
  return [
    '--no-config', '--terminal=no', '--force-window=immediate', '--keep-open=no',
    '--title=NOVA IPTV', '--cache=yes', '--cache-secs=20', '--hwdec=auto-safe', ...(wid===null?[]:[`--wid=${wid}`]), '--', url
  ];
}
async function isExecutable(file) {
  if (!file || path.basename(file).toLowerCase() !== 'mpv.exe') return false;
  try { return (await fs.stat(file)).isFile(); } catch { return false; }
}
function mpvCandidates(custom, env = process.env) {
  const places = [custom];
  if(process.platform==='win32'){
    if(process.resourcesPath)places.push(path.join(process.resourcesPath,'tools','mpv','mpv.exe'));
    places.push(path.join(__dirname,'..','tools','mpv','mpv.exe'));
  }
  for (const folder of (env.PATH || '').split(path.delimiter)) if (folder) places.push(path.join(folder.replace(/^"|"$/g, ''), 'mpv.exe'));
  for (const folder of [
    env.ProgramFiles && path.join(env.ProgramFiles, 'mpv'),
    env['ProgramFiles(x86)'] && path.join(env['ProgramFiles(x86)'], 'mpv'),
    env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs', 'mpv'),
    env.USERPROFILE && path.join(env.USERPROFILE, 'scoop', 'apps', 'mpv', 'current'),
    env.ProgramData && path.join(env.ProgramData, 'chocolatey', 'bin')
  ]) if (folder) places.push(path.join(folder, 'mpv.exe'));
  return [...new Set(places.filter(Boolean))];
}
async function discoverMpv(custom, env = process.env) {
  for (const candidate of mpvCandidates(custom, env)) if (await isExecutable(candidate)) return candidate;
  return null;
}
async function spawnMpv(exe, url, origin, spawnProcess = spawn) {
  if (!await isExecutable(exe)) throw new Error('لم يتم العثور على ملف MPV.exe');
  const safeUrl = validatePlaybackUrl(url, origin);
  const child = spawnProcess(exe, mpvArgs(safeUrl), {
    windowsHide: true, shell: false, stdio: 'ignore'
  });
  await new Promise((resolve, reject) => {
    child.once('spawn', resolve);
    child.once('error', reject);
  });
  child.unref?.();
  return child;
}
module.exports = { validatePlaybackUrl, mpvArgs, isExecutable, discoverMpv, mpvCandidates, spawnMpv };
