/* A link of a film, a show, an episode or a channel. It holds the name of the work only: nothing of the subscription goes with it,
 * and whoever opens it finds the work in a library of their own. */
const text64=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,''),from64=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0)));
const KINDS={movie:'m',series:'s',live:'c'};
export const pack=({type,name,year,season,episode})=>text64(JSON.stringify([1,KINDS[type],String(name).slice(0,120),Number(year)||0,...(episode?[Number(season)||1,Number(episode)||0]:[])]));
/** What a link asks for, in whatever text it came. */
export function unpack(text){
 const m=/(?:\/w#|[?&]w=)([\w-]{8,900})/.exec(String(text||''));if(!m)return null;
 try{const [v,k,name,y,s,e]=JSON.parse(from64(m[1])),type=Object.keys(KINDS).find(x=>KINDS[x]===k),n=x=>Number.isInteger(x)&&x>0&&x<10000?x:0;if(v!==1||!type||typeof name!=='string'||!name.trim())return null;return {type,name:name.trim().slice(0,120),year:n(y),season:n(s),episode:n(e)};}catch{return null;}
}
/** On the person's own server of the watch party the link has a page. Without one it opens the app itself. */
export const linkOf=(what,server)=>{const code=pack(what);return /^https:\/\/[^/?#]+$/.test(server||'')?`${server}/w#${code}`:`infinity-studio://open?link=${encodeURIComponent('?w='+code)}`;};
