/** The playlists: a shelf of covers, and inside each one its titles in order with a finder beside them.
 * A change is saved at once. Only catalogue ids and names are kept, never playback addresses. */
import {selectionKey,normalizeSelection,addSelection,removeSelection,moveSelection,shiftSelection,sortSelection,groupedSelections,customizeOrderedEntries,updateSelectionMetadata,setEpisodeOrder,removeDuplicateNames} from './playlist-order.js';
import {PLAYLIST_PROJECTS_KEY,normalizeProjects,replaceRows,renameProject,addProject,removeProject,exportProject,importProject} from './playlist-projects.js';
import {playlistText} from './playlist-export.js';

const DRAFT_KEY='nova.playlist.queue.v1',KINDS={movie:['فيلم','أفلام','film'],series:['مسلسل','مسلسلات','series'],live:['قناة','قنوات','tv']},LIMIT=3000;
export const newListId=()=>globalThis.crypto?.randomUUID?.()||'list-'+Date.now()+'-'+Math.floor(Math.random()*1e8);
/** Where a dragged row belongs: before or after the row under the pointer. */
export function dropRow(rows,key,over,after){
  if(key===over)return rows;const item=rows.find(r=>r.key===key),rest=rows.filter(r=>r.key!==key),at=rest.findIndex(r=>r.key===over);
  return !item||at<0?rows:[...rest.slice(0,at+(after?1:0)),item,...rest.slice(at+(after?1:0))];
}
/** An unsaved list of an earlier release is shown only while no saved playlist holds the same titles. */
export const isKept=(draft,lists)=>!draft.length||lists.some(p=>p.rows.length===draft.length&&p.rows.every((r,i)=>r.key===draft[i].key));

export function createPlaylists(h){
  const {e,icon,label,toast}=h,t=label;
  let lists=normalizeProjects(h.load(PLAYLIST_PROJECTS_KEY,[])),draft=normalizeSelection(h.load(DRAFT_KEY,[]));
  let open='',adding=false,naming=false,edit='',drag='',armed='',undo=null,shown=200,busy='',ep=null,seq=0,timer;
  const find={type:'movie',query:'',category:'',sources:null,rows:[],count:48,state:''},art=new Map();
  const root=()=>document.querySelector('#mainView .pl'),part=s=>root()?.querySelector(s);
  const current=()=>lists.find(p=>p.id===open),rows=()=>open==='draft'?draft:current()?.rows||[];
  const source=id=>h.profiles().find(p=>p.id===id);

  function write(next){const old=lists;lists=next;try{localStorage.setItem(PLAYLIST_PROJECTS_KEY,JSON.stringify(lists));}catch{lists=old;throw new Error(t('مساحة الحفظ ممتلئة. احذف قائمة قديمة أو أنشئ نسخة احتياطية منها.'));}}
  function save(next,{back=''}={}){
    const before=rows();if(next===before)return;
    if(open==='draft'){draft=next;h.save(DRAFT_KEY,draft);}else write(replaceRows(lists,open,next));
    undo=back?{text:back,rows:before}:null;paintRows();paintHead();markPicked();
  }

  /* Pictures come from the catalogue that the app already holds. */
  const slot=(r,cls='')=>`<span class="pl-pic ${cls}" data-kind="${r?.type||'movie'}"${r?` data-pl-art="${e(r.key)}"`:''}>${icon(KINDS[r?.type||'movie'][2])}${r&&art.get(r.key)?.src?picture(art.get(r.key).src):''}</span>`;
  const picture=src=>`<img src="${e(src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
  const faces=list=>[...list.filter(r=>r.type!=='live'),...list.filter(r=>r.type==='live')].slice(0,3);
  async function illustrate(list){
    const want=new Map();for(const r of list)if(!art.has(r.key)&&source(r.profile)){const k=JSON.stringify([r.profile,r.type]);if(!want.has(k))want.set(k,new Map());want.get(k).set(r.id,r.key);}
    await Promise.all([...want].map(async([k,ids])=>{const [profile,type]=JSON.parse(k);
      try{for(const item of await h.getCatalog(type,'',profile)){const key=ids.get(String(item.id));if(key)art.set(key,{src:h.picture(item),year:item.year||''});}}catch{return;}
      for(const key of ids.values())if(!art.has(key))art.set(key,{src:'',year:''});}));
    for(const el of root()?.querySelectorAll('[data-pl-art]')||[]){const got=art.get(el.dataset.plArt);if(!got)continue;if(got.src&&!el.querySelector('img'))el.insertAdjacentHTML('beforeend',picture(got.src));const year=el.parentElement.querySelector('[data-pl-year]');if(year&&got.year)year.textContent=' '+got.year;}
    paintBack();
  }
  function paintBack(){const box=part('.pl-back');if(!box)return;const src=faces(rows()).map(r=>art.get(r.key)?.src).find(Boolean);if(src&&box.dataset.src!==src){box.dataset.src=src;box.innerHTML=picture(src);}}

  const tally=list=>Object.entries(KINDS).map(([k,[one,many]])=>{const n=list.filter(r=>r.type===k).length;return n?`<span><b>${h.number(n)}</b> <i>${n>2&&n<11?many:one}</i></span>`:'';}).join('')||'<span><i>فارغة</i></span>';
  const fan=list=>`<span class="pl-fan" data-n="${faces(list).length}">${faces(list).map(r=>slot(r)).join('')||slot(null)}</span>`;
  const card=(id,name,list,note='')=>`<article class="pl-card${note?' is-draft':''}"><button type="button" class="pl-open" data-pl="open" data-id="${e(id)}" aria-label="${e(name)}">${fan(list)}<strong dir="auto">${e(name)}</strong><small>${note?`<em>${note}</em>`:tally(list)}</small></button>${list.length?`<button type="button" class="pl-play" data-pl="play" data-id="${e(id)}" aria-label="تشغيل القائمة" title="تشغيل القائمة">${icon('play')}</button>`:''}</article>`;
  const nameForm=()=>`<form class="pl-card pl-new is-naming" data-pl-form="new"><label for="plNew">اسم القائمة</label><input id="plNew" maxlength="90" autocomplete="off" placeholder="مثال: سهرة الجمعة"><div><button class="btn btn-primary">إنشاء</button><button type="button" class="btn btn-ghost" data-pl="unname">إلغاء</button></div></form>`;
  function shelf(){
    const kept=isKept(draft,lists),none=!lists.length&&kept;
    return `<header class="pl-top"><div><h1>قوائم التشغيل</h1><p>اجمع أفلامك ومسلسلاتك وقنواتك بالترتيب الذي يعجبك، وشغلها تباعا.</p></div><div class="pl-tools"><button type="button" class="btn btn-ghost" data-pl="import">${icon('folder')}<span>استعادة نسخة احتياطية</span></button><button type="button" class="btn btn-ghost" data-action="studio-import-open">${icon('download')}<span>تنزيل قائمة من ملف أو رابط</span></button></div></header>
    <div class="pl-shelf${none?' is-first':''}">${naming?nameForm():`<button type="button" class="pl-card pl-new" data-pl="name"><i>${icon('plus')}</i><strong>قائمة جديدة</strong>${none?'<small>اكتب لها اسما، ثم اختر ما يعجبك بالصور.</small>':''}</button>`}${kept?'':card('draft',t('قائمة بلا اسم'),draft,'لم تحفظ باسم بعد')}${lists.map(p=>card(p.id,p.name,p.rows)).join('')}</div>`;
  }
  const menu=()=>{const item=(act,ic,text,cls='')=>`<button type="button" role="menuitem" data-pl="${act}" class="${cls}${armed===act?' is-armed':''}">${icon(ic)}<span>${text}</span></button>`;
    return `<details class="pl-more"><summary class="btn btn-ghost" aria-label="خيارات القائمة" title="خيارات القائمة">${icon('sliders')}</summary><div role="menu">${item('sort:picked','clock','ترتيب حسب وقت الإضافة')}${item('sort:name','list','ترتيب حسب الاسم')}${item('sort:type','film','ترتيب حسب النوع')}${item('dedupe','filelist','إزالة المكرر')}<hr>${item('videos','download','تنزيل الفيديوهات')}${item('m3u','folder',armed==='m3u'?'يحتوي الملف على بيانات اشتراكك. اضغط مجددا للحفظ':'حفظ ملف M3U')}${item('txt','filelist',armed==='txt'?'يحتوي الملف على بيانات اشتراكك. اضغط مجددا للحفظ':'حفظ الروابط في ملف نصي')}${open==='draft'?'':item('backup','shield','نسخة احتياطية')}<hr>${open==='draft'?item('empty','trash','إفراغ القائمة','is-bad'):item('delete','trash',armed==='delete'?'اضغط مجددا للحذف':'حذف القائمة','is-bad')}</div></details>`;};
  function inside(){
    const p=current(),name=open==='draft'?'':p.name;
    return `<header class="pl-head"><div class="pl-back" aria-hidden="true"></div><button type="button" class="pl-return" data-pl="back" aria-label="كل القوائم" title="كل القوائم">${icon('arrow')}</button><div class="pl-cover"></div><div class="pl-about"><form data-pl-form="rename"><input id="plName" maxlength="90" autocomplete="off" dir="auto" aria-label="اسم القائمة" value="${e(name)}" placeholder="${e(t('اكتب اسم للقائمة'))}">${open==='draft'?'<button class="btn btn-secondary">حفظ</button>':icon('edit')}</form><p class="pl-tally"></p><div class="pl-acts"><button type="button" class="btn btn-primary" data-pl="play">${icon('play')}<span>تشغيل</span></button><button type="button" class="btn btn-secondary" data-pl="mix">${icon('refresh')}<span>تشغيل عشوائي</span></button><button type="button" class="btn btn-secondary" data-pl="add" aria-expanded="${adding}">${icon('plus')}<span>إضافة</span></button><span class="pl-menu">${menu()}</span></div></div></header>
    <p class="pl-status" role="status"></p><div class="pl-body"><ol class="pl-rows"></ol><aside class="pl-find" aria-label="إضافة إلى القائمة"></aside></div><dialog class="pl-eps" aria-label="حلقات المسلسل"></dialog>`;
  }
  function render(){
    if(open&&open!=='draft'&&!current())open='';if(open==='draft'&&!draft.length)open='';
    document.querySelector('#mainView').innerHTML=`<section class="pl${open?' is-open':''}${adding&&open?' is-adding':''}">${open?inside():shelf()}<input type="file" id="plFile" accept="application/json,.json" hidden></section>`;
    if(open){paintHead();paintRows();if(adding)paintFind();}else void illustrate([...faces(draft),...lists.flatMap(p=>faces(p.rows))]);
    if(naming&&!open)part('#plNew')?.focus();
  }
  function paintHead(){
    const list=rows();if(!part('.pl-head'))return;part('.pl-cover').innerHTML=fan(list);part('.pl-tally').innerHTML=tally(list);
    for(const b of root().querySelectorAll('.pl-acts [data-pl=play],.pl-acts [data-pl=mix]'))b.disabled=!list.length;paintBack();paintStatus();
  }
  function paintStatus(){const box=part('.pl-status');if(box)box.innerHTML=busy?`<span class="pl-spin"></span><span>${e(t(busy))}</span>`:undo?`<span>${e(t(undo.text))}</span><button type="button" class="pl-undo" data-pl="undo">تراجع</button>`:'';}
  const say=text=>{busy=text;paintStatus();};
  const small=(act,ic,text,key,off)=>`<button type="button" class="pl-small${act==='up'||act==='ep-up'?' is-up':''}" data-pl="${act}" data-key="${e(key)}" aria-label="${text}" title="${text}"${off?' disabled':''}>${icon(ic)}</button>`;
  function row(r,i,n){
    const owner=source(r.profile);
    return `<li class="pl-row${owner?'':' is-lost'}" draggable="${edit!==r.key}" data-key="${e(r.key)}"><span class="pl-grip" aria-hidden="true">${icon('grip')}</span><span class="pl-no">${h.number(i+1)}</span><button type="button" class="pl-go" data-pl="from" data-key="${e(r.key)}"${owner?'':' disabled'} aria-label="${e(t('تشغيل')+' '+(r.alias||r.name))}">${slot(r)}<i>${icon('play')}</i></button><span class="pl-text"><strong dir="auto">${e(r.alias||r.name)}</strong><small><i>${KINDS[r.type][0]}</i><i data-pl-year>${art.get(r.key)?.year?' '+e(art.get(r.key).year):''}</i>${owner?h.profiles().length>1?` <span dir="auto">${e(owner.name)}</span>`:'':' <i>حذف اشتراكه</i>'}</small></span>
    ${r.type==='series'?`<button type="button" class="pl-episodes" data-pl="episodes" data-key="${e(r.key)}">${r.episodeMode==='custom'?`<b>${h.number(r.episodeOrder.length)}</b> <i>حلقة مختارة</i>`:'<i>كل الحلقات</i>'}</button>`:''}<span class="pl-keys">${small('up','chevrondown','تحريك لأعلى',r.key,!i)}${small('down','chevrondown','تحريك لأسفل',r.key,i===n-1)}${small('edit','edit','تعديل الاسم',r.key)}${small('remove','close','إزالة من القائمة',r.key)}</span>
    ${edit===r.key?`<form class="pl-edit" data-pl-form="row" data-key="${e(r.key)}"><label><span>الاسم</span><input name="alias" maxlength="200" dir="auto" value="${e(r.alias||'')}" placeholder="${e(r.name)}"></label><label><span>المجموعة في ملف M3U</span><input name="group" maxlength="150" dir="auto" value="${e(r.group||'')}"></label><button class="btn btn-primary">حفظ</button><button type="button" class="btn btn-ghost" data-pl="edit" data-key="${e(r.key)}">إلغاء</button></form>`:''}</li>`;
  }
  function paintRows(){
    const box=part('.pl-rows');if(!box)return;const list=rows(),first=list.slice(0,shown);
    box.innerHTML=list.length?first.map((r,i)=>row(r,i,list.length)).join('')+(list.length>shown?'<li class="pl-rest"><button type="button" class="btn btn-ghost" data-pl="rest">عرض الباقي</button></li>':''):`<li class="pl-none">${fan([])}<strong>القائمة فارغة</strong><span>اختر أفلاما أو مسلسلات أو قنوات، وستحفظ هنا مباشرة.</span>${adding?'':`<button type="button" class="btn btn-primary" data-pl="add">${icon('plus')}<span>إضافة</span></button>`}</li>`;
    void illustrate(first);
  }

  /* The finder. */
  const chosen=()=>{const all=h.profiles().map(p=>p.id),kept=(find.sources||[h.active()]).filter(id=>all.includes(id));return kept.length?kept:all.slice(0,1);};
  function paintFind(){
    const box=part('.pl-find');if(!box)return;const many=h.profiles().length>1,on=chosen();
    box.innerHTML=`<div class="pl-bar"><label class="pl-search">${icon('search')}<input id="plQuery" type="search" autocomplete="off" placeholder="ابحث بالاسم" aria-label="ابحث بالاسم" value="${e(find.query)}"></label><button type="button" class="pl-small" data-pl="add" aria-label="إغلاق" title="إغلاق">${icon('close')}</button></div><div class="pl-kinds" role="group">${Object.entries(KINDS).map(([k,[,many,ic]])=>`<button type="button" data-pl="kind" data-kind="${k}" aria-pressed="${find.type===k}">${icon(ic)}<span>${many}</span></button>`).join('')}</div>
    ${many?`<div class="pl-sources" role="group" aria-label="الاشتراكات">${h.profiles().map(p=>`<button type="button" data-pl="source" data-id="${e(p.id)}" aria-pressed="${on.includes(p.id)}" dir="auto">${e(p.name)}</button>`).join('')}</div>`:''}<select id="plCategory" data-pop aria-label="التصنيف"${on.length===1?'':' hidden'}><option value="">كل التصنيفات</option></select><div class="pl-found" aria-live="polite"></div>`;
    void categories();void search();
  }
  async function categories(){
    const on=chosen(),type=find.type,box=part('#plCategory');if(on.length!==1||!box)return;
    try{const got=await h.getCategories(type,on[0]);if(box.isConnected&&find.type===type)box.insertAdjacentHTML('beforeend',got.slice(0,600).map(c=>`<option value="${e(c.id)}"${String(c.id)===find.category?' selected':''}>${e(c.name)}</option>`).join(''));}catch{}
  }
  async function search(){
    const my=++seq,on=chosen(),type=find.type;find.count=48;find.state='wait';paintFound();
    const got=await Promise.allSettled(on.map(id=>h.getCatalog(type,on.length===1?find.category:'',id)));if(my!==seq)return;
    const seen=new Set(),out=[];let lost=0;
    got.forEach((r,i)=>{if(r.status!=='fulfilled'){lost++;return;}for(const item of find.query.trim()?h.search(r.value,type,find.query):r.value){const key=selectionKey(on[i],type,item.id);if(seen.has(key))continue;seen.add(key);out.push({key,item,profile:on[i]});}});
    find.rows=out;find.state=lost===on.length?'lost':'';paintFound();
  }
  function paintFound(){
    const box=part('.pl-found');if(!box)return;
    if(find.state==='wait'){box.innerHTML='<p class="pl-wait"><span class="pl-spin"></span><span>جار البحث…</span></p>';return;}
    if(find.state==='lost'||!find.rows.length){box.innerHTML=`<p class="pl-wait"><span>${find.state==='lost'?'الاشتراك لا يستجيب الآن. أعد المحاولة بعد قليل.':'لا نتائج بهذا الاسم.'}</span></p>`;return;}
    const have=new Set(rows().map(r=>r.key)),narrow=find.query.trim()||find.category;
    box.innerHTML=`<div class="pl-count"><span><b>${h.number(find.rows.length)}</b> <i>نتيجة</i></span>${narrow&&find.rows.length>1?'<button type="button" class="pl-undo" data-pl="all">إضافة كل النتائج</button>':''}</div><div class="pl-tiles" data-kind="${find.type}">${find.rows.slice(0,find.count).map(({key,item})=>{const src=h.picture(item);return `<button type="button" class="pl-tile" data-pl="pick" data-key="${e(key)}" aria-pressed="${have.has(key)}"><span class="pl-pic" data-kind="${find.type}">${icon(KINDS[find.type][2])}${src?picture(src):''}<em>${icon('plus')}${icon('check')}</em></span><strong dir="auto">${e(item.name)}</strong></button>`;}).join('')}</div>${find.rows.length>find.count?'<button type="button" class="btn btn-ghost" data-pl="further">نتائج أكثر</button>':''}`;
  }
  const markPicked=()=>{const have=new Set(rows().map(r=>r.key));for(const b of root()?.querySelectorAll('.pl-tile')||[])b.setAttribute('aria-pressed',String(have.has(b.dataset.key)));};
  const candidate=({item,profile})=>({profile,type:find.type,id:String(item.id),name:String(item.name||item.id),sourceName:source(profile)?.name||''});

  /* The episodes of one series. */
  async function openEpisodes(key){
    const r=rows().find(x=>x.key===key),box=part('.pl-eps');if(!r||!box)return;ep=null;box.innerHTML='<p class="pl-wait"><span class="pl-spin"></span><span>جار تحميل الحلقات…</span></p>';box.showModal();
    try{
      const all=(await h.episodes(r)).map(x=>({id:String(x.id??''),season:String(x.season??''),number:String(x.episode_num||x.episode||''),title:String(x.title||'')})).filter(x=>x.id);if(!box.open)return;
      if(!all.length)throw new Error(t('لم يرسل الاشتراك حلقات هذا المسلسل.'));if(all.length>LIMIT)throw new Error(t('الحلقات أكثر من 3000.'));
      const known=new Set(all.map(x=>x.id));ep={key,name:r.alias||r.name,all,season:all[0].season,order:r.episodeMode==='custom'?r.episodeOrder.map(x=>x.id).filter(id=>known.has(id)):all.map(x=>x.id)};paintEpisodes();
    }catch(error){box.innerHTML=`<p class="pl-wait"><span>${e(error.message)}</span></p><button type="button" class="btn btn-secondary" data-pl="ep-close">إغلاق</button>`;}
  }
  function paintEpisodes(){
    const box=part('.pl-eps');if(!box||!ep)return;const at=[box.querySelector('.pl-ep-all')?.scrollTop||0,box.querySelector('.pl-ep-order')?.scrollTop||0],on=new Set(ep.order),map=new Map(ep.all.map(x=>[x.id,x])),seasons=[...new Set(ep.all.map(x=>x.season))],now=ep.all.filter(x=>x.season===ep.season),full=now.every(x=>on.has(x.id)),name=x=>`<span dir="auto">${e(x.title||t('حلقة')+' '+x.number)}</span>`;
    box.innerHTML=`<header><h2 dir="auto">${e(ep.name)}</h2><button type="button" class="pl-small" data-pl="ep-close" aria-label="إغلاق" title="إغلاق">${icon('close')}</button></header><nav class="pl-seasons">${seasons.map(s=>`<button type="button" data-pl="ep-season" data-id="${e(s)}" aria-pressed="${s===ep.season}"><i>موسم</i> <b>${e(s||'1')}</b></button>`).join('')}</nav>
    <div class="pl-ep-cols"><section><h3><span>الحلقات</span><button type="button" class="pl-undo" data-pl="ep-all">${full?'إزالة الموسم':'اختيار الموسم كاملا'}</button></h3><div class="pl-ep-all">${now.map(x=>`<button type="button" data-pl="ep-pick" data-id="${e(x.id)}" aria-pressed="${on.has(x.id)}"><b>${e(x.number)}</b>${name(x)}${icon('check')}</button>`).join('')}</div></section>
    <section><h3><span>ترتيب التشغيل</span><i>${h.number(ep.order.length)}</i></h3><div class="pl-ep-order">${ep.order.map((id,i)=>{const x=map.get(id);return `<div><b>${h.number(i+1)}</b>${name(x)}<small dir="ltr">S${e(x.season)} E${e(x.number)}</small>${small('ep-up','chevrondown','تحريك لأعلى',id,!i)}${small('ep-down','chevrondown','تحريك لأسفل',id,i===ep.order.length-1)}</div>`;}).join('')||'<p>اختر حلقة واحدة على الأقل.</p>'}</div></section></div>
    <footer><button type="button" class="btn btn-ghost" data-pl="ep-reset">كل الحلقات بترتيبها</button><button type="button" class="btn btn-primary" data-pl="ep-save"${ep.order.length?'':' disabled'}>حفظ</button></footer>`;
    [box.querySelector('.pl-ep-all').scrollTop,box.querySelector('.pl-ep-order').scrollTop]=at;
  }

  /* Files. */
  async function links(){
    const list=rows();if(!list.length)throw new Error(t('القائمة فارغة'));if(list.some(r=>!source(r.profile)))throw new Error(t('توجد عناصر حذف اشتراكها. أزلها من القائمة أولا.'));
    const groups=groupedSelections(list),got=[];
    for(const g of groups){const r=await h.request('/api/playlist-export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile:g.profile,type:g.type,format:'m3u',category:'',query:'',limit:LIMIT,ids:g.ids,maxShows:g.ids.length,season:'',includeEntries:true})});if(r.truncated)throw new Error(t('الروابط أكثر من 3000. قسم القائمة إلى قائمتين.'));got.push({profile:g.profile,type:g.type,entries:r.entries||[]});}
    const found=new Set(got.flatMap(g=>g.entries.map(x=>selectionKey(g.profile,g.type,x.parentId)))),missing=list.filter(r=>!found.has(r.key));
    if(missing.length)throw new Error(t('غير موجود في الاشتراك الآن:')+' '+missing.slice(0,3).map(r=>r.name).join('، '));return customizeOrderedEntries(list,got);
  }
  const fileName=()=>'Infinity-'+(current()?.name||'Playlist').replace(/[\\/:*?"<>|\r\n]/g,'_');
  const sealed=()=>new Set(rows().map(r=>source(r.profile)?.kind)).has('xtream');

  async function make(name){name=name.trim();if(!name){part('#plNew')?.focus();return;}const id=newListId();write(addProject(lists,{id,name,rows:[]}));naming=false;open=id;adding=true;find.query=find.category='';undo=null;render();part('#plQuery')?.focus();}
  async function act(b){
    const [name,arg]=b.dataset.pl.split(':'),key=b.dataset.key,id=b.dataset.id;
    if(armed&&armed!==name)armed='';
    switch(name){
      case 'name':naming=true;return render();case 'unname':naming=false;return render();
      case 'open':open=id;adding=false;find.query=find.category='';edit='';undo=null;shown=200;render();document.querySelector('#mainView')?.scrollIntoView({block:'start'});window.scrollTo(0,0);return;
      case 'back':open='';edit='';undo=null;return render();
      case 'play':case 'mix':case 'from':{let list=id?id==='draft'?draft:lists.find(p=>p.id===id)?.rows||[]:rows();list=list.filter(r=>source(r.profile));if(name==='mix'){list=list.slice();for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}}say('جار تجهيز القائمة…');try{return await h.play(list,key);}finally{say('');}}
      case 'add':adding=!adding;root().classList.toggle('is-adding',adding);part('.pl-acts [data-pl=add]').setAttribute('aria-expanded',adding);if(adding){paintFind();part('#plQuery').focus();}else{seq++;find.rows=[];part('.pl-find').innerHTML='';}if(!rows().length)paintRows();return;
      case 'kind':find.type=b.dataset.kind;find.category='';return paintFind();
      case 'source':{const on=new Set(chosen());on.has(id)?on.delete(id):on.add(id);if(on.size){find.sources=[...on];find.category='';paintFind();}return;}
      case 'pick':{const hit=find.rows.find(r=>r.key===key),list=rows();if(!hit)return;art.set(key,{src:h.picture(hit.item),year:hit.item.year||''});if(list.some(r=>r.key===key))return save(removeSelection(list,key));const next=addSelection(list,candidate(hit));if(next===list)throw new Error(t('بلغت القائمة الحد الأقصى: 3000.'));return save(next);}
      case 'all':{const list=rows(),top=list.reduce((m,r)=>Math.max(m,r.pickedOrder),-1)+1,next=normalizeSelection([...list,...find.rows.slice(0,LIMIT).map((r,i)=>({...candidate(r),pickedOrder:top+i}))]);return save(next,{back:'أضيفت كل النتائج.'});}
      case 'further':find.count+=96;return paintFound();case 'rest':shown+=300;return paintRows();
      case 'up':case 'down':save(shiftSelection(rows(),key,name==='up'?-1:1));for(const x of root().querySelectorAll(`[data-pl="${name}"]`))if(x.dataset.key===key){x.focus();break;}return;
      case 'remove':return save(removeSelection(rows(),key),{back:'أزيل من القائمة.'});
      case 'edit':edit=edit===key?'':key;paintRows();part('.pl-edit input')?.focus();return;
      case 'undo':{const back=undo?.rows;if(back)save(back);return;}
      case 'sort':part('.pl-more').open=false;return save(sortSelection(rows(),arg),{back:'تغير الترتيب.'});
      case 'dedupe':{part('.pl-more').open=false;const next=removeDuplicateNames(rows());return next.length===rows().length?toast(t('لا يوجد مكرر')):save(next,{back:'أزيل المكرر.'});}
      case 'empty':draft=[];h.save(DRAFT_KEY,draft);open='';return render();
      case 'delete':if(armed!=='delete'){armed='delete';return refreshMenu();}armed='';write(removeProject(lists,open));open='';return render();
      case 'backup':part('.pl-more').open=false;return h.saveFile(exportProject(current()),fileName()+'.json','application/json');
      case 'm3u':case 'txt':case 'videos':{
        if(name!=='videos'&&sealed()&&armed!==name){armed=name;return refreshMenu();}armed='';refreshMenu();part('.pl-more').open=false;say('جار تجهيز الروابط…');
        try{const got=await links();if(name==='videos'){const films=got.filter(x=>x.type!=='live');if(!films.length)throw new Error(t('لا توجد في القائمة أفلام أو حلقات للتنزيل.'));const msg=await h.download(playlistText(films,'m3u'));if(msg)toast(msg);}else{h.saveFile(playlistText(got,name),fileName()+'.'+name,name==='m3u'?'audio/x-mpegurl':'text/plain');toast(t('حفظ الملف بنجاح'));}}finally{say('');}return;}
      case 'import':return part('#plFile').click();
      case 'episodes':return openEpisodes(key);case 'ep-close':return part('.pl-eps').close();
      case 'ep-season':ep.season=id;return paintEpisodes();
      case 'ep-pick':ep.order=ep.order.includes(id)?ep.order.filter(x=>x!==id):[...ep.order,id];return paintEpisodes();
      case 'ep-all':{const now=ep.all.filter(x=>x.season===ep.season).map(x=>x.id),full=now.every(x=>ep.order.includes(x));ep.order=full?ep.order.filter(x=>!now.includes(x)):[...ep.order,...now.filter(x=>!ep.order.includes(x))];return paintEpisodes();}
      case 'ep-up':case 'ep-down':{const i=ep.order.indexOf(key),j=i+(name==='ep-up'?-1:1);if(i>=0&&ep.order[j]!==undefined)[ep.order[i],ep.order[j]]=[ep.order[j],ep.order[i]];return paintEpisodes();}
      case 'ep-reset':save(setEpisodeOrder(rows(),ep.key,[],false));return part('.pl-eps').close();
      case 'ep-save':{const map=new Map(ep.all.map(x=>[x.id,x]));save(setEpisodeOrder(rows(),ep.key,ep.order.map(x=>map.get(x))));return part('.pl-eps').close();}
    }
  }
  const refreshMenu=()=>{const box=part('.pl-menu');if(!box)return;box.innerHTML=menu();box.firstElementChild.open=Boolean(armed);if(armed)box.querySelector('.is-armed')?.focus();};
  const guard=async work=>{try{await work();}catch(error){toast(error.message,true);}};

  document.addEventListener('click',ev=>{
    const more=part('.pl-more[open]');if(more&&!more.contains(ev.target)){more.open=false;if(armed){armed='';refreshMenu();}}
    const b=ev.target.closest?.('.pl [data-pl]');if(b&&!b.disabled)void guard(()=>act(b));
  });
  document.addEventListener('submit',ev=>{
    const f=ev.target.closest?.('.pl [data-pl-form]');if(!f)return;ev.preventDefault();
    void guard(async()=>{
      if(f.dataset.plForm==='new')return make(f.querySelector('input').value);
      if(f.dataset.plForm==='row'){const data=new FormData(f);edit='';return save(updateSelectionMetadata(rows(),f.dataset.key,{alias:data.get('alias'),group:data.get('group')}));}
      const name=f.querySelector('input').value.trim();if(!name)return f.querySelector('input').focus();
      if(open==='draft'){const id=newListId();write(addProject(lists,{id,name,rows:draft}));draft=[];h.save(DRAFT_KEY,draft);open=id;render();return toast(t('حفظت القائمة'));}
      f.querySelector('input').blur();
    });
  });
  document.addEventListener('change',ev=>{
    if(ev.target.id==='plName'&&open!=='draft'){const box=ev.target,name=box.value.trim();if(!name){box.value=current()?.name||'';return;}void guard(async()=>write(renameProject(lists,open,name)));}
    if(ev.target.id==='plCategory'){find.category=ev.target.value;void search();}
    if(ev.target.id==='plFile'){const file=ev.target.files?.[0];ev.target.value='';if(file)void guard(async()=>{if(file.size>2e6)throw new Error(t('الملف أكبر من 2 ميغابايت.'));const got=importProject(await file.text(),newListId());write(addProject(lists,got));open=got.id;adding=false;render();});}
  });
  document.addEventListener('input',ev=>{if(ev.target.id!=='plQuery')return;find.query=ev.target.value;clearTimeout(timer);timer=setTimeout(()=>{if(root())void search();},260);});
  document.addEventListener('keydown',ev=>{if(ev.key!=='Escape')return;const more=part('.pl-more[open]');if(more){more.open=false;more.querySelector('summary').focus();ev.stopPropagation();}else if(ev.target.id==='plNew'){naming=false;render();ev.stopPropagation();}},true);
  const clear=()=>{for(const x of document.querySelectorAll('.pl-row.is-over,.pl-row.is-under'))x.classList.remove('is-over','is-under');};
  document.addEventListener('dragstart',ev=>{const r=ev.target.closest?.('.pl-row');if(!r)return;drag=r.dataset.key;ev.dataTransfer.effectAllowed='move';ev.dataTransfer.setData('text/plain','');requestAnimationFrame(()=>r.classList.add('is-moving'));});
  document.addEventListener('dragover',ev=>{const r=drag&&ev.target.closest?.('.pl-row');if(!r)return;ev.preventDefault();clear();const box=r.getBoundingClientRect();r.classList.add(ev.clientY>box.top+box.height/2?'is-under':'is-over');});
  document.addEventListener('drop',ev=>{const r=drag&&ev.target.closest?.('.pl-row');if(!r)return;ev.preventDefault();const box=r.getBoundingClientRect(),key=drag;drag='';void guard(async()=>save(dropRow(rows(),key,r.dataset.key,ev.clientY>box.top+box.height/2)));});
  document.addEventListener('dragend',()=>{drag='';clear();document.querySelector('.pl-row.is-moving')?.classList.remove('is-moving');});

  return {render,
    get all(){return lists;},
    /** Saves the playlists that another part of the app changed. */
    write(next){write(next);if(root())render();},
    /** Opens one playlist, or the shelf. */
    show(id=''){open=lists.some(p=>p.id===id)?id:'';adding=false;edit='';undo=null;shown=200;naming=false;},
    /** The rows of the finder can be a whole catalogue, so they are let go with the page. */
    leave(){seq++;find.rows=[];art.clear();adding=false;edit='';undo=null;armed='';open='';naming=false;}};
}
