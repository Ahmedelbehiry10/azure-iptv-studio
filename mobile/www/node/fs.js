/* The few words of Node that the parts of the Windows app speak, on the phone: what they keep goes into the browser's own store. */
const base=new Promise((ok,no)=>{const q=indexedDB.open('infinity-known',1);q.onupgradeneeded=()=>q.result.createObjectStore('files');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});
const run=async(mode,go)=>{const d=await base;return new Promise((ok,no)=>{const t=d.transaction('files',mode),q=go(t.objectStore('files'));t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>no(t.error);});};
export const readFile=async name=>{const text=await run('readonly',s=>s.get(name));if(text===undefined)throw Object.assign(Error('ENOENT'),{code:'ENOENT'});return text;};
export const writeFile=(name,text)=>run('readwrite',s=>s.put(String(text),name));
export const rename=async(from,to)=>{const text=await readFile(from);await run('readwrite',s=>{s.put(text,to);s.delete(from);});};
