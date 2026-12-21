'use strict';
const { app, BrowserWindow, shell, session, ipcMain, dialog, screen, net, Notification, safeStorage } = require('electron');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const renewal=require('./renewal-reminders.cjs'),reminderOnly=process.argv.includes('--renewal-reminder');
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
// Copies a stable-channel folder into the preview folder once, without touching the original.
function seedOnce(from, to, skip = []) {
  if (fsSync.existsSync(to) || !fsSync.existsSync(from)) return;
  try {
    fsSync.cpSync(from, to, { recursive: true, errorOnExist: false, filter: src => !skip.some(name => path.basename(src) === name) });
  } catch (error) { console.warn('[AZURE] Preview could not copy', from, error.message); }
}
if (PREVIEW) {
  const appData = app.getPath('appData');
  const legacy = path.join(appData, 'NOVA IPTV Studio');
  const stableUserData = fsSync.existsSync(legacy) ? legacy : path.join(appData, 'Azure IPTV Studio');
  // AZURE_USER_DATA lets testers run the preview against a throwaway profile folder.
  const previewUserData = process.env.AZURE_USER_DATA || path.join(appData, 'Azure IPTV Studio Preview');
  // Only user state is copied: watch history, ffmpeg choice and the renderer's local storage.
  if (!fsSync.existsSync(previewUserData) && fsSync.existsSync(stableUserData)) {
    fsSync.mkdirSync(previewUserData, { recursive: true });
    for (const file of ['azure-watch-progress-v1.json', 'nova-desktop.json', 'azure-ui-state-v1.json']) {
      try { fsSync.copyFileSync(path.join(stableUserData, file), path.join(previewUserData, file)); } catch {}
    }
    seedOnce(path.join(stableUserData, 'Local Storage'), path.join(previewUserData, 'Local Storage'), ['LOCK']);
  }
  app.setPath('userData', previewUserData);
  if (!process.env.NOVA_DATA_DIR) {
    const previewData = path.join(os.homedir(), '.nova-iptv-preview');
    seedOnce(path.join(os.homedir(), '.nova-iptv'), previewData, ['airplay-venv', 'LOCK']);
    process.env.NOVA_DATA_DIR = previewData;
  }
}
const { findFfmpeg, isFfmpegExecutable } = require('./ffmpeg.cjs');
const { DownloadManager } = require('./download-manager.cjs');
const { WatchProgressStore } = require('./watch-progress.cjs');
const { saveM3uPlaylist } = require('./playlist-save.cjs');
const { Updater } = require('./updater.cjs');
let updater = null;
let window = null;
let backend = null;
let origin = '';
let openingWindow = false;
let savedFfmpegPath = '';
let backendApi = null;
let quitting = false;
// Preserve existing Electron download settings across the product rename.
// Xtream accounts remain in ~/.nova-iptv; neither directory is deleted or renamed.
const legacyUserData = path.join(app.getPath('appData'), 'NOVA IPTV Studio');
if (!PREVIEW && fsSync.existsSync(legacyUserData)) app.setPath('userData', legacyUserData);
const downloads = new DownloadManager({ notify: data => {
  if (data?.status==='completed' && data.filePath) backendApi?.offlineLibrary.addFiles([data.filePath],'download').catch(()=>{});
  if (window && !window.isDestroyed()) window.webContents.send('nova:downloadUpdate', data);
}});
function assertMediaGrant(url, format = 'direct') {
  const u = new URL(url);
  const route = format === 'hls' ? /^\/api\/external\/[a-f0-9]{48}$/ : /^\/api\/download\/[a-f0-9]{48}$/;
  if (u.origin !== origin || !route.test(u.pathname) || u.search || u.hash || u.username || u.password) throw new Error('Unsafe media grant');
  return u.href;
}
function cleanFileName(name, fallback = 'Azure-video.mp4') {
  return String(name || fallback).replace(/[<>:\"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/,'').slice(0,130) || fallback;
}

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', (_e,argv) => {if(argv.includes('--renewal-reminder')){notifyRenewals().catch(()=>{});return;} if (window) { window.show(); window.focus(); } });

function assertSender(event) {
  const frame = event.senderFrame?.url || '';
  if (!window || event.sender !== window.webContents ||
      (frame !== origin + '/' && !frame.startsWith(origin + '/'))) throw new Error('Untrusted renderer');
}
function settingsFile() { return path.join(app.getPath('userData'), 'nova-desktop.json'); }
// Store watch history outside Chromium localStorage: localhost's changing ports
// must never make saved movie/episode progress disappear.
const watchProgress = new WatchProgressStore(path.join(app.getPath('userData'),'azure-watch-progress-v1.json'));
// Renderer UI state (favorites, recents, settings, playlist projects) mirrored from
// localStorage by preload.cjs, so it survives the backend moving to another port.
const uiStateFile = () => path.join(app.getPath('userData'), 'azure-ui-state-v1.json');
const UI_STATE_LIMIT = 16 * 1024 * 1024;
ipcMain.on('azure:uiStateRead', event => {
  try { assertSender(event); event.returnValue = JSON.parse(fsSync.readFileSync(uiStateFile(), 'utf8')); }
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
ipcMain.handle('azure:watchProgressRead',event=>{assertSender(event);return watchProgress.load();});
ipcMain.on('azure:watchProgressSave',(event,value)=>{
  try {assertSender(event);watchProgress.save(value);}
  catch(error){console.error('[AZURE] Could not save watch progress:',error.message);}
});
ipcMain.on('azure:watchProgressPatch',(event,value)=>{
  try{assertSender(event);watchProgress.patch(value);}
  catch(error){console.error('[AZURE] Watch checkpoint:',error.message);}
});
async function readSettings() {
  try {
    const parsed = JSON.parse(await fs.readFile(settingsFile(), 'utf8'));
    if (typeof parsed.ffmpegPath === 'string' && await isFfmpegExecutable(parsed.ffmpegPath)) savedFfmpegPath = parsed.ffmpegPath;
  } catch { /* first launch */ }
}
// Internal Windows download manager: save locally without external downloader integration.
let checkingReminders;
function notifyRenewals(){if(checkingReminders)return checkingReminders;checkingReminders=(async()=>{
 if(!backendApi||!Notification.isSupported())return;const accounts=backendApi.reminders();if(!reminderOnly&&!PREVIEW)await renewal.register(app,shell,accounts.some(p=>p.reminder&&p.days!=null&&p.days>=0)).catch(()=>{});
 for(const p of accounts.filter(x=>x.due)){const n=new Notification({title:'Azure IPTV Studio · تجديد الاشتراك',body:p.name+' · '+(p.days?'يتبقى '+p.days+' يوم':'ينتهي اليوم')+' · '+p.expires});
 n.on('click',async()=>{if(!window)await createWindow();window?.show();window?.focus();window?.webContents.send('azure:openSubscriptions');});const shown=new Promise(ok=>{const timer=setTimeout(()=>ok(false),4000);for(const [name,value] of [['show',true],['failed',false]])n.once(name,()=>{clearTimeout(timer);ok(value);});});n.show();if(await shown)await backendApi.markReminder(p.id,p.expires);}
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
ipcMain.handle('azure:driveConnect',(event,writing=false)=>{assertSender(event);return backendApi.googleDrive.connect(url=>shell.openExternal(url),writing===true);});
ipcMain.handle('azure:driveDisconnect',event=>{assertSender(event);return backendApi.googleDrive.disconnect();});
ipcMain.handle('azure:driveCancel',event=>{assertSender(event);backendApi.googleDrive.cancel();});
ipcMain.handle('azure:offlineRefresh',event=>{assertSender(event);return backendApi.offlineLibrary.refresh();});
ipcMain.handle('azure:offlineKeep',(event,id)=>{assertSender(event);return backendApi.offlineLibrary.keep(String(id));});
ipcMain.handle('azure:metadataSource',(event,value)=>{
  assertSender(event);const u=new URL(value);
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
ipcMain.handle('nova:voiceArm',event=>{assertSender(event);cancelVoice();voiceConsentUntil=Date.now()+60000;voiceSessionUntil=Date.now()+155000;const mode=backendApi.desktopSpeech.mode();if(mode==='local')recognizer().then(e=>e.warm()).catch(()=>{});return {mode};});
ipcMain.handle('nova:voiceCancel',event=>{assertSender(event);cancelVoice();});
ipcMain.handle('azure:wirelessDisplay',async event=>{assertSender(event);if(process.platform!=='win32')throw Error('استخدم Win + K على ويندوز');try{await shell.openExternal('ms-settings-connectabledevices:devicediscovery');}catch{await shell.openExternal('ms-settings:display');}});
ipcMain.handle('nova:voiceOffer',async(event,sdp,lang)=>{
 assertSender(event);if(Date.now()>voiceConsentUntil||voiceJob||backendApi.desktopSpeech.mode()!=='realtime')throw Error('voice-consent');
 const job=new AbortController();voiceJob=job;voiceConsentUntil=0;try{return await backendApi.desktopSpeech.offer(sdp,lang,job.signal);}finally{if(voiceJob===job)voiceJob=null;}
});
ipcMain.handle('nova:voiceTranscribe',async(event,bytes,lang,partial=false)=>{
  assertSender(event);if(Date.now()>voiceSessionUntil||voiceJob)throw Error('voice-consent');
  const job=new AbortController();voiceJob=job;
  try{if(backendApi.desktopSpeech.enabled())return await backendApi.desktopSpeech.transcribe(bytes,lang,job.signal);return await (await recognizer()).transcribe(bytes,lang,{signal:job.signal,partial:partial===true});}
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
  const name = cleanFileName(media?.name, 'Azure-video.mp4');
  let ffmpeg = null;
  if (format === 'hls') {
    ffmpeg = await findFfmpeg(savedFfmpegPath);
    if (!ffmpeg) {
      const choice = await dialog.showOpenDialog(window, { title: 'اختر ffmpeg.exe لتحميل HLS', properties:['openFile'], filters:[{ name:'FFmpeg', extensions:['exe'] }] });
      if (choice.canceled) return { cancelled:true, message:'يحتاج تنزيل HLS إلى ffmpeg.exe' };
      if (!await isFfmpegExecutable(choice.filePaths[0])) throw new Error('الملف المختار ليس ffmpeg.exe');
      ffmpeg = savedFfmpegPath = choice.filePaths[0];
      await fs.writeFile(settingsFile(), JSON.stringify({ ffmpegPath:savedFfmpegPath },null,2));
    }
  }
  const actualName = format === 'hls' ? cleanFileName(name.replace(/\.[^.]+$/, '') + '.mp4') : name;
  const result = await dialog.showSaveDialog(window, { title:'حفظ الفيديو — Azure IPTV Studio', defaultPath: path.join(app.getPath('downloads'),actualName) });
  if (result.canceled || !result.filePath) return {cancelled:true};
  const source = backendApi.describeDownloadGrant(url,format);
  return downloads.add({ url, source, filePath:result.filePath, name:actualName, format, ffmpeg });
});
ipcMain.handle('nova:downloadBatch', async (event,payload) => {
  assertSender(event);
  if (!Array.isArray(payload?.links) || !payload.links.length || payload.links.length > 3000) throw new Error('دفعة التحميل غير صالحة');
  const links = payload.links.map(x => { const format=x.format === 'hls' ? 'hls' : 'direct'; const url=assertMediaGrant(x.url,format); return {url,format,name:cleanFileName(x.name),source:backendApi.describeDownloadGrant(url,format)}; });
  let ffmpeg = null;
  if (links.some(x => x.format === 'hls')) {
    ffmpeg = await findFfmpeg(savedFfmpegPath);
    if (!ffmpeg) throw new Error('ثبّت FFmpeg أو حمّل حلقات MP4/MKV المباشرة منفردة');
  }
  const automatic=payload.followEpisodes===true;
  const target=path.join(app.getPath('downloads'),'Azure IPTV Studio','Episodes');
  if(automatic)await fs.mkdir(target,{recursive:true});
  const folder = automatic?{filePaths:[target]}:await dialog.showOpenDialog(window,{title:'اختر مجلد حفظ الفيديوهات',properties:['openDirectory','createDirectory']});
  if (folder.canceled || !folder.filePaths?.length) return {cancelled:true};
  if(downloads.tasks.size+links.length>3000)throw new Error('الطابور ممتلئ؛ امسح المكتمل ثم أعد المحاولة.');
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
    return downloads.add({url:x.url,source:x.source,name,format:x.format,ffmpeg,filePath:path.join(folder.filePaths[0],name)});
  });
  return {count:tasks.length};
});
ipcMain.handle('nova:downloadsList',event=> { assertSender(event); return downloads.list(); });
ipcMain.handle('nova:downloadAction',(event,id,action)=> { assertSender(event); return downloads.action(id,action); });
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
ipcMain.handle('azure:update', async (event, action, value) => {
  assertSender(event);
  if (!updater) throw Error('التحديث مش جاهز');
  if (action === 'state') return updater.view();
  if (action === 'check') return updater.check();
  if (action === 'download') return updater.download();
  if (action === 'install') return updater.install();
  if (action === 'auto') { await updater.setAuto(value === true); return updater.view(); }
  throw Error('أمر تحديث غير معروف');
});
ipcMain.handle('azure:buildInfo', (event) => { assertSender(event); return {version:app.getVersion(),packaged:app.isPackaged}; });
ipcMain.handle('nova:windowFullscreen', async (event, value) => {
  assertSender(event);
  if (!window || window.isDestroyed()) throw new Error('Window is unavailable');
  const desired=typeof value==='boolean'?value:!window.isFullScreen();
  window.setFullScreen(desired);
  return {fullscreen:desired};
});

async function createWindow() {
  if (openingWindow || window) return;
  openingWindow = true;
  try {
    if (!backend) {
      backendApi = await import('../server.mjs');
      backendApi.useWatchProgressStore(watchProgress);
      if(net?.fetch)backendApi.useMetadataFetch((url,options)=>net.fetch(url,options));
      backend = await backendApi.startServer();
      origin = backend.url;
      downloads.configure({storeFile:path.join(app.getPath('userData'),'download-queue.json'), renewUrl:source=>backendApi.renewDownloadSource(source), resolveFfmpeg:()=>findFfmpeg(savedFfmpegPath)});
      await downloads.initialize();
      const completed=downloads.list().filter(row=>row.status==='completed'&&row.filePath).map(row=>row.filePath);
      if(completed.length)await backendApi.offlineLibrary.addFiles(completed,'download');
    }
    window = new BrowserWindow({
      width: 1440, height: 900, minWidth: 950, minHeight: 640,
      backgroundColor: '#090e1c', autoHideMenuBar: true,
      title: PREVIEW ? 'Azure IPTV Studio Preview' : 'Azure IPTV Studio', icon: path.join(__dirname, 'assets', 'azure.ico'),
      webPreferences: {
        nodeIntegration: false, contextIsolation: true, sandbox: true,
        preload: path.join(__dirname, 'preload.cjs'),
        webSecurity: true, webviewTag: false
      }
    });
    for (const eventName of ['enter-full-screen','leave-full-screen']) {
      window.on(eventName,()=>{if(!window?.isDestroyed())window.webContents.send('nova:fullscreenChange',window.isFullScreen());});
    }
    window.webContents.on('before-input-event',(event,input)=>{if(input.type==='keyDown'&&input.key==='F11'){event.preventDefault();window.setFullScreen(!window.isFullScreen());}});
    window.webContents.on('will-navigate', (event, address) => {
      if (!address.startsWith(origin + '/')) event.preventDefault();
    });
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    const trustedMic=(wc,permission,url)=>permission==='media'&&wc===window?.webContents&&(Date.now()<voiceConsentUntil||Date.now()<partyConsentUntil)&&typeof url==='string'&&(url===origin||url.startsWith(origin+'/'));
    session.defaultSession.setPermissionCheckHandler((wc,permission,url,detail)=>trustedMic(wc,permission,url)&&['audio','unknown',undefined].includes(detail.mediaType));
    session.defaultSession.setPermissionRequestHandler((wc,permission,answer,detail)=>{
      answer(trustedMic(wc,permission,detail.requestingUrl)&&detail.mediaTypes?.length===1&&detail.mediaTypes[0]==='audio');
    });
    window.webContents.on('will-attach-webview', event => event.preventDefault());
    // The backend no longer hands its session cookie to any HTTP client; only this window gets it.
    await session.defaultSession.cookies.set({ url: origin + '/', name: 'nova_sid', value: backend.sessionToken, path: '/', httpOnly: true, sameSite: 'strict' });
    await window.loadURL(origin + '/');
    window.on('closed', () => { partyConsentUntil=0;cancelVoice();window = null; });
  } finally { openingWindow = false; }
}
app.whenReady().then(async () => { if(reminderOnly){backendApi=await import('../server.mjs');await backendApi.initStore();await backendApi.refreshSubscriptions();await notifyRenewals();setTimeout(()=>{if(!window)app.quit();},15000);return;}await readSettings();
  // Created before the window, so the page's first question about updates gets an answer.
  updater = new Updater({ send: state => { if (window && !window.isDestroyed()) window.webContents.send('azure:updateState', state); }, quit: () => app.quit() });
  await createWindow();
  updater.start().catch(console.error); })
  .catch(err => { dialog.showErrorBox('Azure IPTV Studio — Error', err.message); app.quit(); });
app.on('activate', () => { if (!window) createWindow().catch(console.error); });
app.on('before-quit', event => {
  if (quitting) return;
  quitting = true;event.preventDefault();
  (async()=>{
    cancelVoice();if(speech)(await speech).close();await downloads.shutdown();
    if (backend) { await backend.close().catch(()=>{});backend=null; }
  })().catch(console.error).finally(()=>app.quit());
});
app.on('window-all-closed', () => app.quit());
