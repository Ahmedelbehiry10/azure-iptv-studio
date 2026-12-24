/** Draws the list of a <select> in the style of the app. The select itself stays: it keeps its value, its name and its change event.
 * Touch keeps the list of the phone, which is made for fingers. */
const MARKS={ar:'ع',en:'EN',fr:'FR',it:'IT',es:'ES'},CHOSEN='#interfaceLanguage,select[data-pop]';
let box=null,owner=null,touch=false,typed='',typedAt=0;
/** Which option comes next for a key; -1 leaves the list as it is. */
export function step(key,at,count){return key==='ArrowDown'?Math.min(count-1,at+1):key==='ArrowUp'?Math.max(0,at-1):key==='Home'?0:key==='End'?count-1:-1;}
const usable=()=>[...owner.options].filter(o=>!o.disabled);
export function closePop(back=true){if(!box)return;const old=box,select=owner;box=owner=null;select.removeAttribute('aria-expanded');select.closest('label')?.classList.remove('is-popped');old.classList.add('is-leaving');setTimeout(()=>old.remove(),140);if(back)select.focus({preventScroll:true});}
function choose(option){const select=owner;closePop();if(select.value===option.value)return;select.value=option.value;for(const name of ['input','change'])select.dispatchEvent(new Event(name,{bubbles:true}));}
function place(){
  const a=(owner.closest('label')||owner).getBoundingClientRect(),wide=Math.max(a.width,owner.id==='interfaceLanguage'?212:230),room=innerHeight-a.bottom-20,up=room<220&&a.top>room;
  box.style.width=wide+'px';box.style.maxHeight=Math.min(460,up?a.top-20:room)+'px';
  const left=document.documentElement.dir==='rtl'?a.right-wide:a.left;box.style.left=Math.max(10,Math.min(innerWidth-wide-10,left))+'px';
  if(up){box.style.bottom=innerHeight-a.top+8+'px';box.dataset.up='';}else box.style.top=a.bottom+8+'px';
}
function show(select){
  if(owner===select)return closePop();closePop(false);owner=select;const kind=select.id==='interfaceLanguage'?'language':'plain';
  box=document.createElement('div');box.className='pop-list';box.dataset.kind=kind;box.setAttribute('role','listbox');box.setAttribute('aria-label',select.getAttribute('aria-label')||'');box.tabIndex=-1;
  for(const [i,o] of usable().entries()){
    const row=document.createElement('button');row.type='button';row.setAttribute('role','option');row.setAttribute('aria-selected',String(o.selected));row.style.setProperty('--i',Math.min(i,9));
    if(kind!=='plain'){const mark=document.createElement('i');mark.textContent=MARKS[o.value]||o.value;mark.setAttribute('aria-hidden','true');row.append(mark);}
    const text=document.createElement('span');text.dir='auto';text.textContent=o.textContent;if(kind==='language')text.lang=o.value;row.append(text);
    row.insertAdjacentHTML('beforeend','<svg aria-hidden="true"><use href="#i-check"></use></svg>');row.addEventListener('click',()=>choose(o));row.addEventListener('pointermove',()=>{if(document.activeElement!==row)row.focus({preventScroll:true});});box.append(row);
  }
  // A list inside a dialog has to stand in the same layer as the dialog.
  (select.closest('dialog[open]')||document.body).append(box);select.setAttribute('aria-expanded','true');select.closest('label')?.classList.add('is-popped');place();
  const on=box.querySelector('[aria-selected=true]')||box.firstElementChild;on?.focus({preventScroll:true});on?.scrollIntoView({block:'nearest'});
}
function keys(ev){
  const rows=[...box.children],at=rows.indexOf(document.activeElement);
  if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();return closePop();}
  if(ev.key==='Tab')return closePop();
  const to=step(ev.key,at,rows.length);if(to>=0){ev.preventDefault();ev.stopPropagation();rows[to].focus();return rows[to].scrollIntoView({block:'nearest'});}
  if(ev.key.length===1&&ev.key!==' '&&!ev.ctrlKey&&!ev.metaKey){ev.stopPropagation();typed=ev.timeStamp-typedAt>800?ev.key:typed+ev.key;typedAt=ev.timeStamp;rows.find(r=>r.querySelector('span').textContent.trim().toLocaleLowerCase().startsWith(typed.toLocaleLowerCase()))?.focus();}
}
if(globalThis.document){
  document.addEventListener('pointerdown',ev=>{touch=ev.pointerType==='touch';if(box&&!box.contains(ev.target)&&!ev.target.closest('label')?.contains(owner)&&ev.target!==owner)closePop(false);},true);
  document.addEventListener('mousedown',ev=>{const label=ev.target.closest?.('.interface-language'),select=ev.target.closest?.('select')||label?.querySelector('select');if(touch||ev.button||!select?.matches(CHOSEN)||select.disabled)return;ev.preventDefault();show(select);});
  document.addEventListener('keydown',ev=>{if(box)return keys(ev);if(ev.target.matches?.(CHOSEN)&&!ev.target.disabled&&['Enter',' ','ArrowDown','ArrowUp'].includes(ev.key)){ev.preventDefault();ev.stopPropagation();show(ev.target);}},true);
  addEventListener('resize',()=>closePop(false));document.addEventListener('scroll',ev=>{if(box&&!box.contains(ev.target)&&ev.target.contains(owner))place();},true);
}
