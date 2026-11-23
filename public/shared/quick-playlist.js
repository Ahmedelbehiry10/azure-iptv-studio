import { safeFilename } from './nova-core.js';

/** Single-title exports must always provide an explicit ID to avoid exporting the entire catalog. */
export function quickPlaylistRequest({profile,type,id,season=''}) {
  if (!profile || !['movie','series'].includes(type) || id===undefined || id===null || !String(id).trim()) {
    throw new Error('بيانات المحتوى المحدد غير مكتملة');
  }
  if (type!=='series' && season) throw new Error('الموسم متاح للمسلسلات فقط');
  const selectedSeason=String(season||'').trim();
  if (selectedSeason && !/^\d{1,3}$/.test(selectedSeason)) throw new Error('رقم الموسم غير صالح');
  return {
    profile:String(profile),type,ids:[String(id)],format:'m3u',includeEntries:true,
    query:'',category:'',maxShows:1,limit:3000,season:selectedSeason
  };
}
export function quickPlaylistFilename(title,type,season='') {
  const prefix=type==='series'?'Series':'Movie';
  const seasonTag=season ? `-S${String(season).padStart(2,'0')}` : '';
  return `NOVA-${prefix}-${safeFilename(title)}${seasonTag}.m3u`;
}
/** Fail closed rather than silently exporting a different movie or an incomplete series. */
export function validateQuickPlaylist(result, {type,id,season=''}) {
  if (!result || !Array.isArray(result.entries) || !result.entries.length) {
    throw new Error('لم يتمكن السيرفر من استخراج روابط المحتوى المحدد');
  }
  if (result.truncated) throw new Error('القائمة تجاوزت الحد الآمن (3000 حلقة). صدّر المواسم منفصلة حتى لا ينقص الملف أي حلقات.');
  if (result.entries.some(x => String(x.parentId)!==String(id))) {
    throw new Error('استجابة التصدير تضمنت محتوى مختلفًا عن العنصر المحدد');
  }
  if(type==='movie' && result.entries.length!==1) throw new Error('تصدير الفيلم أعاد عددًا غير متوقع من الروابط');
  if (type==='series' && season && result.entries.some(x => String(x.group||'').split('Season ')[1]!==String(season))) {
    throw new Error('استجابة التصدير تضمنت حلقات من موسم آخر');
  }
  return result.entries;
}
