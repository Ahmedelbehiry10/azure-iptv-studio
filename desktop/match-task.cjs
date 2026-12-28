'use strict';
/** One task of Windows that wakes the app, without a window, a little before the matches the person asked to be told about.
 *  It is written anew when the times change and taken away when there is nothing to tell. */
const fs = require('node:fs/promises'), path = require('node:path'), { promisify } = require('node:util'), { execFile } = require('node:child_process');
const FLAG = '--match-reminder', OPEN = '--open-match=';
const xml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const nameOf = dir => 'Infinity Studio Matches ' + require('node:crypto').createHash('sha256').update(dir).digest('hex').slice(0, 10);
/** No end is set for the run: a person who opens the app from the notice goes on using that very program. */
const taskXml = (exe, times) => `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
<Triggers>${times.map(t => `<TimeTrigger><StartBoundary>${new Date(t).toISOString().slice(0, 19)}Z</StartBoundary><Enabled>true</Enabled></TimeTrigger>`).join('')}</Triggers>
<Principals><Principal id="Author"><LogonType>InteractiveToken</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>
<Settings><MultipleInstancesPolicy>Parallel</MultipleInstancesPolicy><DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries><StopIfGoingOnBatteries>false</StopIfGoingOnBatteries><StartWhenAvailable>true</StartWhenAvailable><ExecutionTimeLimit>PT0S</ExecutionTimeLimit></Settings>
<Actions Context="Author"><Exec><Command>${xml(exe)}</Command><Arguments>${FLAG}</Arguments></Exec></Actions>
</Task>`;
const schtasks = args => promisify(execFile)(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'schtasks.exe'), args, { windowsHide: true, timeout: 10000 });
let line = Promise.resolve();
function sync({ dir, exe, times, run = schtasks }) {
  return line = line.catch(() => {}).then(async () => {
    const state = path.join(dir, 'match-task.txt'), goal = times.length ? exe + '|' + times.join(',') : '', had = await fs.readFile(state, 'utf8').catch(() => '');
    if (had === goal) return false;
    if (goal) {
      const file = path.join(dir, 'match-task.xml');
      await fs.writeFile(file, '\ufeff' + taskXml(exe, times), 'utf16le');
      try { await run(['/Create', '/TN', nameOf(dir), '/XML', file, '/F']); } finally { await fs.rm(file, { force: true }); }
    } else await run(['/Delete', '/TN', nameOf(dir), '/F']);
    await fs.writeFile(state, goal, { mode: 0o600 }); return true;
  });
}
const wanted = argv => argv.find(a => a.startsWith(OPEN))?.slice(OPEN.length) || '';
/** A shared link of a film or a show, as Windows hands it to the app. */
const SCHEME = 'infinity-studio', isLink = a => a.length < 4000 && a.toLowerCase().startsWith(SCHEME + '://open'), linkIn = argv => argv.find(isLink) || '';
module.exports = { FLAG, OPEN, SCHEME, sync, taskXml, nameOf, wanted, linkIn, mine: a => a === FLAG || a.startsWith(OPEN) || isLink(a) };
