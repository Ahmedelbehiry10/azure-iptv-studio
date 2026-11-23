'use strict';
const { app, BrowserWindow, shell, session, ipcMain, dialog, screen, net } = require('electron');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const path = require('node:path');
const { validatePlaybackUrl, discoverMpv, isExecutable } = require('./mpv.cjs');
const { MpvController } = require('./mpv-controller.cjs');
const { createEmbeddedHost, viewportRect } = require('./native-embed.cjs');
const { findFfmpeg, isFfmpegExecutable } = require('./ffmpeg.cjs');
const { DownloadManager } = require('./download-manager.cjs');
const { WatchProgressStore } = require('./watch-progress.cjs');
const { saveM3uPlaylist } = require('./playlist-save.cjs');
let window = null;
let backend = null;
let origin = '';
let mpvSession = null;
let mpvOpenRequest=0;
let mpvHost = null;
let mpvViewport=null;
let savedMpvPath = '';
let openingWindow = false;
let savedFfmpegPath = '';
let backendApi = null;
let quitting = false;
// Preserve existing Electron download settings across the product rename.
// Xtream accounts remain in ~/.nova-iptv; neither directory is deleted or renamed.
const legacyUserData = path.join(app.getPath('appData'), 'NOVA IPTV Studio');
if (fsSync.existsSync(legacyUserData)) app.setPath('userData', legacyUserData);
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
app.on('second-instance', () => { if (window) { window.show(); window.focus(); } });

function assertSender(event) {
  const frame = event.senderFrame?.url || '';
  if (!window || event.sender !== window.webContents ||
      (frame !== origin + '/' && !frame.startsWith(origin + '/'))) throw new Error('Untrusted renderer');
}
function settingsFile() { return path.join(app.getPath('userData'), 'nova-desktop.json'); }
// Store watch history outside Chromium localStorage: localhost's changing ports
// must never make saved movie/episode progress disappear.
const watchProgress = new WatchProgressStore(path.join(app.getPath('userData'),'azure-watch-progress-v1.json'));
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
    if (typeof parsed.mpvPath === 'string' && await isExecutable(parsed.mpvPath)) savedMpvPath = parsed.mpvPath;
    if (typeof parsed.ffmpegPath === 'string' && await isFfmpegExecutable(parsed.ffmpegPath)) savedFfmpegPath = parsed.ffmpegPath;
  } catch { /* first launch */ }
}
async function chooseMpv() {
  const result = await dialog.showOpenDialog(window, {
    title: 'اختر ملف mpv.exe', properties: ['openFile'],
    filters: [{ name: 'MPV for Windows', extensions: ['exe'] }]
  });
  if (result.canceled || !result.filePaths?.length) return null;
  const selected = result.filePaths[0];
  if (!await isExecutable(selected)) throw new Error('اختر ملفًا يحمل الاسم mpv.exe');
  savedMpvPath = selected;
  await fs.writeFile(settingsFile(), JSON.stringify({ mpvPath: selected, ffmpegPath: savedFfmpegPath }, null, 2), 'utf8');
  return selected;
}
async function mpvExecutable(offerChoice = false) {
  let exe = await discoverMpv(savedMpvPath);
  if (!exe && offerChoice) exe = await chooseMpv();
  return exe;
}
// Internal Windows download manager: save locally without external downloader integration.
ipcMain.handle('azure:offlinePick',async(event,kind)=>{
  assertSender(event);
  if(!['files','folder','drive'].includes(kind))throw Error('اختيار غير صالح');
  const result=await dialog.showOpenDialog(window,kind==='files'?{properties:['openFile','multiSelections'],filters:[{name:'Video',extensions:['mp4','m4v','webm','mkv','mov','avi','ts','m2ts','mpg','mpeg','wmv']}]}:{properties:['openDirectory'],title:kind==='drive'?'اختر المجلد المتزامن في Google Drive':'اختر مجلد الفيديوهات'});
  if(result.canceled)return false;
  if(kind==='files')await backendApi.offlineLibrary.addFiles(result.filePaths);
  else await backendApi.offlineLibrary.addFolder(result.filePaths[0],kind==='drive'?'drive':'local');
  return true;
});
ipcMain.handle('azure:offlineRefresh',event=>{assertSender(event);return backendApi.offlineLibrary.refresh();});
ipcMain.handle('azure:offlineKeep',(event,id)=>{assertSender(event);return backendApi.offlineLibrary.keep(String(id));});
let miniWindowState=null;
function setMiniPlayer(enabled){
  if(!window||window.isDestroyed()||enabled===Boolean(miniWindowState))return Boolean(miniWindowState);
  if(enabled){
    const area=screen.getDisplayMatching(window.getBounds()).workArea;
    miniWindowState={bounds:window.getNormalBounds(),minimum:window.getMinimumSize(),max:window.isMaximized(),full:window.isFullScreen(),top:window.isAlwaysOnTop()};
    if(miniWindowState.full)window.setFullScreen(false);
    if(miniWindowState.max)window.unmaximize();
    const width=Math.min(510,area.width),height=Math.min(350,area.height);
    window.setMinimumSize(320,220);window.setBounds({x:area.x+area.width-width-12,y:area.y+area.height-height-12,width,height});
    window.setAlwaysOnTop(true);
  }else{
    const saved=miniWindowState;miniWindowState=null;
    if(window.isMaximized())window.unmaximize();
    window.setMinimumSize(...saved.minimum);window.setBounds(saved.bounds);window.setAlwaysOnTop(saved.top);
    if(saved.max)window.maximize();if(saved.full)window.setFullScreen(true);window.focus();
  }
  window.webContents.send('azure:miniPlayerChanged',enabled);positionMpvHost();return enabled;
}
ipcMain.handle('azure:miniPlayer',(event,enabled)=>{assertSender(event);return setMiniPlayer(enabled===true);});
ipcMain.handle('azure:metadataSource',(event,value)=>{
  assertSender(event);const u=new URL(value);
  if(u.protocol!=='https:'||u.username||u.password||!['www.imdb.com','www.tvmaze.com','ar.wikipedia.org','www.themoviedb.org','www.omdbapi.com'].includes(u.hostname))throw Error('Invalid metadata source');
  return shell.openExternal(u.href);
});
ipcMain.handle('azure:restorePlayer',event=>{assertSender(event);if(window.isMinimized())window.restore();window.show();window.focus();});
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
      await fs.writeFile(settingsFile(), JSON.stringify({ mpvPath:savedMpvPath, ffmpegPath:savedFfmpegPath },null,2));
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
  const folder = await dialog.showOpenDialog(window,{title:'اختر مجلد حفظ الفيديوهات',properties:['openDirectory','createDirectory']});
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
  const target=nativeId==null?null:mpvSession;
  if(nativeId!=null && (!target?.ready || target.playbackId!==nativeId))throw new Error('تغيرت جلسة المشاهدة');
  const chosen = await dialog.showOpenDialog(window, {
    title: 'اختر ملف الترجمة', properties: ['openFile'],
    filters: [{ name: 'Subtitles (SRT / VTT)', extensions: ['srt', 'vtt'] }]
  });
  if (chosen.canceled || !chosen.filePaths?.length) return null;
  const file = chosen.filePaths[0];
  if (!/\.(srt|vtt)$/i.test(file)) throw new Error('Unsupported subtitle format');
  const stat = await fs.stat(file);
  if (stat.size > 2_000_000 || !stat.isFile()) throw new Error('الحد الأقصى لملف الترجمة 2MB');
  if(target){
    if(mpvSession!==target || target.closed)throw new Error('تغيرت جلسة المشاهدة');
    await target.addSubtitle(file);
    return {native:true,name:path.basename(file)};
  }
  const text = await fs.readFile(file, 'utf8');
  return { name: path.basename(file), text };
});
ipcMain.handle('nova:mpvStatus',async event=>{assertSender(event);return {installed:Boolean(await mpvExecutable()),...(mpvSession?.state()||{active:false})};});
function closeMpvHost(){
  const host=mpvHost;mpvHost=null;mpvViewport=null;
  if(host&&!host.isDestroyed())host.destroy();
}
function positionMpvHost(){
  if(!mpvViewport || !mpvHost || mpvHost.isDestroyed() || !window || window.isDestroyed() || window.isMinimized())return;
  const zoom=window.webContents.getZoomFactor();
  const rect=Object.fromEntries(['x','y','width','height'].map(key=>[key,mpvViewport[key]*zoom]));
  try{mpvHost.setBounds(viewportRect(rect,window.getContentBounds()),false);}catch{ /* Wait for the next completed layout. */ }
}
ipcMain.handle('azure:showNativeVideo',(event,value)=>{
  assertSender(event);if(!mpvHost||mpvHost.isDestroyed())return;
  if(value===true){positionMpvHost();mpvHost.showInactive();}else mpvHost.hide();
});
ipcMain.handle('nova:mpvViewport',(event,rect)=>{
  assertSender(event);
  if(mpvHost&&!mpvHost.isDestroyed()){mpvViewport=rect;positionMpvHost();}
  return Boolean(mpvHost);
});
ipcMain.handle('nova:openMpv',async(event,address,options={})=>{
 assertSender(event);
 const requestId=++mpvOpenRequest;
 const playbackId=Number.isSafeInteger(options?.playbackId)?options.playbackId:0;
 const safe=validatePlaybackUrl(address,origin);const exe=await mpvExecutable(true);
 if(requestId!==mpvOpenRequest)return {started:false};
 if(!exe)return {started:false,reason:'لم يتم اختيار MPV.exe'};
 if(mpvSession)await mpvSession.stop('replaced');
 if(requestId!==mpvOpenRequest)return {started:false};
 closeMpvHost();
 let wid=null,mode='external';
 if(options?.embedded===true && process.platform==='win32') {
   try {
     const embedded=createEmbeddedHost({BrowserWindow,parent:window,rect:options.viewport});
     mpvHost=embedded.host;mpvViewport=options.viewport;wid=embedded.wid;mode='embedded';
   }catch(error){closeMpvHost();mode='external';}
 }
 const run=async embedId=>{
   const native=new MpvController({exe,url:safe,origin,wid:embedId});native.playbackId=playbackId;mpvSession=native;
   native.on('ended',data=>{
     if(mpvSession!==native)return;
     if(window&&!window.isDestroyed())window.webContents.send('nova:mpvUpdate',{...data,playbackId,ended:true});
     native.stop('eof');
   });
   native.on('update',data=>{if(mpvSession===native&&window&&!window.isDestroyed())window.webContents.send('nova:mpvUpdate',{...data,playbackId});});
   native.on('issue',issue=>{
     if(mpvSession!==native)return;
     if(window&&!window.isDestroyed())window.webContents.send('nova:mpvIssue',{issue,playbackId});
     native.stop('failed');
   });
   native.on('exit',reason=>{if(mpvSession===native){mpvSession=null;closeMpvHost();if(window&&!window.isDestroyed())window.webContents.send('nova:mpvUpdate',{active:false,playbackId,reason,ended:!!native.ended,failed:!!native.failed});}});
   await native.start();return native;
 };
 try{
   let native;
   try{native=await run(wid);}
   catch(error){
     if(requestId!==mpvOpenRequest)return {started:false};
     if(wid===null)throw error;
     closeMpvHost();if(mpvSession)await mpvSession.stop();
     mode='external';native=await run(null);
   }
   return {started:requestId===mpvOpenRequest,mode,state:{...native.state(),playbackId}};
 }catch(error){if(requestId===mpvOpenRequest){if(mpvSession)await mpvSession.stop('failed');closeMpvHost();}throw error;}
});
ipcMain.handle('nova:mpvControl',async(event,action,value,playbackId)=>{assertSender(event);if(!mpvSession?.ready || (playbackId!=null && playbackId!==mpvSession.playbackId))throw new Error('MPV غير متصل');return mpvSession.control(action,value);});
ipcMain.handle('nova:mpvStop',async (event,playbackId)=>{assertSender(event);if(playbackId!=null && mpvSession?.playbackId!==playbackId)return false;++mpvOpenRequest;if(mpvSession)await mpvSession.stop('requested');closeMpvHost();return true;});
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
      title: 'Azure IPTV Studio', icon: path.join(__dirname, 'assets', 'azure.ico'),
      webPreferences: {
        nodeIntegration: false, contextIsolation: true, sandbox: true,
        preload: path.join(__dirname, 'preload.cjs'),
        webSecurity: true, webviewTag: false
      }
    });
    window.on('maximize',()=>{if(miniWindowState)setMiniPlayer(false);});
    for(const event of ['move','resize','restore'])window.on(event,positionMpvHost);
    for (const eventName of ['enter-full-screen','leave-full-screen']) {
      window.on(eventName,()=>{if(!window?.isDestroyed())window.webContents.send('nova:fullscreenChange',window.isFullScreen());});
    }
    window.webContents.on('before-input-event',(event,input)=>{if(input.type==='keyDown'&&input.key==='F11'){event.preventDefault();window.setFullScreen(!window.isFullScreen());}});
    window.webContents.on('will-navigate', (event, address) => {
      if (!address.startsWith(origin + '/')) event.preventDefault();
    });
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    window.webContents.on('will-attach-webview', event => event.preventDefault());
    await window.loadURL(origin + '/');
    window.on('closed', () => { miniWindowState=null;closeMpvHost();window = null; });
  } finally { openingWindow = false; }
}
app.whenReady().then(async () => { await readSettings(); await createWindow(); })
  .catch(err => { dialog.showErrorBox('Azure IPTV Studio — Error', err.message); app.quit(); });
app.on('activate', () => { if (!window) createWindow().catch(console.error); });
app.on('before-quit', event => {
  if (quitting) return;
  quitting = true;event.preventDefault();
  (async()=>{
    await downloads.shutdown();
    if (mpvSession) await mpvSession.stop();closeMpvHost();
    if (backend) { await backend.close().catch(()=>{});backend=null; }
  })().catch(console.error).finally(()=>app.quit());
});
app.on('window-all-closed', () => app.quit());
