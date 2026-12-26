/* Small parts that every screen is made of. */
const P={
 home:'<path d="M5 12h14M13 6l6 6-6 6"/>',play:'<path class="fill" d="M7 4.2v15.6a.8.8 0 0 0 1.2.7l12.4-7.8a.8.8 0 0 0 0-1.4L8.2 3.5A.8.8 0 0 0 7 4.2z"/>',pause:'<path class="fill" d="M6 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM15 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/>',
 back:'<path d="M4 12a8 8 0 1 0 2.6-5.9L4 8.5M4 4v4.5h4.5"/><text x="12" y="15">10</text>',next:'<path d="M20 12a8 8 0 1 1-2.6-5.9L20 8.5M20 4v4.5h-4.5"/><text x="12" y="15">10</text>',
 mic:'<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4"/>',image:'<rect x="4" y="5" width="16" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M5 17l4.500-4 3 2.500 3.500-3.500 3.500 3.500"/>',smile:'<circle cx="12" cy="12" r="8.500"/><path d="M8.500 14a4.200 4.200 0 0 0 7 0M9 9.800v.2M15 9.800v.2"/>',bin:'<path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.300 10.500v5.500M13.700 10.500v5.500"/>',
 send:'<path d="M12 19V5M6 11l6-6 6 6"/>',full:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',gear:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',close:'<path d="M6 6l12 12M18 6L6 18"/>',heart:'<path d="M12 20S4 15 4 9.500A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.500C20 15 12 20 12 20z"/>',
 scan:'<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M4 12h16"/>',link:'<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>',seat:'<path d="M7 12V7a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v5M4 12a2 2 0 0 1 4 0v3h8v-3a2 2 0 0 1 4 0v6H4zM7 18v2M17 18v2"/>',time:'<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>',me:'<circle cx="12" cy="8.500" r="3.500"/><path d="M5 20c.8-4 3.600-5.500 7-5.500s6.200 1.500 7 5.500"/>',
 turn:'<rect x="3" y="10" width="18" height="10" rx="2.200"/><path d="M7 6.500c3-2.600 7-2.600 10 0M17.300 3.300v3.400h-3.400"/>',
 house:'<path d="M4 11.500 12 4.500l8 7M6 10v9.500h4.500V15h3v4.500H18V10"/>',reel:'<rect x="4" y="5" width="16" height="14" rx="2.500"/><path d="M8.500 5v14M15.500 5v14M4 9.700h4.500M4 14.300h4.500M15.500 9.700H20M15.500 14.300H20"/>',shows:'<rect x="4" y="9" width="16" height="11" rx="2.500"/><path d="M6.500 6h11M9 3.300h6"/><path class="fill" d="M10.500 12v5l4-2.500z"/>',tv:'<rect x="3.500" y="7" width="17" height="11.500" rx="2.500"/><path d="M8.500 3.500 12 7l3.500-3.500M9 21h6"/>',
 find:'<circle cx="10.800" cy="10.800" r="6.300"/><path d="M15.500 15.500 20 20"/>',info:'<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5.200M12 7.800v.2"/>',list:'<path d="M4 7h16M4 12h16M4 17h10"/>',sort:'<path d="M8 5v14M8 19l-3-3M8 19l3-3M16 19V5M16 5l-3 3M16 5l3 3"/>',check:'<path d="M5 12.500 10 17.500 19.500 7"/>',again:'<path d="M5 12a7 7 0 1 0 2.300-5.200L5 9M5 4.500V9h4.500"/>',copies:'<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 8V6.500A2.500 2.500 0 0 0 13.500 4h-7A2.500 2.500 0 0 0 4 6.500v7A2.500 2.500 0 0 0 6.500 16H8"/>',
 small:'<rect x="3.500" y="5" width="17" height="14" rx="2.500"/><rect class="fill" x="11" y="11.500" width="7" height="5" rx="1"/>',up:'<path d="M6 15l6-6 6 6"/>',down:'<path d="M6 9l6 6 6-6"/>',light:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',sound:'<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>'};
export const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
export const TINT=['#f0cf95','#7fb8f0','#f0a0b8','#9fd6a0','#c3a6f0','#f2a873'],tint=a=>TINT[a]||'#f6efe2';
export const letter=name=>Array.from(String(name||'').trim())[0]?.toUpperCase()||'؟';
/** Makes an element. Words of other people only ever come in as text. */
export function el(tag,cls='',text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
export function button(cls,label,name,go){const b=el('button',cls);b.type='button';if(name)b.innerHTML=icon(name);if(name)b.setAttribute('aria-label',label);else b.textContent=label;b.onclick=go;return b;}
export const round=(name,label,go,cls='g')=>button('round '+cls,label,name,go);
export function face(who,cls=''){const f=el('span','face '+cls,letter(who.name??who.letter));f.style.setProperty('--c',tint(who.avatar));return f;}
export function chair(k){const c=TINT[k];return `<svg viewBox="0 0 48 52" aria-hidden="true"><defs><linearGradient id="b${k}" x2="0" y2="1"><stop stop-color="${c}"/><stop offset="1" stop-color="color-mix(in srgb,${c} 38%,#140a06)"/></linearGradient><linearGradient id="a${k}" x2="0" y2="1"><stop stop-color="color-mix(in srgb,${c} 80%,#fff)"/><stop offset="1" stop-color="color-mix(in srgb,${c} 45%,#140a06)"/></linearGradient></defs><path d="M10 34V13C10 6 14 3 24 3s14 3 14 10v21z" fill="url(#b${k})"/><path d="M14 31V14c0-5 3-7 10-7s10 2 10 7v17z" fill="#fff" opacity=".1"/><path d="M8 31h32v9c0 3-2 4-5 4H13c-3 0-5-1-5-4z" fill="url(#a${k})"/><rect x="3" y="23" width="8" height="21" rx="4" fill="url(#b${k})"/><rect x="37" y="23" width="8" height="21" rx="4" fill="url(#b${k})"/><path d="M12 44h4v6h-4zM32 44h4v6h-4z" fill="#0c0806"/></svg>`;}
export function seats(picked,go){
 const box=el('div','seats');box.setAttribute('role','radiogroup');box.setAttribute('aria-label','كرسيك');
 TINT.forEach((c,k)=>{const b=el('button');b.type='button';b.setAttribute('role','radio');b.setAttribute('aria-label',`كرسي ${k+1}`);b.setAttribute('aria-checked',String(k===picked));b.style.setProperty('--c',c);b.innerHTML=chair(k);b.onclick=()=>{for(const x of box.children)x.setAttribute('aria-checked',String(x===b));go(k);};box.append(b);});return box;
}
/** A few choices beside each other, one of them chosen. */
export function choice(title,rows,now,go){
 const g=el('div','choice'),line=el('div');g.append(el('span','',title),line);line.setAttribute('role','radiogroup');line.setAttribute('aria-label',title);
 for(const [v,t] of rows){const b=button('',t,'',()=>{for(const x of line.children)x.setAttribute('aria-checked',String(x===b));go(v);});b.setAttribute('role','radio');b.setAttribute('aria-checked',String(v===now));line.append(b);}return g;
}
const tops=document.querySelector('#tops'),noteBox=document.querySelector('#note');let hush,shutting=null;
export function note(text){clearTimeout(hush);noteBox.textContent=text||'';noteBox.hidden=!text;if(text)hush=setTimeout(()=>{noteBox.hidden=true;},4200);}
/** A sheet of glass from the bottom. Only one is open. `kept` is an element that goes on living after the sheet is shut. */
export function sheet(title,fill){
 closeSheet();const back=el('div','back'),box=el('div','sheet g'),before=document.activeElement;box.setAttribute('role','dialog');box.setAttribute('aria-label',title);box.tabIndex=-1;
 const h=el('header');h.append(el('h2','',title),round('close','إغلاق',()=>closeSheet(),''));box.append(h);fill(box);back.append(box);tops.append(back);back.onclick=e=>{if(e.target===back)closeSheet();};
 // A finger pulls it down.
 let from=null;h.onpointerdown=e=>{if(!e.target.closest('button')){from=e.clientY;h.setPointerCapture(e.pointerId);}};h.onpointermove=e=>{if(from!==null)box.style.translate=`0 ${Math.max(0,e.clientY-from)}px`;};h.onpointerup=h.onpointercancel=e=>{if(from!==null&&e.clientY-from>90)closeSheet();else box.style.translate='';from=null;};
 requestAnimationFrame(()=>back.classList.add('is-on'));box.focus({preventScroll:true});shutting=()=>{shutting=null;back.classList.remove('is-on');for(const k of box.querySelectorAll('[data-kept]'))k.remove();setTimeout(()=>back.remove(),320);if(before?.isConnected)before.focus({preventScroll:true});};return box;
}
export function closeSheet(){if(!shutting)return false;shutting();return true;}
