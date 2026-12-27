/** "This data is wrong": shows the works a title could be, and pins the one the person picks. */
export function openWorkMatch({item,type,profile,request,makeUrl,escape:e,label,safeImage,icon,toast,onDone,onManual,corrected=false}){
  const own=String((item.originalWork||item).name||''),dialog=document.createElement('dialog');
  dialog.className='work-match';dialog.setAttribute('aria-labelledby','workMatchTitle');
  dialog.innerHTML=`<form method="dialog"><header><div><h2 id="workMatchTitle">${e(label('اختيار العمل الصحيح'))}</h2><p>${e(label('الاسم في الاشتراك'))}: <bdi>${e(own)}</bdi></p></div><button type="button" class="icon-btn" data-match="close" aria-label="${e(label('إغلاق'))}">×</button></header>
    ${corrected?`<p class="work-match-note">${e(label('لديك تصحيح يدوي لهذا العمل. سيحل اختيارك هنا محله.'))}</p>`:''}
    <div class="work-match-find"><input type="search" maxlength="150" autocomplete="off" aria-label="${e(label('البحث باسم آخر'))}" placeholder="${e(label('البحث باسم آخر'))}"><button type="submit" class="btn btn-secondary">${e(label('بحث'))}</button></div>
    <div class="work-match-list" role="radiogroup" aria-label="${e(label('اختيار العمل الصحيح'))}"></div><p class="work-match-state" role="status"></p>
    <footer><button type="button" class="btn btn-primary" data-match="pin" disabled>${e(label('تثبيت الاختيار'))}</button><button type="button" class="btn btn-secondary" data-match="nothing">${e(label('غير موجود، إخفاء البيانات'))}</button><button type="button" class="btn btn-ghost" data-match="auto">${e(label('ترك التحديد للتطبيق'))}</button><button type="button" class="btn btn-ghost" data-match="manual">${e(label('كتابة البيانات يدويا'))}</button></footer></form>`;
  document.body.append(dialog);
  const $=s=>dialog.querySelector(s),list=$('.work-match-list'),state=$('.work-match-state'),find=$('input[type=search]'),pin=$('[data-match=pin]');
  let options=[],turn=0,saving=false;
  const picked=()=>options[Number(list.querySelector('input:checked')?.value??-1)];
  const same=(w,now)=>now&&(w.imdb&&w.imdb===now.imdb||w.tmdb&&w.tmdb===now.tmdb||w.elcinema&&w.elcinema===now.elcinema);
  async function search(q=''){
    const mine=++turn;pin.disabled=true;list.replaceChildren();state.textContent=label('جار البحث عن الأعمال…');
    try{
      const data=await request(makeUrl('/api/library/match',{profile,type,id:item.id,q}));if(mine!==turn||!dialog.isConnected)return;
      options=(data.options||[]).filter(w=>w.imdb||w.tmdb||w.elcinema);
      list.innerHTML=options.map((w,i)=>`<label class="work-match-row"><input type="radio" name="work" value="${i}" ${same(w,data.current)?'checked':''}><span class="work-match-art">${icon(type==='movie'?'film':'series')}${safeImage(w.poster)?`<img src="${e(safeImage(w.poster))}" alt="" loading="lazy" referrerpolicy="no-referrer">`:''}</span><span class="work-match-name"><strong dir="auto">${e(w.title)}</strong><small dir="ltr">${e([w.year,w.tmdb?'TMDb':w.imdb?'IMDb':'elCinema'].filter(Boolean).join(' '))}</small></span></label>`).join('');
      for(const img of list.querySelectorAll('img'))img.onerror=()=>img.remove();
      state.textContent=options.length?'':label('لا نتائج. جرب الاسم الأصلي أو اسما آخر.');pin.disabled=!picked();
    }catch(error){if(mine===turn)state.textContent=error.message;}
  }
  async function save(pick){
    if(saving||!pick)return;saving=true;const buttons=[...dialog.querySelectorAll('button')].filter(b=>!b.disabled);buttons.forEach(b=>b.disabled=true);state.textContent=label('جار الحفظ…');
    try{
      await request('/api/library/match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile,type,id:String(item.id),pick})});
      await onDone();dialog.close();toast(label(pick==='nothing'?'أخفيت البيانات':pick==='auto'?'أعاد التطبيق تحديد العمل':'ثبت اختيارك'));
    }catch(error){state.textContent=error.message;buttons.forEach(b=>b.disabled=false);}
    finally{saving=false;}
  }
  $('form').addEventListener('submit',ev=>{ev.preventDefault();search(find.value.trim());});
  list.addEventListener('change',()=>{pin.disabled=!picked();});
  dialog.addEventListener('click',ev=>{
    const action=ev.target.closest('[data-match]')?.dataset.match;
    if(action==='close'||ev.target===dialog)dialog.close();
    else if(action==='manual'){dialog.close();onManual();}
    else if(action==='pin'){const w=picked();if(w)save({title:w.title,year:w.year,imdb:w.imdb,tmdb:w.tmdb,elcinema:w.elcinema});}
    else if(action)save(action);
  });
  dialog.addEventListener('cancel',ev=>{if(saving)ev.preventDefault();});
  dialog.addEventListener('close',()=>{turn++;dialog.remove();});
  dialog.showModal();find.focus();search();
}
