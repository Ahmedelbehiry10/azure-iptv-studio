'use strict';
const { app, BrowserWindow, shell, session, ipcMain, dialog, screen, net, Notification, safeStorage, powerSaveBlocker, powerMonitor, Tray, Menu, nativeImage, utilityProcess } = require('electron');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const renewal=require('./renewal-reminders.cjs'),reminderOnly=process.argv.includes('--renewal-reminder');
const matchTask=require('./match-task.cjs'),matchOnly=process.argv.includes(matchTask.FLAG);
const background=require('./background-index.cjs'),indexOnly=process.argv.includes(background.FLAG);
// Watch Party: a phone on the Wi-Fi often cannot resolve the random ".local" names Chromium puts in place of the
// host's address, so the call never connects. The room is LAN-only and the guest already knows this address from the invite.
app.commandLine.appendSwitch('disable-features','WebRtcHideLocalIpsWithMdns');
// Preview builds ("azureChannel":"preview" in package.json) keep their own settings,
// accounts and Windows identity so they never overwrite the stable installation.
const PREVIEW = /preview/i.test(String(require('../package.json').azureChannel || ''));
const APP_ID = PREVIEW ? renewal.id + '.preview' : renewal.id;
if(process.platform==='win32')app.setAppUserModelId(APP_ID);
// Lets server.mjs wrap its data key with Windows DPAPI. Only called after app 'ready'.
globalThis.__azureKeyProtector = {
  available: () => { try { return safeStorage.isEncryptionAvailable(); } catch { return false; } },
  encrypt: buf => safeStorage.encryptString(buf.toString('base64')),
  decrypt: buf => Buffer.from(safeStorage.decryptString(buf), 'base64')
};
// A tester names the data folder. A run that this app started itself only inherits the name.
const TESTING = Boolean(process.env.NOVA_DATA_DIR) && !process.env.AZURE_DATA_AUTO;
const { dataHome, settled, takeBack, origin: cameFrom } = require('./data-home.cjs'), backupFlow = require('./backup-flow.cjs');
let HOME = null;
if (TESTING) { if (process.env.AZURE_USER_DATA) app.setPath('userData', process.env.AZURE_USER_DATA); }
else {
  // Every version of the app, wherever it was unzipped, reads the same folder.
  const place = process.env.AZURE_TEST_HOME || '';
  try { HOME = dataHome({ home: place || os.homedir(), appData: place ? path.join(place, 'AppData', 'Roaming') : app.getPath('appData'), exe: process.execPath }); }
  catch (error) { console.error('[AZURE]', error.message); if (!indexOnly && !reminderOnly && !matchOnly) dialog.showErrorBox('Infinity Studio', error.message); app.exit(1); process.exit(1); }
  app.setPath('userData', HOME.user);
  process.env.NOVA_DATA_DIR = HOME.data; process.env.AZURE_DATA_AUTO = '1';
}
const DATA_HOME = process.env.NOVA_DATA_DIR;
let restored = false;
/** Called once this is known to be the only copy of the app that is running. A restore that was prepared before the app
 *  closed is put in place now, while nothing is open. */
function settleData() { restored = backupFlow.apply(dataDirs()); }
const dataDirs = () => ({ user: app.getPath('userData'), data: DATA_HOME, index: DATA_HOME });
const { findFfmpeg, isFfmpegExecutable } = require('./ffmpeg.cjs');
const { DownloadManager } = require('./download-manager.cjs');
const { openBackend } = require('./backend-host.cjs');
const { saveM3uPlaylist } = require('./playlist-save.cjs');
const { Updater } = require('./updater.cjs');
const { YtdlpUpdater } = require('./ytdlp-update.cjs');
const { locateTool } = require('./studio-download.cjs');
let updater = null;
let window = null;
let backend = null;
let origin = '';
let openingWindow = false;
let savedFfmpegPath = '';
let backendApi = null;
let quitting = false;
let awake = null;
// Windows must not put the laptop to sleep in the middle of a download, and the taskbar button shows how far it got.
function reflectDownloads() {
  const busy = downloads.busy();
  if (busy && awake === null) awake = powerSaveBlocker.start('prevent-app-suspension');
  else if (!busy && awake !== null) { powerSaveBlocker.stop(awake); awake = null; }
  if (!window || window.isDestroyed()) return;
  const running = downloads.list().filter(t => t.status === 'downloading'), sized = running.filter(t => t.total > 0);
  if (!running.length) window.setProgressBar(-1);
  else if (!sized.length) window.setProgressBar(2);
  else window.setProgressBar(Math.min(1, sized.reduce((n, t) => n + t.received, 0) / sized.reduce((n, t) => n + t.total, 0)));
}
function announceDownload(data) {
  if (!['completed', 'error'].includes(data?.status) || !window || window.isDestroyed() || window.isFocused() || !Notification.isSupported()) return;
  const note = new Notification({ title: data.status === 'completed' ? 'اكتمل التنزيل' : 'توقف التنزيل', body: data.name, silent: data.status === 'completed' });
  note.on('click', () => { if (window && !window.isDestroyed()) { if (window.isMinimized()) window.restore(); window.focus(); } });
  note.show();
}
let ytdlp = null;
const downloads = new DownloadManager({ notify: data => {
  reflectDownloads(); announceDownload(data);
  if (data?.status==='completed' && data.filePath) backendApi?.offlineLibrary.addFiles([data.filePath],'download').catch(()=>{});
  if (window && !window.isDestroyed()) window.webContents.send('nova:downloadUpdate', data);
}});
function assertMediaGrant(url, format = 'direct') {
  const u = new URL(url);
  const route = format === 'hls' ? /^\/api\/external\/[a-f0-9]{48}$/ : /^\/api\/download\/[a-f0-9]{48}$/;
  if (u.origin !== origin || !route.test(u.pathname) || u.search || u.hash || u.username || u.password) throw new Error('Unsafe media grant');
  return u.href;
}
function cleanFileName(name, fallback = 'Infinity-video.mp4') {
  return String(name || fallback).replace(/[<>:\"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/,'').slice(0,130) || fallback;
}

// The copy that came second has already told the first one. It ends at once: an ordinary quit is asynchronous, and it went on
// opening its window and a second library engine on the same data.
if (!app.requestSingleInstanceLock({ exe: process.execPath })) { app.exit(0); process.exit(0); }
settleData();
app.on('second-instance', (_e,argv,_dir,other) => {const link=matchTask.linkIn(argv);if(link){showLink(link,other?.exe);return;}if(argv.includes(matchTask.FLAG)){void tellMatches({fresh:true});return;}if(matchOnly&&!window){if(!argv.includes(background.FLAG)&&!argv.includes('--renewal-reminder'))openFully(matchTask.wanted(argv));return;}if(indexOnly&&!argv.includes('--renewal-reminder')){if(!argv.includes(background.FLAG))leaveBackground(other?.exe);return;}if(argv.includes('--renewal-reminder')){notifyRenewals().catch(()=>{});return;} if (window) { const id=matchTask.wanted(argv); if (id) return showMatch(id); window.show(); window.focus(); } });

function assertSender(event) {
  const frame = event.senderFrame?.url || '';
  if (!window || event.sender !== window.webContents ||
      (frame !== origin + '/' && !frame.startsWith(origin + '/'))) throw new Error('Untrusted renderer');
}
function settingsFile() { return path.join(app.getPath('userData'), 'nova-desktop.json'); }
// Store watch history outside Chromium localStorage: localhost's changing ports
// must never make saved movie/episode progress disappear.
const watchFile = path.join(app.getPath('userData'),'azure-watch-progress-v1.json');
// Renderer UI state (favorites, recents, settings, playlist projects) mirrored from
// localStorage by preload.cjs, so it survives the backend moving to another port.
const uiStateFile = () => path.join(app.getPath('userData'), 'azure-ui-state-v1.json');
const UI_STATE_LIMIT = 16 * 1024 * 1024;
ipcMain.on('azure:uiStateRead', event => {
  try { assertSender(event); const state = JSON.parse(fsSync.readFileSync(uiStateFile(), 'utf8')); event.returnValue = restored === 'whole' ? { ...state, restored: true } : state; restored = false; }
  catch { event.returnValue = null; }
});
ipcMain.on('azure:uiStateSave', (event, text) => {
  try {
    assertSender(event);
    if (typeof text !== 'string' || text.length > UI_STATE_LIMIT) throw new Error('UI state too large');
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid UI state');
    const file = uiStateFile(), tmp = file + '.tmp';
    fsSync.writeFileSync(tmp, text, { mode: 0o600 });
    fsSync.renameSync(tmp, file);
  } catch (error) { console.error('[AZURE] Could not save UI state:', error.message); }
  event.returnValue = true;
});
ipcMain.handle('azure:watchProgressRead',event=>{assertSender(event);return backendApi.watchHistory.load();});
ipcMain.on('azure:watchProgressSave',(event,value)=>{
  try {assertSender(event);} catch {return;}
  backendApi.watchHistory.save(value).catch(error=>console.error('[AZURE] Could not save watch progress:',error.message));
});
ipcMain.on('azure:watchProgressPatch',(event,value)=>{
  try{assertSender(event);}catch{return;}
  backendApi.watchHistory.patch(value).catch(error=>console.error('[AZURE] Watch checkpoint:',error.message));
});
async function saveSettings(change) {
  let old = {};
  try { old = JSON.parse(await fs.readFile(settingsFile(), 'utf8')); } catch {}
  await fs.writeFile(settingsFile(), JSON.stringify({ ...old, ...change }, null, 2));
}
let keepIndexing = true, sessionEnding = false, tray = null, indexRun = null, reopen = null;
ipcMain.handle('azure:keepIndexing', async (event, on) => {
  assertSender(event);
  if (typeof on === 'boolean') { await saveSettings({ keepIndexing: on }); keepIndexing = on; }
  return keepIndexing;
});
/** The app was opened while its windowless run was working: close that one, then start normally. */
function leaveBackground(exe, match = '') {
  if (reopen) return;
  reopen = { args: [...background.plainArgs(process.argv), ...(match ? [matchTask.OPEN + match] : []), ...(linkToOpen ? [linkToOpen] : [])], ...(exe && path.isAbsolute(exe) && fsSync.existsSync(exe) ? { execPath: exe } : {}) };
  app.quit();
}
async function indexAfterClose() {
  backendApi = await import('../server.mjs');
  if (net?.fetch) backendApi.useMetadataFetch((url, options) => net.fetch(url, options));
  if (quitting) return;
  tray = new Tray(path.join(__dirname, 'assets', 'infinity.ico'));
  tray.on('click', () => leaveBackground());
  let shown = '';
  const show = text => {
    if (text === shown || !tray) return; shown = text;
    tray.setToolTip('Infinity · ' + text);
    tray.setContextMenu(Menu.buildFromTemplate([{ label: text, enabled: false }, { type: 'separator' }, { label: 'افتح Infinity', click: () => leaveBackground() }, { label: 'إيقاف حتى أفتح التطبيق', click: () => app.quit() }]));
  };
  show('جار تجهيز الفهرسة');
  // Said once, so nobody wonders why the icon stays after the window is gone.
  let told = false; try { told = JSON.parse(await fs.readFile(settingsFile(), 'utf8')).toldIndexing === true; } catch {}
  if (!told && Notification.isSupported()) { new Notification({ title: 'Infinity يكمل الفهرسة', body: 'سيغلق تلقائيا عند الانتهاء. يمكنك إيقافه من الأيقونة بجوار الساعة.', silent: true }).show(); await saveSettings({ toldIndexing: true }).catch(() => {}); }
  indexRun = background.runBackground({
    index: backendApi.backgroundIndex, onBattery: () => powerMonitor.isOnBatteryPower(), onDone: () => app.quit(),
    onState: s => show(s.paused ? 'توقفت الفهرسة حتى توصيل الشاحن' : s.offline ? 'بانتظار الإنترنت' : s.checked < s.total ? `الفهرسة ${Math.floor(s.checked / s.total * 100)}%` : 'جار استكمال بيانات العناوين العربية')
  });
}
// --- backup and restore
let backupJob = null, restoring = false;
ipcMain.handle('azure:backup', async (event, action, data = {}) => {
  assertSender(event);
  if (action === 'cancel') { backupJob?.abort(); return { ok: true }; }
  if (action === 'where') return { ok: Boolean(HOME), dir: HOME?.root || '' };
  if (action === 'show') { if (HOME) await shell.openPath(HOME.root); return { ok: Boolean(HOME) }; }
  if (backupJob) return { ok: false, reason: 'busy' };
  const page = event.sender, job = backupJob = new AbortController(); let told = 0;
  const onProgress = part => { const now = Date.now(); if (now - told > 150 && !page.isDestroyed()) { told = now; page.send('azure:backupProgress', part); } };
  const filters = [{ name: 'Infinity backup', extensions: ['azbackup'] }];
  try {
    if (action === 'save') {
      const day = new Date().toISOString().slice(0, 10), pick = await dialog.showSaveDialog(window, { defaultPath: path.join(app.getPath('documents'), `Infinity-${day}.azbackup`), filters });
      if (pick.canceled || !pick.filePath) return { ok: false, reason: 'cancelled' };
      const r = await backupFlow.save({ file: pick.filePath, password: String(data.password || ''), subscriptions: data.subscriptions === true, keys: data.keys === true, dirs: dataDirs(), privateParts: backendApi.privateParts, version: app.getVersion(), onProgress, signal: job.signal });
      return { ok: true, name: path.basename(pick.filePath), size: r.size };
    }
    if (action === 'pick') {
      const pick = await dialog.showOpenDialog(window, { properties: ['openFile'], filters });
      if (pick.canceled || !pick.filePaths[0]) return { ok: false, reason: 'cancelled' };
      restoreFile = pick.filePaths[0]; return { ok: true, name: path.basename(restoreFile) };
    }
    if (action === 'look') {
      const { openBackup } = await import('./backup.mjs');
      return { ok: true, summary: (await openBackup({ file: restoreFile, password: String(data.password || '') })).summary };
    }
    if (action === 'restore') {
      await backupFlow.prepare({ file: restoreFile, password: String(data.password || ''), dirs: dataDirs(), privateParts: backendApi.privateParts, onProgress, signal: job.signal });
      restoring = true; setTimeout(() => { app.relaunch({ args: background.plainArgs(process.argv) }); app.quit(); }, 600);
      return { ok: true };
    }
    throw Error('Invalid action');
  } catch (error) {
    if (!error.reason && error.name !== 'AbortError') console.error('[AZURE] Backup:', error.message);
    return { ok: false, reason: error.name === 'AbortError' ? 'cancelled' : error.reason || (error.code === 'ENOSPC' ? 'space' : 'failed') };
  } finally { if (backupJob === job) backupJob = null; }
});
let restoreFile = '';
async function readSettings() {
  try {
    const parsed = JSON.parse(await fs.readFile(settingsFile(), 'utf8'));
    keepIndexing = parsed.keepIndexing !== false;
    if (typeof parsed.ffmpegPath === 'string' && await isFfmpegExecutable(parsed.ffmpegPath)) savedFfmpegPath = parsed.ffmpegPath;
  } catch { /* first launch */ }
}
// Internal Windows download manager: save locally without external downloader integration.
// --- matches: told while the app is open, and by a short run without a window while it is closed
let telling = null, matchToOpen = matchTask.wanted(process.argv), linkToOpen = matchTask.linkIn(process.argv);
/** A friend sent a link of a film: the window comes forward with it, and an app that is closed starts with it. */
function showLink(link, exe) {
  if (!window) { linkToOpen = link; return leaveBackground(exe); }
  if (window.isMinimized()) window.restore(); window.show(); window.focus();
  // A page that is still being read asks for the link itself.
  if (window.webContents.isLoading()) linkToOpen = link; else window.webContents.send('azure:openLink', link);
}
ipcMain.handle('azure:link', event => { assertSender(event); const link = linkToOpen; linkToOpen = ''; return link; });
/** The windowless run ends and the app starts in the ordinary way. */
const openFully = (match = '') => leaveBackground(undefined, match);
function showMatch(id) {
  if (indexOnly) return leaveBackground(undefined, id);
  if (!window) return openFully(id);
  if (window.isMinimized()) window.restore(); window.show(); window.focus(); window.webContents.send('azure:openMatch', id);
}
function tellMatches(options = {}) {
  return telling ||= (async () => {
    if (!backendApi || quitting) return 0;
    const news = await backendApi.matchNews.due({ goals: Boolean(window), ...options });
    for (const { crest, ...n } of news) {
      // In front of the person the app says it itself; Windows says it when they are somewhere else.
      if (window && !window.isDestroyed()) { window.webContents.send('azure:match', n); if (window.isFocused()) continue; }
      if (!Notification.isSupported()) continue;
      let icon; try { icon = crest ? nativeImage.createFromBuffer(Buffer.from(crest)) : undefined; } catch {}
      const note = new Notification({ title: n.heading, body: n.body, ...(icon && !icon.isEmpty() ? { icon } : {}) });
      shownNotes.add(note); note.on('click', () => { shownNotes.delete(note); showMatch(n.id); }); note.on('failed', (_e, error) => console.error('[AZURE] Notice:', error)); note.show();
    }
    if (news.length) void planMatches();
    return news.length;
  })().catch(error => { console.error('[AZURE] Matches:', error.message); return 0; }).finally(() => { telling = null; });
}
// A notice that nothing holds is thrown away with its click.
const shownNotes = new Set();
async function planMatches() {
  if (TESTING || process.platform !== 'win32' || !app.isPackaged || !backendApi) return;
  try { await matchTask.sync({ dir: app.getPath('userData'), exe: process.execPath, times: await backendApi.matchNews.times() }); } catch (error) { console.error('[AZURE] Match task:', error.message); }
}
ipcMain.handle('azure:matches', (event, action) => { assertSender(event); if (action === 'open') { const id = matchToOpen; matchToOpen = ''; return id; } if (action === 'plan') { void planMatches(); void tellMatches(); } return ''; });
setInterval(() => void tellMatches(), 45000).unref();
setInterval(() => void planMatches(), 20 * 60000).unref();
async function matchesWhileClosed() {
  backendApi = await import('../server.mjs');
  if (net?.fetch) backendApi.useMetadataFetch((url, options) => net.fetch(url, options));
  const told = await tellMatches({ fresh: true, goals: false }), wait = ms => new Promise(ok => setTimeout(ok, ms));
  await Promise.race([backendApi.matchNews.renew(), wait(4 * 60000)]); await planMatches();
  // The notice stays clickable for a while; the program needs to be there for that.
  if (told) await wait(5 * 60000);
  if (!window) app.quit();
}
let checkingReminders;
function notifyRenewals(){if(checkingReminders)return checkingReminders;checkingReminders=(async()=>{
 if(!backendApi||!Notification.isSupported())return;const accounts=await backendApi.reminders();if(!reminderOnly&&!PREVIEW)await renewal.register(app,shell,accounts.some(p=>p.reminder&&p.days!=null&&p.days>=0)).catch(()=>{});
 for(const p of accounts.filter(x=>x.due)){const n=new Notification({title:'Infinity Studio · تجديد الاشتراك',body:p.name+' · '+(p.days?'يتبقى '+p.days+' يوم':'ينتهي اليوم')+' · '+p.expires});
 n.on('click',async()=>{if(indexOnly)return leaveBackground();if(!window)await createWindow();window?.show();window?.focus();window?.webContents.send('azure:openSubscriptions');});const shown=new Promise(ok=>{const timer=setTimeout(()=>ok(false),4000);for(const [name,value] of [['show',true],['failed',false]])n.once(name,()=>{clearTimeout(timer);ok(value);});});n.show();if(await shown)await backendApi.markReminder(p.id,p.expires);}
 })().finally(()=>checkingReminders=null);return checkingReminders;}
ipcMain.handle('azure:checkRenewals',event=>{assertSender(event);return notifyRenewals();});
const reminderTimer=setInterval(()=>notifyRenewals().catch(()=>{}),30*60000);reminderTimer.unref();
ipcMain.handle('azure:offlinePick',async(event,kind,folder='')=>{
  assertSender(event);
  if(!['files','folder'].includes(kind))throw Error('اختيار غير صالح');
  const result=await dialog.showOpenDialog(window,kind==='files'?{properties:['openFile','multiSelections'],filters:[{name:'Video',extensions:['mp4','m4v','webm','mkv','mov','avi','ts','m2ts','mpg','mpeg','wmv']}]}:{properties:['openDirectory'],title:'اختر مجلد الفيديوهات'});
  if(result.canceled)return false;
  if(kind==='files')await backendApi.offlineLibrary.addFiles(result.filePaths,'local',folder);
  else await backendApi.offlineLibrary.addFolder(result.filePaths[0],'local',folder);
  return true;
});
// Signing in happens in the person's own browser, on OpenAI's page.
ipcMain.handle('azure:chatgpt',async(event,action)=>{
  assertSender(event);
  if(action==='cancel'){await backendApi.chatgptAccount.cancel();return {ok:true};}
  if(action==='disconnect')return backendApi.chatgptAccount.disconnect();
  if(!['connect','other'].includes(action))throw Error('Invalid action');
  try{return {ok:true,...await backendApi.chatgptAccount.connect(async url=>{const u=new URL(url);if(u.protocol!=='https:'||u.hostname!=='auth.openai.com')throw Error('Invalid sign-in address');await shell.openExternal(u.href);},{other:action==='other'})};}
  catch(error){return {ok:false,reason:error.reason||'service'};}
});
ipcMain.handle('azure:driveConnect',(event,writing=false)=>{assertSender(event);return backendApi.googleDrive.connect(url=>shell.openExternal(url),writing===true);});
ipcMain.handle('azure:driveDisconnect',event=>{assertSender(event);return backendApi.googleDrive.disconnect();});
ipcMain.handle('azure:driveCancel',event=>{assertSender(event);return backendApi.googleDrive.cancel();});
ipcMain.handle('azure:offlineRefresh',event=>{assertSender(event);return backendApi.offlineLibrary.refresh();});
ipcMain.handle('azure:offlineKeep',(event,id)=>{assertSender(event);return backendApi.offlineLibrary.keep(String(id));});
ipcMain.handle('azure:metadataSource',(event,value)=>{
  assertSender(event);const u=new URL(value);
  if(['https://chatgpt.com/settings/usage','https://platform.openai.com/api-keys','https://aistudio.google.com/apikey','https://platform.claude.com/settings/keys'].includes(u.href))return shell.openExternal(u.href);
  if(u.protocol!=='https:'||u.username||u.password||!['www.imdb.com','www.tvmaze.com','ar.wikipedia.org','en.wikipedia.org','fr.wikipedia.org','it.wikipedia.org','es.wikipedia.org','www.rottentomatoes.com','www.wikidata.org','elcinema.com','www.themoviedb.org','www.omdbapi.com'].includes(u.hostname))throw Error('Invalid metadata source');
  return shell.openExternal(u.href);
});
let partyConsentUntil=0;
ipcMain.handle('azure:partyMic',(event,on)=>{
 assertSender(event);
 partyConsentUntil=on===true?Date.now()+10000:0;
});
let voiceConsentUntil=0,voiceSessionUntil=0,voiceJob=null,speech;
const recognizer=()=>speech??=import('./speech-session.mjs').then(m=>m.speechSession());
function cancelVoice(){voiceConsentUntil=0;voiceSessionUntil=0;voiceJob?.abort();voiceJob=null;}
ipcMain.handle('nova:voiceArm',async event=>{assertSender(event);cancelVoice();voiceConsentUntil=Date.now()+60000;voiceSessionUntil=Date.now()+155000;const mode=await backendApi.desktopSpeech.mode();if(mode==='local')recognizer().then(e=>e.warm()).catch(()=>{});return {mode};});
ipcMain.handle('nova:voiceCancel',event=>{assertSender(event);cancelVoice();});
// The assistant: a conversation that stays open. Each start is asked for by the person, and it ends with the page.
let talk=null,voice=null;
const helloFile=path.join(DATA_HOME,'assistant-hello-v1.json'),helloAll=async()=>{try{return JSON.parse(await fs.readFile(helloFile,'utf8'));}catch{return {};}};
const helloShelf={async read(key){const all=await helloAll();return (all[key]||[]).map(x=>({text:String(x.text),pcm:Buffer.from(String(x.pcm),'base64')}));},async write(key,rows){const all=await helloAll();all[key]=rows.map(x=>({text:x.text,pcm:x.pcm.toString('base64')}));await fs.writeFile(helloFile,JSON.stringify(all));}};
const spoken=async()=>voice??=(await import('./voice-line.mjs')).voiceLine(backendApi.assistantVoice,{shelf:helloShelf});
function endTalk(){const t=talk;talk=null;voiceConsentUntil=0;voiceSessionUntil=0;t?.session?.close();}
ipcMain.handle('azure:talk',async(event,action,data)=>{
  assertSender(event);
  if(action==='arm'){endTalk();cancelVoice();const mode=await backendApi.assistantVoice.mode();voiceConsentUntil=Date.now()+60000;if(mode.mode==='local'){voiceSessionUntil=Date.now()+600000;recognizer().then(e=>e.warm()).catch(()=>{});}return mode;}
  // Waiting to be called by name. Everything stays on this computer: only the recogniser that runs here is used.
  if(action==='listen'){if(!(await backendApi.assistantVoice.called()).name&&data?.lesson!==true)return {ok:false};voiceConsentUntil=Date.now()+60000;voiceSessionUntil=Date.now()+600000;recognizer().then(e=>e.warm()).catch(()=>{});return {ok:true};}
  if(action==='front'){if(window?.isMinimized())window.restore();window?.show();return;}
  if(action==='minimize'){window?.minimize();return;}
  if(action==='keep'){if(voiceSessionUntil>Date.now())voiceSessionUntil=Date.now()+600000;return;}
  if(action==='start'){
    if(Date.now()>voiceConsentUntil)throw Error('voice-consent');const mine=talk={session:null},page=event.sender;
    try{const session=await (await spoken()).start({history:data?.history,now:data?.now,tongue:data?.tongue,names:data?.names},e=>{if(talk===mine&&!page.isDestroyed())page.send('azure:talkEvent',e);if(e.type==='closed'&&talk===mine)talk=null;});if(talk!==mine){session.close();return {ok:false,reason:'cancelled'};}mine.session=session;return {ok:true};}
    catch(error){if(talk===mine)talk=null;return {ok:false,reason:error.reason||'service'};}
  }
  if(action==='text'){talk?.session?.text(data);return;}
  if(action==='result'){talk?.session?.result(String(data.id),String(data.name),data.response);return;}
  if(action==='hello')return (await spoken()).hello(data?.lang).catch(()=>[]);
  if(action==='speak')return (await spoken()).speak(data.text,data.lang);
  if(action==='stop')return endTalk();
  throw Error('Invalid action');
});
// While the assistant listens it has to know what this computer is playing, to take that out of what the microphone hears.
// Only the sound is used, inside the page; the picture that the request must name is the app's own page, and it is dropped at once.
let playingUntil=0;
ipcMain.handle('azure:hearPlaying',async event=>{assertSender(event);if(process.platform!=='win32'||Date.now()>voiceConsentUntil&&Date.now()>voiceSessionUntil)throw Error('voice-consent');playingUntil=Date.now()+5000;await event.sender.executeJavaScript("dispatchEvent(new Event('azure:hear-playing'));0",true);});
ipcMain.on('azure:talkAudio',(event,bytes)=>{try{assertSender(event);talk?.session?.audio(bytes);}catch{}});
ipcMain.handle('azure:lanAccess',async(event,action)=>{assertSender(event);const firewall=require('./firewall.cjs');
  if(action==='allow')return firewall.allow();
  if(action==='network'){await shell.openExternal('ms-settings:network-status');return {ok:true};}
  return firewall.status();});
ipcMain.handle('azure:wirelessDisplay',async event=>{assertSender(event);if(process.platform!=='win32')throw Error('استخدم Win + K على ويندوز');try{await shell.openExternal('ms-settings-connectabledevices:devicediscovery');}catch{await shell.openExternal('ms-settings:display');}});
ipcMain.handle('nova:voiceOffer',async(event,sdp,lang)=>{
 assertSender(event);if(Date.now()>voiceConsentUntil||await backendApi.desktopSpeech.mode()!=='realtime'||voiceJob)throw Error('voice-consent');
 const job=new AbortController();voiceJob=job;voiceConsentUntil=0;try{return await backendApi.desktopSpeech.offer(sdp,lang,job.signal);}finally{if(voiceJob===job)voiceJob=null;}
});
ipcMain.handle('nova:voiceTranscribe',async(event,bytes,lang,partial=false,hint='')=>{
  assertSender(event);if(Date.now()>voiceSessionUntil||voiceJob)throw Error('voice-consent');
  const job=new AbortController();voiceJob=job;
  try{if(!hint&&await backendApi.desktopSpeech.enabled())return await backendApi.desktopSpeech.transcribe(bytes,lang,job.signal);return await (await recognizer()).transcribe(bytes,lang,{signal:job.signal,partial:partial===true,hint:typeof hint==='string'?hint:''});}
  finally{if(voiceJob===job)voiceJob=null;}
});
ipcMain.handle('nova:playlistSave', async (event, payload) => {
  assertSender(event);
  return saveM3uPlaylist(app.getPath('downloads'), payload);
});
ipcMain.handle('nova:downloadStart', async (event, media) => {
  assertSender(event);
  const format = media?.format === 'hls' ? 'hls' : 'direct';
  const url = assertMediaGrant(media?.url,format);
  const name = cleanFileName(media?.name, 'Infinity-video.mp4');
  let ffmpeg = null;
  if (format === 'hls') {
    ffmpeg = await findFfmpeg(savedFfmpegPath);
    if (!ffmpeg) {
      const choice = await dialog.showOpenDialog(window, { title: 'اختر ffmpeg.exe لتحميل HLS', properties:['openFile'], filters:[{ name:'FFmpeg', extensions:['exe'] }] });
      if (choice.canceled) return { cancelled:true, message:'يحتاج تنزيل HLS إلى ffmpeg.exe' };
      if (!await isFfmpegExecutable(choice.filePaths[0])) throw new Error('الملف المختار ليس ffmpeg.exe');
      ffmpeg = savedFfmpegPath = choice.filePaths[0];
      await saveSettings({ ffmpegPath:savedFfmpegPath });
    }
  }
  const actualName = format === 'hls' ? cleanFileName(name.replace(/\.[^.]+$/, '') + '.mp4') : name;
  const result = await dialog.showSaveDialog(window, { title:'حفظ الفيديو', defaultPath: path.join(app.getPath('downloads'),actualName) });
  if (result.canceled || !result.filePath) return {cancelled:true};
  const source = await backendApi.describeDownloadGrant(url,format);await readLimits();
  return downloads.add({ url, source, filePath:result.filePath, name:actualName, format, ffmpeg, meta:media?.meta });
});
ipcMain.handle('nova:downloadBatch', async (event,payload) => {
  assertSender(event);
  if (!Array.isArray(payload?.links) || !payload.links.length || payload.links.length > 3000) throw new Error('دفعة التحميل غير صالحة');
  await readLimits();
  const links = await Promise.all(payload.links.map(async x => { const format=x.format === 'hls' ? 'hls' : 'direct'; const url=assertMediaGrant(x.url,format); return {url,format,name:cleanFileName(x.name),meta:{...payload.meta,...x.meta,season:x.season,episode:x.episode},source:await backendApi.describeDownloadGrant(url,format)}; }));
  let ffmpeg = null;
  if (links.some(x => x.format === 'hls')) {
    ffmpeg = await findFfmpeg(savedFfmpegPath);
    if (!ffmpeg) throw new Error('ثبت FFmpeg أو حمل حلقات MP4/MKV المباشرة منفردة');
  }
  const automatic=payload.followEpisodes===true;
  const target=path.join(app.getPath('downloads'),'Infinity Studio','Episodes');
  if(automatic)await fs.mkdir(target,{recursive:true});
  const folder = automatic?{filePaths:[target]}:await dialog.showOpenDialog(window,{title:'اختر مجلد حفظ الفيديوهات',properties:['openDirectory','createDirectory']});
  if (folder.canceled || !folder.filePaths?.length) return {cancelled:true};
  if(downloads.tasks.size+links.length>3000)throw new Error('القائمة ممتلئة؛ امسح المكتمل ثم أعد المحاولة.');
  const used = new Set(downloads.list().filter(x=>!['cancelled','completed'].includes(x.status)).map(x=>x.name.toLowerCase()));
  const tasks = links.map((x,i) => {
    const proposed = x.format === 'hls' ? x.name.replace(/\.[^.]+$/,'')+'.mp4' : x.name;
    let name = proposed; let n = 2;
    const ext=path.extname(proposed);
    const stem=path.basename(proposed,ext);
    while (used.has(name.toLowerCase()) || fsSync.existsSync(path.join(folder.filePaths[0],name))) {
      name=stem+' ('+n+')'+ext;
      n++;
    }
    used.add(name.toLowerCase());
    return downloads.add({url:x.url,source:x.source,name,format:x.format,ffmpeg,meta:x.meta,filePath:path.join(folder.filePaths[0],name)});
  });
  return {count:tasks.length};
});
ipcMain.handle('azure:ytdlp',async (event,action)=> { assertSender(event); if(action==='check')return ytdlp.check(); await ytdlp.load(); return ytdlp.view(); });
ipcMain.handle('nova:downloadsList',event=> { assertSender(event); return downloads.list(); });
ipcMain.handle('nova:downloadAction',(event,id,action)=> { assertSender(event); return downloads.action(id,action); });
ipcMain.handle('azure:downloadMove',(event,ids,before)=> { assertSender(event); return downloads.move(ids,before); });
// Finished downloads play through the offline library; opening one also puts it back there if it was removed.
ipcMain.handle('azure:downloadPlay',async(event,id)=> {
  assertSender(event);
  const task=downloads.list().find(x=>x.id===id&&x.status==='completed');
  if(!task)throw new Error('ملف غير معروف');
  if(!fsSync.existsSync(task.filePath))throw new Error('نقل الملف أو حذف من مكانه');
  const known=await backendApi.offlineLibrary.idFor(task.filePath);
  if(known)return known;
  await backendApi.offlineLibrary.addFiles([task.filePath],'local');
  return backendApi.offlineLibrary.idFor(task.filePath);
});
ipcMain.handle('nova:downloadsSettings',(event,options)=> { assertSender(event); if(typeof options === 'undefined')return downloads.options(); if(typeof options === 'number')options={concurrent:options}; return downloads.setOptions(options); });
ipcMain.handle('nova:downloadsClear',(event)=> { assertSender(event); return downloads.clearFinished(); });
ipcMain.handle('nova:downloadsBulk',(event,action)=> { assertSender(event); if(action==='pause')return downloads.pauseAll();if(action==='resume')return downloads.resumeAll();throw new Error('Unknown bulk action'); });
ipcMain.handle('nova:showDownload',async(event, filePath)=> {
  assertSender(event);
  if (!downloads.list().some(x=>x.filePath===filePath && x.status==='completed')) throw new Error('ملف غير معروف');
  shell.showItemInFolder(filePath); return true;
});
// Explicit user-selected, bounded subtitle file; no arbitrary renderer filesystem access.
ipcMain.handle('nova:alwaysOnTop', (event, enabled) => {
  assertSender(event);
  if (typeof enabled !== 'boolean') throw new Error('Invalid window option');
  window.setAlwaysOnTop(enabled);
  return window.isAlwaysOnTop();
});
ipcMain.handle('nova:chooseSubtitle', async (event,nativeId) => {
  assertSender(event);
  const chosen = await dialog.showOpenDialog(window, {
    title: 'اختر ملف الترجمة', properties: ['openFile'],
    filters: [{ name: 'Subtitles (SRT / VTT)', extensions: ['srt', 'vtt'] }]
  });
  if (chosen.canceled || !chosen.filePaths?.length) return null;
  const file = chosen.filePaths[0];
  if (!/\.(srt|vtt)$/i.test(file)) throw new Error('Unsupported subtitle format');
  const stat = await fs.stat(file);
  if (stat.size > 2_000_000 || !stat.isFile()) throw new Error('الحد الأقصى لملف الترجمة 2MB');
  const text = await fs.readFile(file, 'utf8');
  return { name: path.basename(file), text };
});
ipcMain.handle('azure:update', async (event, action) => {
  assertSender(event);
  if (!updater) throw Error('التحديث غير جاهز');
  if (action === 'state') return updater.view();
  if (action === 'check') return updater.check();
  if (action === 'download') return updater.download();
  if (action === 'install') return updater.install();
  throw Error('أمر تحديث غير معروف');
});
ipcMain.handle('azure:buildInfo', (event) => { assertSender(event); return {version:app.getVersion(),packaged:app.isPackaged}; });
// Televisions that Windows shows as a screen: Miracast and cables.
let televisions=null;
ipcMain.handle('azure:tvScreens',async(event,action,id)=>{
  assertSender(event);televisions??=require('./tv-screens.cjs').tvScreens({screen,window:()=>window,tell:v=>{if(window&&!window.isDestroyed())window.webContents.send('azure:tvScreens',v);}});
  if(action==='move')return televisions.move(id);if(action==='back')return televisions.back();if(action==='wait')return televisions.wait();if(action==='cancel')return televisions.cancel();
  // Only when the person presses the button: the television shows its own picture instead of a copy of this screen.
  if(action==='extend'&&process.platform==='win32'){televisions.wait();await new Promise((ok,no)=>require('node:child_process').execFile(path.join(process.env.SystemRoot||'C:\\Windows','System32','DisplaySwitch.exe'),['/extend'],{windowsHide:true,timeout:15000},e=>e?no(Error('تعذر على ويندوز فصل الشاشتين')):ok()));}
  return televisions.view();
});
ipcMain.handle('nova:windowFullscreen', async (event, value) => {
  assertSender(event);
  if (!window || window.isDestroyed()) throw new Error('Window is unavailable');
  const desired=typeof value==='boolean'?value:!window.isFullScreen();
  window.setFullScreen(desired);
  return {fullscreen:desired};
});

// How many streams each subscription allows, for the download queue.
let limits = {};
const readLimits = async () => { try { limits = await backendApi.connectionLimits(); } catch {} };
async function createWindow() {
  if (openingWindow || window) return;
  openingWindow = true;
  try {
    if (!backend) {
      const engine = openBackend({ fork: utilityProcess.fork, protector: globalThis.__azureKeyProtector, watchFile, onLost: () => {
        if (quitting) return;
        dialog.showErrorBox('Infinity Studio', 'توقف محرك المكتبة فجأة. سيعاد فتح التطبيق تلقائيا.');
        app.relaunch({ args: background.plainArgs(process.argv) }); app.quit();
      } });
      backendApi = engine.api;
      const started = await engine.ready();
      backend = { ...started, close: engine.close };
      origin = backend.url;
      await readLimits();
      if (HOME) { settled(HOME.root); void require('./old-name.cjs').retire({ from: cameFrom(HOME.root)?.user, user: HOME.user, renewals: !PREVIEW, id: APP_ID, readLink: file => shell.readShortcutLink(file), menu: process.env.AZURE_TEST_HOME || process.platform !== 'win32' ? '' : path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs') }).catch(error => console.error('[AZURE]', error.message)); }
      ytdlp = new YtdlpUpdater({ dir: path.join(app.getPath('userData'), 'yt-dlp'), bundled: () => locateTool('yt-dlp'), notify: state => { if (window && !window.isDestroyed()) window.webContents.send('azure:ytdlpState', state); } });
      downloads.configure({storeFile:path.join(app.getPath('userData'),'download-queue.json'), renewUrl:async source=>{await readLimits();return backendApi.renewDownloadSource(source);}, resolveFfmpeg:()=>findFfmpeg(savedFfmpegPath), resolveYtdlp:()=>ytdlp.file(), connectionLimit:id=>limits[id]||0});
      await downloads.initialize();
      const completed=downloads.list().filter(row=>row.status==='completed'&&row.filePath).map(row=>row.filePath);
      if(completed.length)await backendApi.offlineLibrary.addFiles(completed,'download');
    }
    window = new BrowserWindow({
      width: 1440, height: 900, minWidth: 950, minHeight: 640,
      backgroundColor: '#0b0a08', autoHideMenuBar: true,
      title: PREVIEW ? 'Infinity Studio Preview' : 'Infinity Studio', icon: path.join(__dirname, 'assets', 'infinity.ico'),
      webPreferences: {
        nodeIntegration: false, contextIsolation: true, sandbox: true,
        preload: path.join(__dirname, 'preload.cjs'),
        webSecurity: true, webviewTag: false
      }
    });
    for (const eventName of ['enter-full-screen','leave-full-screen']) {
      window.on(eventName,()=>{if(eventName==='leave-full-screen')televisions?.left();if(!window?.isDestroyed())window.webContents.send('nova:fullscreenChange',window.isFullScreen());});
    }
    window.webContents.on('before-input-event',(event,input)=>{if(input.type==='keyDown'&&input.key==='F11'){event.preventDefault();window.setFullScreen(!window.isFullScreen());}});
    window.webContents.on('will-navigate', (event, address) => {
      if (!address.startsWith(origin + '/')) event.preventDefault();
    });
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    const trustedMic=(wc,permission,url)=>permission==='media'&&wc===window?.webContents&&(Date.now()<voiceConsentUntil||Date.now()<partyConsentUntil)&&typeof url==='string'&&(url===origin||url.startsWith(origin+'/'));
    // The film pictures are drawn into the scene of the Stargate theme, which a page may do only when their server allows it.
    // The app's own window shows only the app, so it may read any picture that it can already show.
    session.defaultSession.webRequest.onHeadersReceived({urls:['http://*/*','https://*/*'],types:['image']},(detail,answer)=>{
      if(detail.webContentsId!==window?.webContents.id||detail.url.startsWith(origin))return answer({});
      const headers=Object.fromEntries(Object.entries(detail.responseHeaders||{}).filter(([k])=>k.toLowerCase()!=='access-control-allow-origin'));answer({responseHeaders:{...headers,'Access-Control-Allow-Origin':['*']}});
    });
    session.defaultSession.setDisplayMediaRequestHandler((request,answer)=>{const own=Date.now()<playingUntil&&request.frame===window?.webContents.mainFrame;playingUntil=0;try{answer(own?{video:request.frame,audio:'loopback'}:{});}catch{}});
    // Copying an invitation or a report: only the app's own page, and only writing, never reading what the person copied.
    const ownCopy=(wc,permission,url)=>permission==='clipboard-sanitized-write'&&wc===window?.webContents&&typeof url==='string'&&(url===origin||url.startsWith(origin+'/'));
    session.defaultSession.setPermissionCheckHandler((wc,permission,url,detail)=>ownCopy(wc,permission,url)||trustedMic(wc,permission,url)&&['audio','unknown',undefined].includes(detail.mediaType));
    session.defaultSession.setPermissionRequestHandler((wc,permission,answer,detail)=>{
      if(permission==='display-capture')return answer(wc===window?.webContents&&Date.now()<playingUntil);
      if(ownCopy(wc,permission,detail.requestingUrl))return answer(true);
      answer(trustedMic(wc,permission,detail.requestingUrl)&&detail.mediaTypes?.length===1&&detail.mediaTypes[0]==='audio');
    });
    window.webContents.on('will-attach-webview', event => event.preventDefault());
    // The backend no longer hands its session cookie to any HTTP client; only this window gets it.
    await session.defaultSession.cookies.set({ url: origin + '/', name: 'nova_sid', value: backend.sessionToken, path: '/', httpOnly: true, sameSite: 'strict' });
    window.on('session-end', () => { sessionEnding = true; });
    await window.loadURL(origin + '/');
    window.on('closed', () => { partyConsentUntil=0;cancelVoice();window = null; });
  } finally { openingWindow = false; }
}
app.whenReady().then(async () => { powerMonitor.on('resume',()=>setTimeout(()=>{backendApi?.matchNews.renew().then(()=>tellMatches()).catch(()=>{});},8000)); if(indexOnly)return indexAfterClose(); if(matchOnly)return matchesWhileClosed(); if(reminderOnly){backendApi=await import('../server.mjs');await backendApi.initStore();await backendApi.refreshSubscriptions();await notifyRenewals();setTimeout(()=>{if(!window)app.quit();},15000);return;}if(app.isPackaged)app.setAsDefaultProtocolClient(matchTask.SCHEME);await readSettings();
  // Created before the window, so the page's first question about updates gets an answer.
  updater = new Updater({ send: state => { if (window && !window.isDestroyed()) window.webContents.send('azure:updateState', state); }, quit: () => app.quit(), again: background.FLAG });
  await createWindow();
  updater.start().catch(console.error); setTimeout(()=>void planMatches(),90000).unref();
  if (app.isPackaged) ytdlp.start().catch(console.error); })
  .catch(err => {
    // Copied just now and the keys did not open: Windows shows another AppData to an app that was started from inside some programs.
    const again = !backend && HOME && takeBack(HOME.root);
    dialog.showErrorBox('Infinity Studio: error', again ? 'تعذر فتح مفاتيحك المحفوظة. بياناتك السابقة كما هي. أغلق التطبيق وافتحه من مجلده في ويندوز، لا من داخل برنامج آخر.' : err.message); app.quit(); });
app.on('activate', () => { if (!window) createWindow().catch(console.error); });
app.on('before-quit', event => {
  if (quitting) return;
  quitting = true;event.preventDefault();
  (async()=>{
    backupJob?.abort();cancelVoice();voice?.close();if(speech)(await speech).close();await downloads.shutdown();
    if (indexOnly || matchOnly && !backend) { indexRun?.stop(); tray?.destroy(); tray = null; await backendApi?.backgroundIndex.close(); if (reopen) app.relaunch(reopen); return; }
    if (backend && !sessionEnding) await Promise.race([planMatches(), new Promise(ok => setTimeout(ok, 4000))]);
    if (backend && !restoring && !sessionEnding && updater?.view().status === 'ready') {
      try { if (!keepIndexing || !background.hasWork(await backendApi.backgroundIndex.state())) updater.again = ''; await updater.leave(); } catch (error) { console.error('[AZURE]', error.message); }
    }
    if (backend && keepIndexing && !restoring && !sessionEnding && updater?.view().status !== 'installing') {
      try { if (background.hasWork(await backendApi.backgroundIndex.state())) app.relaunch({ args: [...background.plainArgs(process.argv), background.FLAG] }); } catch (error) { console.error('[AZURE]', error.message); }
    }
    if (backend) { await backend.close().catch(()=>{});backend=null; }
  })().catch(console.error).finally(()=>app.quit());
});
app.on('window-all-closed', () => app.quit());
