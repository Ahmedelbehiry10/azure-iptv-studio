'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');

/** Save a local, explicitly requested M3U in Downloads without touching existing files. */
async function saveM3uPlaylist(downloadsDirectory, payload) {
  const content = payload?.content;
  if (typeof content !== 'string' || !content.startsWith('#EXTM3U\r\n') && !content.startsWith('#EXTM3U\n')) {
    throw new Error('ملف البلايليست يجب أن يكون بصيغة M3U');
  }
  if (Buffer.byteLength(content,'utf8') > 4 * 1024 * 1024 || content.includes('\0')) {
    throw new Error('ملف البلايليست غير صالح أو يتجاوز 4MB');
  }
  const raw = String(payload?.filename || 'NOVA-Playlist').replace(/\.m3u$/i,'');
  const cleaned = raw.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/\.\.+/g,'_').replace(/[. ]+$/,'').slice(0,110) || 'NOVA-Playlist';
  await fs.mkdir(downloadsDirectory,{recursive:true});
  for (let n=1;n<=9999;n++) {
    const filename = `${cleaned}${n===1?'':` (${n})`}.m3u`;
    const filePath = path.join(downloadsDirectory,filename);
    try {
      await fs.writeFile(filePath,content,{encoding:'utf8',flag:'wx'});
      return {filename,filePath};
    } catch(err) {
      if(err.code!=='EEXIST') throw err;
    }
  }
  throw new Error('عدد كبير جدًا من ملفات البلايليست بالاسم نفسه');
}
module.exports = {saveM3uPlaylist};
