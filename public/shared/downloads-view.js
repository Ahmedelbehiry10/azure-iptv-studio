// The downloads page: pure functions from the task list to markup, so the page can be patched in place and tested.
const ACTIVE=['queued','downloading','paused','pausing','retrying'];
const UNFINISHED=['queued','downloading','retrying'];
const FILTERS=[['all','الكل'],['active','الجارية'],['completed','المكتملة'],['error','الفاشلة']];
const inFilter=(task,filter)=>filter==='all'||(filter==='active'?ACTIVE.includes(task.status):task.status===filter);

export function sizeText(n){
  if(!Number.isFinite(n)||n<0)return '—';
  return n<1024?Math.round(n)+' B':n<1048576?(n/1024).toFixed(1)+' KB':n<1073741824?(n/1048576).toFixed(1)+' MB':(n/1073741824).toFixed(2)+' GB';
}
// "ساعة و5 دقائق", "12 minutes": at most two parts, whole words, Latin digits.
export function leftText(seconds,lang='ar'){
  if(!Number.isFinite(seconds)||seconds<=0)return '';
  const s=Math.max(1,Math.round(seconds)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);
  const parts=h?[[h,'hour'],[m,'minute']]:m?[[m,'minute'],[m<5?Math.floor(s%60/10)*10:0,'second']]:[[s,'second']];
  const word=([n,unit])=>new Intl.NumberFormat(lang==='ar'?'ar-u-nu-latn':lang,{style:'unit',unit,unitDisplay:'long'}).format(n);
  return parts.filter(([n])=>n>0).map(word).join(lang==='ar'?' و':' ');
}
export function percentOf(task){
  if(task.status==='completed')return 100;
  return task.total?Math.min(100,Math.round(task.received/task.total*100)):Math.min(100,Math.round(task.fragmentPercent||0));
}
// Seconds left for one file. HLS has no known size, so it is judged from the share already saved.
export function leftSeconds(task){
  if(task.status!=='downloading'||!(task.speed>0))return 0;
  if(task.total)return (task.total-task.received)/task.speed;
  const p=task.fragmentPercent||0;
  return p>=3&&p<100?task.received*(100-p)/p/task.speed:0;
}
// Technical failures in words a viewer can act on. Unknown ones keep their own text.
export function problemText(error){
  const text=String(error||'');
  if(/HTTP(?: Error)?:? (?:401|403|429|456|458|509)\b/i.test(text))return 'رفض الاشتراك الاتصال. غالبا يستخدم على جهاز آخر.';
  if(/HTTP(?: Error)?:? (?:404|410)\b/i.test(text))return 'الملف غير موجود لدى المزود الآن.';
  if(/HTTP(?: Error)?:? 5\d\d\b/i.test(text))return 'خادم الاشتراك لا يستجيب الآن.';
  if(/ENOSPC|no space left/i.test(text))return 'لا توجد مساحة كافية على القرص.';
  if(/EACCES|EPERM|EBUSY|permission denied/i.test(text))return 'منع ويندوز الكتابة في مجلد الحفظ.';
  if(/fetch failed|ECONN|ETIMEDOUT|EPIPE|ENOTFOUND|timed out|socket|network|terminated|premature|IncompleteRead|Unable to download|Failed to establish|fragment \d+ not found/i.test(text))return 'انقطع الاتصال أثناء التنزيل.';
  return text||'توقف التنزيل بدون سبب واضح.';
}
// Season and episode of a task: from what was saved with it, or from the file name of older ones.
export function episodeOf(task){
  if(task.meta?.series)return {series:task.meta.series,season:Number(task.meta.season)||1,episode:Number(task.meta.episode)||0};
  const m=/^(.+?) - S(\d{1,3})E(\d{1,4})(?: \(\d+\))?\.\w+$/i.exec(task.name||'');
  return m?{series:m[1],season:Number(m[2]),episode:Number(m[3])}:null;
}
const rank=status=>status==='downloading'?0:['pausing','retrying'].includes(status)?1:status==='queued'?2:3;
// One row per film and one per season; running first, then the queue in its real order, then the newest.
export function downloadRows(tasks){
  const order=new Map(tasks.map((task,i)=>[task.id,i])),groups=new Map();
  for(const task of tasks){
    const ep=episodeOf(task),key=ep?'season:'+ep.series.toLowerCase()+'|'+ep.season:task.id;
    if(!groups.has(key))groups.set(key,{key,ep,tasks:[]});
    groups.get(key).tasks.push(task);
  }
  const rows=[...groups.values()];
  for(const row of rows){
    row.season=Boolean(row.ep)&&row.tasks.length>1;
    row.rank=Math.min(...row.tasks.map(t=>rank(t.status)));
    row.queued=row.tasks.filter(t=>t.status==='queued').sort((a,b)=>order.get(a.id)-order.get(b.id)).map(t=>t.id);
    row.first=row.queued.length?order.get(row.queued[0]):Infinity;
    row.created=Math.max(...row.tasks.map(t=>t.createdAt||0));
    if(row.season)row.tasks.sort((a,b)=>episodeOf(a).episode-episodeOf(b).episode);
    else row.key=row.tasks[0].id;
  }
  return rows.sort((a,b)=>a.rank-b.rank||(a.rank===2?a.first-b.first:0)||b.created-a.created);
}
export function downloadsMarkup({tasks,filter='all',query='',open=new Set(),settingsOpen=false,options,tool,lang='ar',label:L,escape:e,icon,image=()=>''}){
  const queue=tasks.filter(t=>t.status==='queued').map(t=>t.id),place=id=>queue.indexOf(id)+1;
  const is=status=>tasks.filter(t=>t.status===status),running=is('downloading'),waiting=tasks.filter(t=>['queued','retrying'].includes(t.status)),stopped=is('paused');
  const bytes=n=>'<bdi dir="ltr">'+sizeText(n)+'</bdi>',join=parts=>parts.filter(Boolean).join(' ');
  const speed=running.reduce((n,t)=>n+(t.speed||0),0),lefts=running.map(leftSeconds);
  const longest=lefts.length&&lefts.every(n=>n>0)?Math.max(...lefts):0;
  const summary=join([running.length&&running.length+' '+L('جارية'),waiting.length&&waiting.length+' '+L('في الانتظار'),stopped.length&&stopped.length+' '+L('متوقفة'),
    speed>0&&'<b><bdi dir="ltr">'+sizeText(speed)+'/s</bdi></b>',longest&&L('متبقي')+' '+leftText(longest,lang)+(waiting.length?' '+L('للملفات الجارية'):'')])||L('لا توجد تنزيلات جارية');
  const button=(mode,ids,glyph,text)=>'<button type="button" class="dl-round" data-action="download-control" data-mode="'+mode+'" data-download-id="'+e(ids.join(','))+'" aria-label="'+e(L(text))+'" title="'+e(L(text))+'">'+icon(glyph)+'</button>';
  const pill=(action,ids,glyph,text,strong)=>'<button type="button" class="dl-pill'+(strong?' is-strong':'')+'" '+action+' data-download-id="'+e(ids.join(','))+'">'+icon(glyph)+'<span>'+e(L(text))+'</span></button>';
  const bar=(value,name)=>'<progress class="dl-bar" value="'+value+'" max="100" aria-label="'+e(name)+'"></progress>';
  const poster=(task,season)=>{const src=image(task.meta?.art);return '<div class="dl-poster">'+icon(season||episodeOf(task)?'series':'film')+(src?'<img src="'+e(src)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">':'')+'</div>';};
  const line=task=>{
    const amount=task.received>0?bytes(task.received)+(task.total?' '+L('من')+' '+bytes(task.total):''):'';
    switch(task.status){
      case 'downloading':return join([amount,task.speed>0?'<bdi dir="ltr">'+sizeText(task.speed)+'/s</bdi>':L('جار الاتصال'),leftSeconds(task)&&L('متبقي')+' '+leftText(leftSeconds(task),lang)]);
      case 'queued':return join([L('في الانتظار'),L('الدور')+' '+place(task.id),amount]);
      case 'paused':return join([L('متوقف مؤقتا'),amount]);
      case 'pausing':return L('جار الإيقاف');
      case 'cancelling':return L('جار الإلغاء');
      case 'cancelled':return L('ملغي');
      case 'completed':return join([L('اكتمل'),task.received>0&&bytes(task.received)]);
      case 'retrying':return e(task.error);
      default:return '<span class="dl-problem" title="'+e(task.error||'')+'">'+e(L(problemText(task.error)))+'</span>';
    }
  };
  const actions=(task,small)=>{
    const id=[task.id],play=pill('data-action="download-play"',id,'play','تشغيل',!small);
    if(task.status==='completed')return play+'<button type="button" class="dl-round" data-action="download-show" data-download-id="'+e(task.id)+'" aria-label="'+e(L('فتح مكان الملف'))+'" title="'+e(L('فتح مكان الملف'))+'">'+icon('folder')+'</button>'+button('remove',id,'trash','إزالة من السجل');
    return (UNFINISHED.includes(task.status)?button('pause',id,'pause','إيقاف مؤقت'):'')+
      (task.status==='paused'?button('resume',id,'play','استكمال'):'')+
      (task.status==='error'?pill('data-action="download-control" data-mode="resume"',id,'refresh','إعادة المحاولة'):'')+
      (task.status==='cancelled'?button('remove',id,'trash','إزالة من السجل'):task.status==='cancelling'?'':button('cancel',id,'close','إلغاء'));
  };
  const title=task=>{const ep=episodeOf(task);return task.meta?.title||(ep?join([ep.series,L('الموسم')+' '+ep.season,ep.episode&&L('الحلقة')+' '+ep.episode]):String(task.name||'').replace(/\.\w{2,4}$/,''));};
  const heading=(name,side)=>'<div class="dl-top"><strong dir="auto" title="'+e(name)+'">'+e(name)+'</strong>'+(side?'<b class="dl-side">'+side+'</b>':'')+'</div>';
  const grip=row=>row.queued.length&&queue.length>row.queued.length?'<button type="button" class="dl-grip" draggable="true" data-dl-grip="'+e(row.queued.join(','))+'" aria-label="'+e(L('تغيير الترتيب: اسحب، أو استخدم السهمين'))+'" title="'+e(L('تغيير الترتيب: اسحب، أو استخدم السهمين'))+'">'+icon('grip')+'</button>':'<span class="dl-grip-space"></span>';
  const single=row=>{
    const task=row.tasks[0],moving=!['completed','cancelled','error'].includes(task.status),p=percentOf(task),name=title(task);
    return '<article class="dl-row is-'+e(task.status)+'" data-row="'+e(row.key)+'"><div class="dl-main">'+grip(row)+poster(task)+'<div class="dl-body">'+heading(name,moving&&p?p+'%':'')+(moving?bar(p,name):'')+'<p class="dl-line">'+line(task)+'</p></div><div class="dl-actions">'+actions(task)+'</div></div></article>';
  };
  const season=row=>{
    const {tasks:list,ep}=row,done=list.filter(t=>t.status==='completed'),failed=list.filter(t=>t.status==='error'),now=list.find(t=>t.status==='downloading');
    const pause=list.filter(t=>UNFINISHED.includes(t.status)).map(t=>t.id),resume=list.filter(t=>t.status==='paused').map(t=>t.id),counted=list.filter(t=>t.status!=='cancelled');
    const name=ep.series+' '+L('الموسم')+' '+ep.season,shown=open.has(row.key),all=counted.length&&done.length===counted.length;
    const value=counted.length?Math.round(counted.reduce((n,t)=>n+percentOf(t),0)/counted.length):0;
    const status=now?join([L('الحلقة')+' '+episodeOf(now).episode,line(now)]):all?join([L('اكتمل'),bytes(done.reduce((n,t)=>n+(t.received||0),0))]):row.queued.length?join([L('في الانتظار'),L('الدور')+' '+place(row.queued[0])]):resume.length?L('متوقف مؤقتا'):'';
    const trouble=failed.length?'<span class="dl-problem" title="'+e(failed[0].error||'')+'">'+failed.length+' '+L('حلقات فشلت')+'</span>':'';
    const lead=list.find(t=>t.meta?.art)||list[0];
    return '<article class="dl-row is-season'+(all?' is-completed':'')+'" data-row="'+e(row.key)+'"><div class="dl-main">'+grip(row)+poster(lead,true)+'<div class="dl-body">'+heading(name,done.length+' '+L('من')+' '+counted.length+' '+L('حلقات'))+(all?'':bar(value,name))+'<p class="dl-line">'+join([status,trouble])+'</p></div><div class="dl-actions">'+
      (failed.length?pill('data-action="download-control" data-mode="resume"',failed.map(t=>t.id),'refresh','إعادة المحاولة'):'')+(pause.length?button('pause',pause,'pause','إيقاف مؤقت'):resume.length?button('resume',resume,'play','استكمال'):'')+
      '<button type="button" class="dl-round dl-toggle" data-action="download-expand" data-key="'+e(row.key)+'" aria-expanded="'+shown+'" aria-label="'+e(L('عرض الحلقات'))+'" title="'+e(L('عرض الحلقات'))+'">'+icon('chevrondown')+'</button></div></div>'+
      (shown?'<ul class="dl-episodes">'+list.filter(t=>inFilter(t,filter)).map(t=>'<li data-row="'+e(t.id)+'"><strong>'+L('الحلقة')+' '+episodeOf(t).episode+'</strong><p class="dl-line">'+line(t)+'</p><b class="dl-side">'+(t.status==='completed'||t.status==='cancelled'||!percentOf(t)?'':percentOf(t)+'%')+'</b><div class="dl-actions">'+actions(t,true)+'</div></li>').join('')+'</ul>':'')+'</article>';
  };
  const wanted=query.trim().toLocaleLowerCase(),match=row=>row.tasks.some(t=>inFilter(t,filter))&&(!wanted||row.tasks.some(t=>(title(t)+' '+t.name).toLocaleLowerCase().includes(wanted)));
  const rows=downloadRows(tasks).filter(match),choose=(id,text,list,value)=>'<label>'+e(L(text))+'<select id="'+id+'" class="studio-select">'+list.map(([v,name])=>'<option value="'+v+'"'+(v===value?' selected':'')+'>'+e(name)+'</option>').join('')+'</select></label>';
  const halted=!running.length&&!waiting.length&&stopped.length;
  const version=tool?.version?(tool.status==='checking'?L('جار البحث عن تحديث'):tool.status==='error'?L('لم يكتمل التحديث'):tool.checked?L('محدث'):'')+' ':'';
  return '<section class="dl-page"><header class="dl-head"><div><h1>'+e(L('التنزيلات'))+'</h1><p class="dl-summary">'+summary+'</p></div><div class="dl-tools">'+
    '<button type="button" class="dl-pill" data-action="download-bulk" data-mode="'+(halted?'resume':'pause')+'">'+icon(halted?'play':'pause')+'<span>'+e(L(halted?'استكمال الكل':'إيقاف الكل'))+'</span></button>'+
    '<button type="button" class="dl-pill is-strong" data-action="studio-import-open">'+icon('plus')+'<span>'+e(L('إضافة قائمة'))+'</span></button>'+
    '<button type="button" class="dl-round" data-action="download-settings" aria-expanded="'+settingsOpen+'" aria-controls="downloadOptions" aria-label="'+e(L('إعدادات التنزيل'))+'" title="'+e(L('إعدادات التنزيل'))+'">'+icon('settings')+'</button></div></header>'+
    '<div class="dl-options" id="downloadOptions"'+(settingsOpen?'':' hidden')+'>'+choose('downloadConcurrency','ملفات في الوقت نفسه',[1,2,3,4,5].map(n=>[n,n]),options.concurrent)+
      choose('downloadSpeed','حد السرعة لكل ملف',[[0,L('غير محدود')],...[256,512,1024,2048,5120,10240].map(n=>[n,n<1024?n+' KB/s':n/1024+' MB/s'])],options.speed)+
      choose('downloadRetries','محاولات تلقائية',[0,1,2,3].map(n=>[n,n]),options.retries)+
      choose('downloadTall','جودة التنزيل',[[0,L('أعلى جودة متاحة')],[1080,'1080p'],[720,'720p'],[480,'480p']],options.tall||0)+
      '<button type="button" class="dl-pill" data-action="download-clear">'+icon('trash')+'<span>'+e(L('مسح المكتمل من السجل'))+'</span></button></div>'+
    '<div class="dl-filter"><div class="dl-tabs" role="group" aria-label="'+e(L('عرض'))+'">'+FILTERS.map(([key,name])=>'<button type="button" data-action="download-filter" data-filter="'+key+'" aria-pressed="'+(filter===key)+'"><span>'+e(L(name))+'</span> <b>'+tasks.filter(t=>inFilter(t,key)).length+'</b></button>').join('')+'</div>'+
      '<label class="dl-search">'+icon('search')+'<input type="search" id="downloadFilterText" value="'+e(query)+'" placeholder="'+e(L('البحث في التنزيلات'))+'" aria-label="'+e(L('البحث في التنزيلات'))+'"></label></div>'+
    (rows.length?'<div class="dl-list">'+rows.map(row=>row.season?season(row):single(row)).join('')+'</div>':'<p class="dl-none">'+e(L('لا توجد تنزيلات في هذا القسم'))+'</p>')+
    '<footer class="dl-foot"><span>'+e(L('يستمر التنزيل والنافذة مصغرة، ولن يدخل الجهاز في السكون أثناءه'))+'</span>'+
      (tool?.version?'<button type="button" data-action="download-tool" title="'+e(L('البحث عن تحديث الآن'))+'">yt-dlp '+version+'· <bdi dir="ltr">'+e(tool.version)+'</bdi></button>':'<span></span>')+'</footer></section>';
}
