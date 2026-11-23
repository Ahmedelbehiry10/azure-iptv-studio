import path from 'node:path';
export function mediaUrl(value, base) {
  let u;
  try { u=base ? new URL(value,base) : new URL(value); } catch { throw new Error('رابط ناقص. للقوائم النسبية أدخل رابط القائمة الأصلي.'); }
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw new Error('تدعم القائمة روابط HTTP وHTTPS فقط.');
  return u.href;
}
export function mediaEntry(url,title='',group='',referer=''){
  const u=new URL(url);
  const ext=path.posix.extname(u.pathname).slice(1).toLowerCase();
  let stem=u.pathname.split('/').pop()||'Video';try{stem=decodeURIComponent(stem);}catch{}
  return {url,title:String(title||stem.replace(/\.[^.]+$/,'')||'Video').slice(0,180),group:String(group||'').slice(0,120),
    referer:referer?mediaUrl(referer):u.origin+'/',ext:/^[a-z0-9]{2,5}$/.test(ext)?ext:'mp4',live:/\/live\//i.test(u.pathname)};
}
export function parseDownloadPlaylist(text,base,defaultRef=''){
  const lines=String(text).replace(/^\uFEFF/,'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(!lines.length)throw new Error('القائمة فارغة.');
  if(lines.some(x=>/^#EXT-X-/i.test(x))){
    if(!base)throw new Error('أدخل رابط ملف HLS الأصلي حتى يمكن جلب الأجزاء.');
    const entry=mediaEntry(base,'','',defaultRef);entry.ext='m3u8';
    entry.live=!lines.some(x=>/^#EXT-X-(ENDLIST|STREAM-INF|I-FRAME-STREAM-INF)/i.test(x));
    return [entry];
  }
  const entries=[];let title='',group='',ref='';
  for(const line of lines){
    if(line.startsWith('#EXTINF:')){
      const match=line.match(/^(?:[^",]|"[^"]*")*,(.*)$/);
      title=match?.[1]?.trim()||line.match(/tvg-name="([^"]*)"/i)?.[1]||'';
      group=line.match(/group-title="([^"]*)"/i)?.[1]||'';
    }else if(/^#EXTGRP:/i.test(line))group=line.slice(8).trim();
    else if(/^#EXTVLCOPT:http-referrer=/i.test(line))ref=line.slice(line.indexOf('=')+1).trim();
    else if(!line.startsWith('#')){
      entries.push(mediaEntry(mediaUrl(line,base),title,group,ref||defaultRef));
      title='';group='';ref='';
      if(entries.length>3000)throw new Error('الحد 3000 عنصر في الدفعة.');
    }
  }
  if(!entries.length)throw new Error('القائمة لا تحتوي على فيديوهات.');
  return entries;
}
