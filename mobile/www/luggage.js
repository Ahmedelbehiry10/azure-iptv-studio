/* What this device knows of its person, packed for another one or for a safe copy, and unpacked there. Passwords are never in it: the shell carries those by itself. */
export const PARTS=['pref','me','seen','loved','follows','lists','sports','plans','nights','summon','summon-film','tongue','speaker','quality'];
const at=k=>'infinity.'+k;
export function pack(parts=PARTS,store=localStorage){const out={};for(const k of parts){const v=store.getItem(at(k));if(v!==null&&v.length<2000000)out[k]=v;}return out;}
/** `ids` tells which subscription here is the one that was called otherwise there. Only known parts are taken, and nothing that cannot be read. */
export function unpack(data,{store=localStorage,ids={},parts=PARTS}={}){
 let n=0;for(const k of parts){let v=data?.[k];if(typeof v!=='string'||v.length>2000000)continue;
  for(const [a,b] of Object.entries(ids))if(/^[0-9a-f]{12}$/.test(a)&&/^[0-9a-f]{12}$/.test(b)&&a!==b)v=v.replaceAll(a,b);
  if(!['tongue','speaker','quality'].includes(k)){let fresh;try{fresh=JSON.parse(v);}catch{continue;}if(!fresh||typeof fresh!=='object')continue;
   // What both sides know is put together: the later place in a film wins.
   let had=null;try{had=JSON.parse(store.getItem(at(k)));}catch{}
   if(k==='seen'&&had)for(const [i,s] of Object.entries(had))if(!fresh[i]||fresh[i].at<s.at)fresh[i]=s;
   if(k==='loved'&&Array.isArray(had)&&Array.isArray(fresh)){const key=r=>r.acc+':'+r.k+':'+r.i,know=new Set(fresh.map(key));fresh.push(...had.filter(r=>!know.has(key(r))));}
   if(k==='follows'&&had)fresh={...had,...fresh};
   if(k==='pref'&&had?.child)fresh.child=had.child;
   v=JSON.stringify(fresh);}
  else if(!/^[\w.-]{0,40}$/.test(v))continue;
  try{store.setItem(at(k),v);n++;}catch{}}
 return n;
}
