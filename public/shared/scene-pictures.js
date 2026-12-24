// The pictures that the scenes of the themes draw: where the page has them, and how they become something a worker can use.
export const large=u=>/^https:\/\/image\.tmdb\.org\/t\/p\/w(?:92|154|185|300|342|500)\//.test(u)?u.replace(/\/w\d+\//,'/w780/'):u;
const fetchPicture=u=>new Promise((ok,no)=>{const i=new Image();i.crossOrigin='anonymous';i.referrerPolicy='no-referrer';i.decoding='async';i.onload=()=>ok(i);i.onerror=no;i.src=u;});
export const best=u=>large(u)===u?fetchPicture(u):fetchPicture(large(u)).catch(()=>fetchPicture(u));
export const bitmapOf=(i,most)=>createImageBitmap(i,{resizeWidth:Math.min(most,i.naturalWidth),resizeQuality:'high',colorSpaceConversion:'none',premultiplyAlpha:'none'});
/** The picture on top of a page's own scene. */
export const layer=host=>{const l=[...(host?.querySelectorAll('.scene-layer')||[])].at(-1);return l?.querySelector('.scene-wide:not(.scene-soft)')||l?.querySelector('.scene-card img')||l?.querySelector('img');};
