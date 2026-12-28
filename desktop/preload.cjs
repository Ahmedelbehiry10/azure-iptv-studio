const { contextBridge, ipcRenderer } = require('electron');
// Favorites, recents, settings and playlist projects live in localStorage, which is
// scoped to http://127.0.0.1:<port>. The port changes when 4173 is busy, and the
// data then seemed to vanish. Mirror those keys to a file in userData and restore
// them before the page scripts run.
(() => {
  const owned = key => /^(?:nova|azure|infinity)\./.test(key);
  const snapshot = () => {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (owned(key)) out[key] = localStorage.getItem(key); }
    return out;
  };
  let saved = null;
  try { saved = ipcRenderer.sendSync('azure:uiStateRead'); } catch {}
  if (saved && typeof saved === 'object') {
    // After a restore the page's own store still holds the old lists.
    if (saved.restored === true) { delete saved.restored; for (const key of Object.keys(snapshot())) localStorage.removeItem(key); }
    try { for (const [key, value] of Object.entries(saved)) if (owned(key) && typeof value === 'string') localStorage.setItem(key, value); } catch {}
  }
  let last = JSON.stringify(snapshot());
  const flush = (sync = false) => {
    let text;
    try { text = JSON.stringify(snapshot()); } catch { return; }
    if (text === last) return;
    last = text;
    if (sync) { try { ipcRenderer.sendSync('azure:uiStateSave', text); } catch {} }
    else ipcRenderer.send('azure:uiStateSave', text);
  };
  setInterval(flush, 4000);
  addEventListener('pagehide', () => flush(true));
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  // First run after this change: persist what localStorage already holds.
  if (!saved || !Object.keys(saved).length) { last = ''; setTimeout(flush, 1500); }
})();
contextBridge.exposeInMainWorld('novaDesktop', Object.freeze({
  chatgpt:action=>ipcRenderer.invoke('azure:chatgpt',action),
  talk:(action,data)=>ipcRenderer.invoke('azure:talk',action,data),
  hearPlaying:()=>ipcRenderer.invoke('azure:hearPlaying'),
  talkAudio:bytes=>ipcRenderer.send('azure:talkAudio',bytes),
  onTalk:fn=>{const h=(_e,data)=>fn(data);ipcRenderer.on('azure:talkEvent',h);return ()=>ipcRenderer.removeListener('azure:talkEvent',h);},
  driveConnect:(writing=false)=>ipcRenderer.invoke('azure:driveConnect',writing===true),
  driveDisconnect:()=>ipcRenderer.invoke('azure:driveDisconnect'),
  driveCancel:()=>ipcRenderer.invoke('azure:driveCancel'),
  checkRenewals:()=>ipcRenderer.invoke('azure:checkRenewals'),
  openSubscriptions:fn=>ipcRenderer.on('azure:openSubscriptions',()=>fn()),
  matches:action=>ipcRenderer.invoke('azure:matches',action),
  link:()=>ipcRenderer.invoke('azure:link'),
  onOpenLink:fn=>ipcRenderer.on('azure:openLink',(_e,link)=>fn(link)),
  onMatch:fn=>ipcRenderer.on('azure:match',(_e,notice)=>fn(notice)),
  onOpenMatch:fn=>ipcRenderer.on('azure:openMatch',(_e,id)=>fn(id)),
  offlinePick:(kind,folder='')=>ipcRenderer.invoke('azure:offlinePick',kind,folder),
  offlineRefresh: () => ipcRenderer.invoke('azure:offlineRefresh'),
  offlineKeep: id => ipcRenderer.invoke('azure:offlineKeep',id),
  metadataSource: value=>ipcRenderer.invoke('azure:metadataSource',value),
  getBuildInfo: () => ipcRenderer.invoke('azure:buildInfo'),
  backup: (action, data) => ipcRenderer.invoke('azure:backup', action, data),
  onBackupProgress: fn => { const h = (_e, part) => fn(part); ipcRenderer.on('azure:backupProgress', h); return () => ipcRenderer.removeListener('azure:backupProgress', h); },
  keepIndexing: on => ipcRenderer.invoke('azure:keepIndexing', on),
  update: Object.freeze({
    state: () => ipcRenderer.invoke('azure:update', 'state'),
    check: () => ipcRenderer.invoke('azure:update', 'check'),
    download: () => ipcRenderer.invoke('azure:update', 'download'),
    install: () => ipcRenderer.invoke('azure:update', 'install'),
    onState: fn => { const h = (_e, s) => fn(s); ipcRenderer.on('azure:updateState', h); return () => ipcRenderer.removeListener('azure:updateState', h); },
  }),
  readWatchProgress: () => ipcRenderer.invoke('azure:watchProgressRead'),
  saveWatchProgress: data => ipcRenderer.send('azure:watchProgressSave',data),
  patchWatchProgress: data => ipcRenderer.send('azure:watchProgressPatch',data),
  wirelessDisplay:()=>ipcRenderer.invoke('azure:wirelessDisplay'),
  tvScreens:Object.freeze({act:(action,id)=>ipcRenderer.invoke('azure:tvScreens',String(action),Number(id)||0),onChange:fn=>{ipcRenderer.on('azure:tvScreens',(_e,v)=>fn(v));}}),
  lanAccess:Object.freeze({status:()=>ipcRenderer.invoke('azure:lanAccess','status'),allow:()=>ipcRenderer.invoke('azure:lanAccess','allow'),network:()=>ipcRenderer.invoke('azure:lanAccess','network')}),
  voiceOffer:(sdp,lang)=>ipcRenderer.invoke('nova:voiceOffer',sdp,lang),
  partyMic:on=>ipcRenderer.invoke('azure:partyMic',on===true),
  voiceArm:()=>ipcRenderer.invoke('nova:voiceArm'),
  voiceTranscribe:(data,lang,partial=false,hint='')=>ipcRenderer.invoke('nova:voiceTranscribe',data,lang,partial,hint),
  voiceCancel:()=>ipcRenderer.invoke('nova:voiceCancel'),
  savePlaylist: payload => ipcRenderer.invoke('nova:playlistSave',payload),
  startMediaDownload: media => ipcRenderer.invoke('nova:downloadStart',media),
  startBatchDownload: data => ipcRenderer.invoke('nova:downloadBatch',data),
  ytdlp: action => ipcRenderer.invoke('azure:ytdlp', action),
  downloadsList: () => ipcRenderer.invoke('nova:downloadsList'),
  downloadAction: (id,action) => ipcRenderer.invoke('nova:downloadAction',id,action),
  downloadMove: (ids,before) => ipcRenderer.invoke('azure:downloadMove',ids,before),
  downloadPlay: id => ipcRenderer.invoke('azure:downloadPlay',id),
  downloadsSettings: concurrent => ipcRenderer.invoke('nova:downloadsSettings',concurrent),
  downloadsClear: () => ipcRenderer.invoke('nova:downloadsClear'),
  downloadsBulk: action => ipcRenderer.invoke('nova:downloadsBulk',action),
  showDownload: path => ipcRenderer.invoke('nova:showDownload',path),
  onDownloadUpdate: cb => { if (typeof cb !== 'function') return; ipcRenderer.on('nova:downloadUpdate', (_e,data)=>cb(data)); },
  chooseSubtitle: playbackId => ipcRenderer.invoke('nova:chooseSubtitle',playbackId),
  setAlwaysOnTop: (value) => ipcRenderer.invoke('nova:alwaysOnTop', value),
  windowFullscreen: (value) => ipcRenderer.invoke('nova:windowFullscreen',value),
  onFullscreenChange: cb => {if(typeof cb==='function')ipcRenderer.on('nova:fullscreenChange',(_e,value)=>cb(value));}
}));
