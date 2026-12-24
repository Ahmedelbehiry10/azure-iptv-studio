'use strict';
/** The app used to be called Azure IPTV Studio. Once its data has moved, what it left in Windows under that name goes, so that
 *  nothing is announced twice and notices carry the present name. The earlier app folder and its data are not touched. */
const fs = require('node:fs'), path = require('node:path'), { promisify } = require('node:util'), { execFile } = require('node:child_process');
const hash = dir => require('node:crypto').createHash('sha256').update(dir).digest('hex').slice(0, 10);
const schtasks = args => promisify(execFile)(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'schtasks.exe'), args, { windowsHide: true, timeout: 10000 });
/** `from` is the folder that the data came from, `user` the present one, `menu` the Start menu (left out: shortcuts stay). */
async function retire({ from, user, renewals = false, menu = '', id, readLink, run = schtasks }) {
  const mark = path.join(user, 'old-name-retired.txt'); if (!from || fs.existsSync(mark)) return false;
  // A task that was never made is nothing to complain about.
  for (const kind of ['Matches', ...(renewals ? ['Renewal'] : [])]) await run(['/Delete', '/TN', 'Azure IPTV Studio ' + kind + ' ' + hash(from), '/F']).catch(() => {});
  // Windows itself cuts the last letter off when it makes the shortcut for notices.
  if (menu) for (const name of ['Azure IPTV Studio.lnk', 'Azure IPTV Studi.lnk']) try { const file = path.join(menu, name); if (readLink(file).appUserModelId === id) fs.rmSync(file); } catch {}
  fs.writeFileSync(mark, new Date().toISOString()); return true;
}
module.exports = { retire };
