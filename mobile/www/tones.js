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

/* ---- a television: the views of Android are told the colours by name (Skin.java) ---- */
const six=c=>{const m=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(c).trim());if(!m)return null;const x=m[1].length===3?[...m[1]].map(k=>k+k).join(''):m[1];return [0,2,4].map(k=>parseInt(x.slice(k,k+2),16));};
/** `much` of the second colour in the first. */
export const mixed=(a,b,much)=>{const x=six(a),y=six(b);return '#'+x.map((v,k)=>Math.round(v+(y[k]-v)*much).toString(16).padStart(2,'0')).join('');};
const bright=c=>{const [r,g,b]=six(c).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;});return .2126*r+.7152*g+.0722*b;};
/** `v` tells a colour of tones.css by its name. */
export function skinOf(v,day){
 const bg=v('night'),field=v('field'),lift=v('lift'),text=v('text'),accent=v('accent'),fill=v('fill'),two=v('two'),clear=(c,a)=>'#'+a+c.slice(1);
 return {bg,ink:text,soft:day?v('soft'):mixed(v('soft'),text,.35),gold:accent,on:v('on'),hot:day?'#b3001b':'#ff7a7a',two,fill,
  card:day?'#ffffff':mixed(field,bg,.12),top:day?'#ffffff':mixed(lift,two,.13),card2:day?mixed(lift,'#ffffff',.18):lift,line:clear(accent,day?'3a':'30'),
  // White words on the key ask for a colour that is not made much lighter.
  lit:mixed(fill,'#ffffff',bright(v('on'))>.5?.02:.36),lit2:mixed(fill,'#000000',.1),ring:accent,glow:day?mixed(two,bg,.38):mixed(two,bg,.52),glow2:day?'#ffffff':mixed(two,bg,.66)};
}
let probe=null;
/** The colours of one of the eight, by night or by day, as tones.css has them. */
export function skin(tone,day){
 if(!probe){probe=document.createElement('i');probe.hidden=true;document.documentElement.append(probe);}
 probe.dataset.look=day?'day':'gold';probe.dataset.tone=known(tone);const css=getComputedStyle(probe);return skinOf(k=>css.getPropertyValue('--'+k).trim(),day);
}
