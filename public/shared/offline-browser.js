export function offlineBrowser({request,escape:e,label,icon,showPicker,closePicker,notify,reload}){
  let folders=[],folder='',kind='',trail=[],cloudRows=[],next='',revision=0,pendingAuth=false,importing=new Set();
  const transfers=new Map();
  const types={video:'فيديو',movie:'فيلم',series:'مسلسل',personal:'فيديو شخصي'};
  const txt=s=>e(label(s));
  const options=(rows,selected)=>rows.map(([id,title])=>`<option value="${e(id)}" ${id===selected?'selected':''}>${e(title)}</option>`).join('');
  const post=(path,data)=>request(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const btn=(action,title,extra='')=>`<button type="button" class="btn btn-secondary" data-offline="${action}" ${extra}>${txt(title)}</button>`;
  const folderOptions=(current,all)=>options([['',label(all?'كل المجلدات':'بدون مجلد')],...folders.map(f=>[f.id,f.name])],current);
  const kinds=(current,all)=>options([...(all?[['',label('كل التصنيفات')]]:[]),...Object.entries(types).map(([k,v])=>[k,label(v)])],current);
  async function load(){folders=await request('/api/offline/folders');}
  function toolbar(){return `<div class="offline-actions">${[['files','إضافة ملفات'],['folder','ربط مجلد']].map(([k,v])=>`<button class="btn btn-secondary" type="button" data-action="offline-pick" data-kind="${k}">${icon('plus')} ${txt(v)}</button>`).join('')}${btn('drive','Google Drive')}${btn('folder','إنشاء مجلد')}<button type="button" class="btn btn-ghost" data-action="offline-refresh">${icon('refresh')} ${txt('تحديث')}</button></div><div class="offline-filters"><label>${txt('المجلد')}<select id="offlineFolder">${folderOptions(folder,true)}</select></label><label>${txt('التصنيف')}<select id="offlineKind">${kinds(kind,true)}</select></label><label>${txt('بحث')}<input id="offlineQuery" type="search" autocomplete="off"></label></div>`;}
  function matches(r){return (!folder||folder===r.folder)&&(!kind||kind===r.kind);}
  function card(row){
    const id=e(row.id),name=e(row.name),tone=[...row.name].reduce((n,c)=>(n+c.codePointAt(0))%6,0),group=folders.find(f=>f.id===row.folder);
    return `<article class="offline-card"><button type="button" class="offline-cover tone-${tone}" data-action="offline-play" data-id="${id}" aria-label="${txt('تشغيل')} · ${name}">${row.available?`<img class="offline-still" src="/api/offline/${id}/poster" loading="lazy" decoding="async" alt="">`: ''}<span class="offline-format" dir="ltr">${e(row.extension.toUpperCase())}</span><b dir="auto">${name}</b><i>${icon('play')}</i></button><div class="offline-caption"><strong dir="auto">${name}</strong><small>${txt(types[row.kind]||types.video)} · ${group?e(group.name):txt('بدون مجلد')}</small><small>${txt(row.source==='drive'?(row.available?'Google Drive · محفوظ على الجهاز':'Google Drive'):'متاح على الجهاز')}</small><div class="offline-card-actions">${row.available?btn('upload','رفع إلى Google Drive',`data-id="${id}"`):''}${btn('organize','تنظيم',`data-id="${id}"`)}${btn('remove','إزالة',`data-id="${id}"`)}${row.source==='drive'&&!row.available?`<button class="btn btn-secondary" data-action="offline-keep" data-id="${id}">${txt('حفظ على الجهاز')}</button>`:''}</div></div></article>`;
  }
  async function openDrive(){
    const state=await request('/api/drive/status');
    if(state.connected){trail=[{id:'root',name:'Google Drive'}];return browse();}
    showPicker('Google Drive',`<p>${txt('سجّل الدخول بحساب Google لتصفح الفيديوهات وحفظ نسخة للمشاهدة دون إنترنت.')}</p>${btn('connect','تسجيل الدخول بحساب Google')}`);
  }
  function cloudView(){
    const list=cloudRows.map((f,i)=>`<li><span>${icon(f.folder?'list':'film')}</span><strong dir="auto">${e(f.name)}</strong>${f.folder?btn('cloud-folder','فتح',`data-row="${i}"`):btn('cloud-save',importing.has(f.id)?'جارٍ الحفظ':'حفظ على الجهاز',`data-row="${i}" ${importing.has(f.id)?'disabled':''}`)}</li>`).join('');
    showPicker('Google Drive',`<div class="cloud-path">${trail.map((t,i)=>`<button type="button" data-offline="crumb" data-row="${i}">${e(t.name)}</button>`).join(' / ')}</div><ul class="cloud-files">${list||`<li>${txt('هذا المجلد فارغ')}</li>`}</ul>${next?btn('cloud-more','عرض المزيد'):''}<footer>${btn('disconnect','فصل الحساب')}</footer>`);
  }
  async function browse(more=false){
    const rev=++revision,where=trail.at(-1);showPicker('Google Drive',`<p role="status">${txt('جاري التحميل…')}</p>`);
    const data=await request('/api/drive/files?'+new URLSearchParams({parent:where.id,page:more?next:''}));if(rev!==revision||!document.querySelector('#libraryPicker').open)return;
    cloudRows=more?[...cloudRows,...data.rows]:data.rows;next=data.next;cloudView();
  }
  async function click(action,node,rows){
    const id=node.dataset.id,r=rows.find(x=>x.id===id);
    if(action==='drive')return openDrive();
    if(action==='upload'&&r){const state=await request('/api/drive/status');return showPicker('رفع إلى Google Drive',`<h3 dir="auto">${e(r.name)}</h3><p>${txt('سيُحفظ الفيديو في مجلد Azure IPTV Studio داخل حسابك.')}</p>${btn('upload-start',state.upload?'بدء الرفع':'السماح بالرفع والمتابعة',`data-id="${e(id)}" data-consent="${!state.upload}"`)}`);}
    if(action==='upload-cancel'){await request('/api/drive/upload/'+node.dataset.job,{method:'DELETE'});return;}
    if(action==='upload-start'&&r){
      node.disabled=true;
      try{if(node.dataset.consent==='true'){if(!window.novaDesktop?.driveConnect)throw Error(label('افتح نسخة ويندوز لإدارة الملفات'));pendingAuth=true;try{await window.novaDesktop.driveConnect(true);}finally{pendingAuth=false;}}
      const job=await post('/api/drive/upload',{id});showPicker('رفع إلى Google Drive',`<p dir="auto">${e(r.name)}</p><progress id="driveTransfer" data-job="${e(job.id)}" max="100" value="0"></progress> <output id="drivePercent" dir="ltr">0%</output>${btn('upload-cancel','إلغاء',`data-job="${e(job.id)}"`)}`);
      if(transfers.has(job.id))return;transfers.set(job.id,true);
      try{while(true){const st=await request('/api/drive/upload/'+job.id),el=document.querySelector('#driveTransfer');const active=el?.dataset.job===job.id&&document.querySelector('#libraryPicker').open;
       if(active){const value=st.total?Math.floor(100*st.bytes/st.total):0;el.value=value;document.querySelector('#drivePercent').textContent=value+'%';}
       if(st.state!=='uploading'){const message=st.state==='done'?label(st.existing?'النسخة موجودة في Google Drive':'اكتمل الرفع إلى Google Drive'):st.message||label('أُلغي الرفع');if(active)showPicker('Google Drive',`<p role="status">${e(message)}</p>`);else notify(message+' · '+r.name);break;}await new Promise(done=>setTimeout(done,500));}
      }finally{transfers.delete(job.id);}
      }finally{node.disabled=false;}return;
    }
    if(action==='folder')return showPicker('إنشاء مجلد',`<label class="organize-field">${txt('اسم المجلد')}<input id="newFolderName" maxlength="80" autofocus></label>${btn('save-folder','إنشاء مجلد')}`);
    if(action==='save-folder'){const name=document.querySelector('#newFolderName').value.trim();if(!name)return;await post('/api/offline/manage',{action:'folder',name});await reload();closePicker();return;}
    if(action==='organize'&&r)return showPicker('تنظيم',`<label class="organize-field">${txt('اسم الفيديو')}<input id="targetName" maxlength="200" value="${e(r.name)}"></label><label class="organize-field">${txt('المجلد')}<select id="targetFolder">${folderOptions(r.folder,false)}</select></label><label class="organize-field">${txt('التصنيف')}<select id="targetKind">${kinds(r.kind,false)}</select></label>${btn('save-item','حفظ',`data-id="${e(id)}"`)}`);
    if(action==='save-item'){await post('/api/offline/manage',{action:'organize',id,name:document.querySelector('#targetName').value,folder:document.querySelector('#targetFolder').value,kind:document.querySelector('#targetKind').value});await reload();closePicker();return;}
    if(action==='remove'&&r)return showPicker('إزالة من المكتبة',`<p dir="auto">${e(r.name)}</p><p>${txt('سيبقى الملف الأصلي في مكانه.')}</p>${btn('remove-confirm','إزالة من المكتبة',`data-id="${e(id)}"`)}`);
    if(action==='remove-confirm'){await post('/api/offline/manage',{action:'remove',id});await reload();closePicker();return;}
    if(action==='connect'){
      if(!window.novaDesktop?.driveConnect)throw Error(label('افتح نسخة ويندوز لإدارة الملفات'));pendingAuth=true;
      showPicker('Google Drive',`<p role="status">${txt('أكمل تسجيل الدخول في المتصفح ثم ارجع للتطبيق.')}</p>`);
      try{await window.novaDesktop.driveConnect();if(document.querySelector('#libraryPicker').open)return await openDrive();}finally{pendingAuth=false;}
    }
    if(action==='cloud-folder'){const f=cloudRows[Number(node.dataset.row)];trail.push({id:f.id,name:f.name});return browse();}
    if(action==='crumb'){trail=trail.slice(0,Number(node.dataset.row)+1);return browse();}
    if(action==='cloud-more')return browse(true);
    if(action==='cloud-save'){
      const f=cloudRows[Number(node.dataset.row)];if(importing.has(f.id))return;importing.add(f.id);cloudView();
      try{await post('/api/drive/save',{id:f.id});notify(label('محفوظ على الجهاز')+' · '+f.name);await reload();}finally{importing.delete(f.id);if(document.querySelector('#libraryPicker').open)cloudView();}
    }
    if(action==='disconnect'){await window.novaDesktop.driveDisconnect();return openDrive();}
  }
  document.addEventListener('load',ev=>{const im=ev.target;if(im.matches?.('.offline-still')&&im.naturalWidth)im.classList.add('ready');},true);
  function setFilter(el){if(el.id==='offlineKind')kind=el.value;if(el.id==='offlineFolder')folder=el.value;}
  function closed(){revision++;if(pendingAuth)window.novaDesktop?.driveCancel?.();}
  return {load,toolbar,matches,card,click,setFilter,closed};
}
