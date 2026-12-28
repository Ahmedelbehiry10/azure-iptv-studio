/* The eight colours of the phone and the tablet. Each is worn by night and by day; the colours themselves stand in tones.css. */
export const TONES=[['gold','ذهبي'],['coral','مرجاني'],['mint','نعناعي'],['sky','سماوي'],['ruby','ياقوتي'],['pistachio','فستقي'],['turquoise','فيروزي'],['violet','بنفسجي']];
export const MODES=[['day','نهاري'],['night','ليلي'],['auto','تلقائي']];
export const toned=look=>look==='gold'||look==='day';
const known=t=>TONES.some(x=>x[0]===t)?t:'gold';
/** What is worn now, from what was chosen. `dark` is what the phone itself wears. Any other look stays as it is. */
export function settle(pref,dark){
 pref.tone=known(pref.tone);if(!MODES.some(m=>m[0]===pref.mode))pref.mode=pref.look==='day'?'day':'night';
 if(toned(pref.look))pref.look=(pref.mode==='auto'?dark:pref.mode==='night')?'gold':'day';return pref;
}
let drawn=null;const held=new Map();
/** The name of the app in the colour that is worn. */
export async function logoOf(accent,text){
 const key=accent+text;if(!held.has(key)){const s=await(drawn||=fetch('logo.svg').then(r=>r.text()).catch(()=>''));if(!s)return '';held.set(key,'data:image/svg+xml,'+encodeURIComponent(s.replaceAll('#e6bf72',accent).replaceAll('#fdf7ea',text).replaceAll('#cdbf9f',text)));}
 return held.get(key);
}
