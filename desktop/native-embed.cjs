'use strict';
/** Windows-only MPV HWND host. MPV paints into a child of this Electron host window.
 * The host is positioned over the HTML video slot; the controls remain HTML outside it.
 * This isn't libmpv render API embedding and cannot support DOM overlays over the video.
 */
function hwndFromBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) throw new Error('تعذر قراءة نافذة Windows');
  // mpv --wid on win32 expects a non-negative uint32 HWND.
  const value = buffer.readUInt32LE(0);
  if (!value) throw new Error('معرّف نافذة غير صالح');
  return value;
}
function viewportRect(rect, content) {
  if (!rect || !content || ![rect.x,rect.y,rect.width,rect.height].every(Number.isFinite))
    throw new Error('أبعاد الفيديو غير صالحة');
  const rx=Math.max(0,Math.round(rect.x)), ry=Math.max(0,Math.round(rect.y));
  const x=Math.min(rx,Math.max(0,content.width-1));
  const y=Math.min(ry,Math.max(0,content.height-1));
  const width=Math.max(0,Math.min(Math.round(rect.width),content.width-x));
  const height=Math.max(0,Math.min(Math.round(rect.height),content.height-y));
  if(width<150||height<100)throw new Error('مساحة عرض MPV صغيرة جدًا');
  return {x:content.x+x,y:content.y+y,width,height};
}
function createEmbeddedHost({BrowserWindow,parent,rect}) {
  if(process.platform!=='win32') throw new Error('الدمج داخل النافذة متاح على Windows فقط');
  const bounds=viewportRect(rect,parent.getContentBounds());
  const host=new BrowserWindow({parent,modal:false,frame:false,show:false,
    resizable:false,movable:false,minimizable:false,maximizable:false,
    skipTaskbar:true,hasShadow:false,backgroundColor:'#000000',...bounds,
    webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}});
  host.setMenuBarVisibility(false);
  // Do not load any remote page into the native-only video host.
  const wid=hwndFromBuffer(host.getNativeWindowHandle());
  host.showInactive();
  return {host,wid};
}
module.exports={hwndFromBuffer,viewportRect,createEmbeddedHost};
