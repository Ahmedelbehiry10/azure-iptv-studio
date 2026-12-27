// Backup and restore in the settings: one locked file with everything, and the way back from it.
const MIN=8;
export function backupSettings({escape:e,icon,text,number}){
  const app=()=>window.novaDesktop?.backup,box=()=>document.querySelector('#azureBackup .backup-body');
  let mode='',home='',name='',summary=null,secret='',busy='',note=null,part=0;
  const WHY={short:text('يجب ألا تقل كلمة المرور عن 8 أحرف.','The password needs 8 characters or more.'),password:text('كلمة المرور غير صحيحة.','Wrong password.'),format:text('هذا ليس ملف نسخة احتياطية من Infinity.','This is not an Infinity backup.'),damaged:text('الملف تالف أو ناقص. إعداداتك الحالية كما هي.','The file is damaged or incomplete. Your present settings are unchanged.'),newer:text('أنشئ الملف بإصدار أحدث. حدث التطبيق أولا.','The file is from a newer version. Update the app first.'),space:text('لا توجد مساحة كافية على القرص.','There is not enough room on the disk.'),missing:text('الملف غير موجود.','The file is gone.'),busy:text('توجد عملية جارية.','Something is still running.')};
  const size=n=>n>1e9?number(Math.round(n/1e8)/10)+' GB':number(Math.max(1,Math.round(n/1e6)))+' MB';
  const field=(id,title)=>`<label>${e(title)}<input id="${id}" type="password" dir="ltr" autocomplete="new-password" maxlength="200"></label>`;
  const tick=(id,title,about)=>`<label class="setting-row"><span class="setting-copy"><strong>${e(title)}</strong><small>${e(about)}</small></span><input class="studio-switch" type="checkbox" id="${id}" checked></label>`;
  const button=(act,title,kind='btn-secondary')=>`<button type="button" class="btn ${kind}" data-backup="${act}">${e(title)}</button>`;
  const section=()=>`<section class="studio-section" id="azureBackup"><div class="studio-section-head"><span class="studio-section-icon">${icon('shield')}</span><div><h2>${e(text('النسخ الاحتياطي والاستعادة','Backup and restore'))}</h2><p>${e(text('ملف واحد بكلمة مرور، تستعيد به كل شيء هنا أو على جهاز آخر.','One file with a password, to bring everything back here or on another computer.'))}</p></div></div><div class="backup-body"></div></section>`;
  function paint(){
    const host=box();if(!host)return;let html='';
    if(!app())html=`<p>${e(text('متاح من تطبيق ويندوز.','Available in the Windows app.'))}</p>`;
    else if(busy)html=`<p role="status">${e(busy)}</p><progress max="1" value="${part}" aria-label="${e(busy)}"></progress><div class="studio-tools">${button('cancel',text('إلغاء','Cancel'),'btn-ghost')}</div>`;
    else if(mode==='save')html=`${tick('backupSubs',text('الاشتراكات والفهرسة','Subscriptions and index'),text('مع المفضلة والقوائم وسجل المشاهدة.','With favourites, lists and watch history.'))}${tick('backupKeys',text('المفاتيح','Keys'),'Gemini Claude OpenAI TMDb OMDb')}
      <div class="settings-fields">${field('backupPass',text('كلمة مرور للملف','Password for the file'))}${field('backupAgain',text('اكتبها مجددا','Type it again'))}</div>
      <p class="backup-warn">${e(text('من يملك الملف وكلمة المرور يمكنه استخدام اشتراكك ومفاتيحك على حسابك. وإذا نسيت الكلمة، فلن يفتح الملف.','Whoever has the file and the password can use your subscription and keys, at your cost. If you forget the password, the file cannot be opened.'))}</p>
      <div class="studio-tools">${button('do-save',text('حفظ الملف','Save the file'),'btn-primary')}${button('back',text('رجوع','Back'),'btn-ghost')}</div>`;
    else if(mode==='open')html=`<p>${e(text('الملف: ','File: '))}<bdi>${e(name)}</bdi></p><div class="settings-fields">${field('backupPass',text('كلمة مرور الملف','Password of the file'))}</div><div class="studio-tools">${button('do-look',text('فتح','Open'),'btn-primary')}${button('back',text('رجوع','Back'),'btn-ghost')}</div>`;
    else if(mode==='confirm'){
      const has=[summary.subscriptions?.length?text('الاشتراكات: ','Subscriptions: ')+summary.subscriptions.join('، '):'',summary.keys?.length?text('المفاتيح: ','Keys: ')+summary.keys.join(' '):'',summary.index?text('فهرسة المكتبة وسجل المشاهدة','Library index and watch history'):'',text('الإعدادات','Settings')].filter(Boolean);
      html=`<p>${e(text('نسخة يوم ','Copy of '))}${e(new Date(summary.at).toLocaleDateString(document.documentElement.lang||'ar',{dateStyle:'long'}))}</p><ul class="backup-list">${has.map(x=>`<li>${e(x)}</li>`).join('')}</ul>
      <p class="backup-warn">${e(summary.subscriptions?.length?text('ستحل هذه البيانات محل الموجود الآن، وستحذف الاشتراكات الحالية. سيعاد تشغيل التطبيق تلقائيا.','These take the place of what is here now, and the present subscriptions are removed. The app closes and opens by itself.'):text('ستحل هذه البيانات محل الموجود الآن. سيعاد تشغيل التطبيق تلقائيا.','These take the place of what is here now. The app closes and opens by itself.'))}</p><div class="studio-tools">${button('do-restore',text('استعادة','Restore'),'btn-primary')}${button('back',text('إلغاء','Cancel'),'btn-ghost')}</div>`;
    }else html=`${home?`<p>${e(text('كل بياناتك ومفاتيحك والفهرسة محفوظة هنا، ويقرؤها أي إصدار جديد من التطبيق تلقائيا: ','Your data, keys and index are kept here, and every new version of the app reads them by itself: '))}<bdi dir="ltr">${e(home)}</bdi></p>`:''}<p>${e(text('لا يحفظ دخول ChatGPT في الملف، ويمكنك تسجيله مجددا بضغطة.','The ChatGPT sign-in is not in the file. You sign in again with one press.'))}</p><div class="studio-tools">${button('save',text('نسخة احتياطية','Back up'))}${button('pick',text('استعادة من ملف','Restore from a file'),'btn-ghost')}${home?button('show',text('فتح المجلد','Open the folder'),'btn-ghost'):''}</div>`;
    host.innerHTML=html+`<p class="backup-note${note?note.good?' is-good':' is-bad':''}" role="status">${e(note?.message||'')}</p>`;
  }
  const fail=r=>{note=r.reason==='cancelled'?null:{message:WHY[r.reason]||text('تعذر ذلك. أعد المحاولة.','That did not work. Try again.')};};
  const first=()=>box()?.querySelector('input,button')?.focus({preventScroll:true});
  async function act(name_){
    note=null;const value=id=>document.getElementById(id)?.value||'';
    if(name_==='cancel'||name_==='show')return void app()(name_);
    if(name_==='back'){mode='';secret='';summary=null;paint();return first();}
    if(name_==='save'){mode='save';paint();return first();}
    if(name_==='pick'){const r=await app()('pick');if(r.ok){name=r.name;mode='open';}else fail(r);paint();return first();}
    if(name_==='do-save'){
      const password=value('backupPass'),data={password,subscriptions:document.getElementById('backupSubs').checked,keys:document.getElementById('backupKeys').checked};
      const say=message=>{const p=box().querySelector('.backup-note');p.textContent=message;p.className='backup-note is-bad';};
      if(password.length<MIN)return say(WHY.short);if(password!==value('backupAgain'))return say(text('الكلمتان غير متطابقتين.','The two passwords differ.'));
      part=0;busy=text('جار حفظ النسخة…','Saving the copy…');paint();const r=await app()('save',data);busy='';
      if(r.ok){mode='';note={good:true,message:text('حفظت: ','Saved: ')+r.name+' '+size(r.size)};}else{mode=r.reason==='cancelled'?'':'save';fail(r);}
      return paint();
    }
    if(name_==='do-look'){
      secret=value('backupPass');busy=text('جار فتح الملف…','Opening the file…');part=0;paint();const r=await app()('look',{password:secret});busy='';
      if(r.ok){summary=r.summary;mode='confirm';}else{secret='';fail(r);}paint();return first();
    }
    if(name_==='do-restore'){
      busy=text('جار الاستعادة…','Restoring…');part=0;paint();const r=await app()('restore',{password:secret});secret='';
      if(r.ok){busy=text('تم. سيعاد فتح التطبيق حالا.','Done. The app opens again now.');part=1;return paint();}
      busy='';mode='';fail(r);paint();
    }
  }
  document.addEventListener('click',ev=>{const b=ev.target.closest?.('[data-backup]');if(!b)return;act(b.dataset.backup).catch(()=>{busy='';fail({});paint();});});
  document.addEventListener('keydown',ev=>{if(ev.key!=='Enter'||!ev.target.matches?.('#azureBackup input[type=password]'))return;ev.preventDefault();box().querySelector('.btn-primary')?.click();});
  window.novaDesktop?.onBackupProgress?.(p=>{part=p;const bar=box()?.querySelector('progress');if(bar)bar.value=p;});
  return {section,mount(){if(!busy){mode='';summary=null;secret='';note=null;}paint();if(!home)app()?.('where').then(r=>{if(r?.dir){home=r.dir;if(!mode&&!busy)paint();}}).catch(()=>{});}};
}
