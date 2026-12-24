import {liveLabel,channelOptions,lowerChannel,fragmentSample,downgradeAllowed} from './shared/live-quality.js';
import {downloadsMarkup} from './shared/downloads-view.js';
import {lengthText} from './shared/film-length.js';
import {tasteOf,matchTaste,diverse} from './shared/taste.js';
import {collections as smartLabels} from './shared/collections.js';
import {emptyFilters,readFilters,filterQuery,anyFilter,toggleValue,namer,sideFilters,healthStrip,QUALITIES} from './shared/library-side.js';
import {reconcile} from './shared/follow.js';
import {CatalogMemory} from './shared/catalog-memory.js';
import {probeSource,bestSource,measureCandidates} from './shared/source-probes.js';
import {fetchRepair} from './shared/library-repair.js';
import {openWorkMatch} from './shared/work-match.js';
import {createCardReconciler} from './shared/search-cards.js';
import {libraryMetadata} from './shared/library-metadata.js';
import {latestAdditions,suggestions,seasonCounts} from './shared/home-discovery.js';
import {compileSearch} from './shared/search-plan.js';
import {coverage,fillQueue} from './shared/library-quality.js';
import {aliasKey,localMeaning,canon} from './shared/multilingual.js';
import {subscriptionChrome} from './shared/subscription-chrome.js';
import {castNames} from './shared/cast-search.js';
import {partOfDay,dayPlan,pickForNow,bigger,plainTitle,row as slidingRow,wearLogo,pictures,filmScene} from './shared/living-scene.js';
import {lanAccessNotice} from './shared/lan-access.js';
import {discoveryIntent} from './shared/discovery-intent.js';
import {detailStory,detailScores} from './shared/story-view.js';
import {cardRatings,providerScore} from './shared/card-ratings.js';
import {offlineBrowser} from './shared/offline-browser.js';
import {seasonParts,groupSeasonCards} from './shared/series-seasons.js';
import {normalizeSearchText} from './shared/nova-search.js';
import {workIdentity,cleanTitle,familyKey,titleYear,advertisedHeight} from './shared/media-identity.js';
import {resumeRecord,homeSelection,categoryWindow,matchEpisode,nextUpState} from './shared/library-presentation.js';
import {mountArtPlayer} from './shared/artplayer-host.js';
import {translateInterface,translateLabel} from './shared/azure-i18n.js';
import { flattenEpisodes, isDirectDownloadExtension } from './shared/nova-core.js';
import {tvRemote,typeInfo} from './shared/tv-remote.js';
import { DEFAULT_SETTINGS, normalizeSettings, sortItems, srtToVtt, prettyTime, chooseHlsLevel } from './shared/nova-settings.js';
import { playlistText } from './shared/playlist-export.js';
import { quickPlaylistRequest, quickPlaylistFilename, validateQuickPlaylist } from './shared/quick-playlist.js';
import { selectionKey, normalizeSelection, addSelection, removeSelection, moveSelection, shiftSelection, sortSelection, groupedSelections, restoreEntryOrder, customizeOrderedEntries, updateSelectionMetadata, setEpisodeOrder, normalizeEpisodeOrder, removeDuplicateNames } from './shared/playlist-order.js';
import { externalIds } from './shared/unified-library.js';
import {bestStory} from './shared/content-quality.js';
import { matchingSources, nextVerifiedSource, sourceKey, findMatchingEpisode } from './shared/playback-sources.js';
import { catalogCacheKey, readCachedCatalog, writeCachedCatalog, clearCachedCatalog } from './shared/catalog-cache.js';
import { PLAYLIST_PROJECTS_KEY, normalizeProjects, upsertProject, removeProject, exportProject, importProject } from './shared/playlist-projects.js';
import {createQueueView} from './shared/player-queue.js';
import { currentBuffer, diagnosticEvent, buildDiagnosticReport } from './shared/nova-diagnostics.js';
import { decidePlayerEngine, canFallbackToNative, retryDelay } from './shared/player-engine.js';
import {seekTarget, seekSliderValue,bufferFraction,queueFromCatalog,shiftQueue,normalizedBookmarks} from './shared/cinema-pro.js';
import {installAssistant,isRequest} from './shared/assistant.js';
import {dailyCheck,dayWords as newsWords} from './shared/daily-check.js';
import {assistantSettings} from './shared/assistant-settings.js';
import {backupSettings} from './shared/backup-view.js';
import {sportsView} from './shared/sports-view.js';
import {watchKey,resumeTarget,mayCheckpoint,progressVisual,seriesProgressVisual} from './shared/azure-watch-resume.js';
const AZURE_UI_RELEASE = '6.5.5';
/* Previous Media Chrome control layer removed in Azure 5.5; one native HTML5 transport remains. */
// Media Chrome uses the EXISTING <video id="video">, so HLS.js, progress,
// subtitles and local playback remain available.
// Missing offline vendor assets never leave the user with a noninteractive screen.

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
// Upgrade the legacy default violet theme to Azure red once; preserve deliberate
// non-default user colours and all existing NOVA media data/localStorage keys.
const azureSavedSettings = loadLocal('nova.studio.settings', {});
try {
  if (!localStorage.getItem('azure.identity.migrated.v1')) {
    if (!azureSavedSettings.accent || azureSavedSettings.accent === 'violet') azureSavedSettings.accent = 'red';
    saveLocal('nova.studio.settings', azureSavedSettings);
    localStorage.setItem('azure.identity.migrated.v1', '1');
  }
} catch { /* Storage may be disabled in temporary/private sessions. */ }
if (!loadLocal('azure.queue.autoplay.v58',false)) {
  azureSavedSettings.autoNext=true;
  saveLocal('nova.studio.settings',azureSavedSettings);saveLocal('azure.queue.autoplay.v58',true);
}
if (azureSavedSettings.theme === 'graphite') azureSavedSettings.theme = 'midnight';
const settings = normalizeSettings(azureSavedSettings);
// Motion had been switched off in some places without anybody asking for it. It is given back once; after that the choice is the person's.
if(azureSavedSettings?.motionBack!==1)settings.animations=true;
settings.motionBack=1;

const app = {
  profiles: [], activeProfile: localStorage.getItem('nova.activeProfile') || '',
  view: 'home', category: '', search: '', limit: 72, items: [], categories: [],
  catalogCache: new CatalogMemory(), inflight: new Map(), homeLists: {}, requestNo: 0, hls: null, subtitleBlob: null, sleepTimer: null,
  currentPlayback: null, currentDetail: null, currentInfo: null, relatedSeries: [], activeSeason: '', playerQueue: [], cinemaTab: 'queue', nativeActive: false, nativeState: null, nativeSwitchPending: false,
  playbackSources: [], playbackSourceLookupPending: false, playbackSourceFailed: new Set(), playbackAutoFallback: loadLocal('nova.player.autoFallback', true), sourceFailurePending: false,
  indexedPage: null, indexedRequestNo: 0,
  favorites: loadLocal('nova.favorites', {}), recent: loadLocal('nova.recent', []), progress: loadLocal('nova.progress', {}), progressMeta: loadLocal('nova.progressMeta', {}), seriesProgress: loadLocal('azure.seriesProgress.v1',{}), currentRatings: null
};
let artPlayer = null;
let artLanguage = '';
const localDownloads = new Map();
const unified={type:'all',selectedProfiles:new Set(),groups:[],sources:[],collapse:true,seq:0,loading:false,filters:emptyFilters(),facets:{},health:null,open:{},picked:new Map(),picking:false,layout:localStorage.getItem('azure.library.layout')==='list'?'list':'grid'};
let playerIssueEvents=[];
let extractQueue = normalizeSelection(loadLocal('nova.playlist.queue.v1', []));
let playlistProjects = normalizeProjects(loadLocal(PLAYLIST_PROJECTS_KEY, []));
let activePlaylistProjectId = localStorage.getItem('nova.playlist.activeProject') || '';
const extractProfiles = new Set();
let extractCandidates = [];
const extractCandidateLookup = new Map();
let extractCandidateCount = 150;
let extractPreviewId = 0;
let extractDraggingKey = '';
let extractEditKey = '';
let episodeEditor = null; // temporary, URL-free edit draft; never persisted until Save
const TYPE_NAMES = { live: 'القنوات المباشرة', movie: 'الأفلام', series: 'المسلسلات' };
const TYPE_ICONS = { live: 'tv', movie: 'film', series: 'series' };
const I18N = {
  ar: {
    navHome:'الرئيسية',navSports:'الرياضة',navLive:'القنوات المباشرة',navUnified:'المكتبة الموحدة',navMovie:'الأفلام',navSeries:'المسلسلات',navFavorites:'المفضلة',navRecent:'شوهد مؤخرًا',navDownloads:'مركز التنزيلات',navPlaylist:'استوديو البلايليست',navSettings:'مركز التحكم',
    search:'ابحث عن قناة، فيلم، مسلسل…', addSubscription:'إضافة اشتراك', manageSubscriptions:'إدارة الاشتراكات', browse:'التصفّح', ready:'جاهز للبث', chooseSubscription:'اختر اشتراكًا',
    typeLive:'القنوات المباشرة', typeMovie:'الأفلام', typeSeries:'المسلسلات',
    goodMorning:'صباح الخير', goodEvening:'مساء الخير', homeTag:'مكتبتك، قوائمك وتنزيلاتك — في تجربة واحدة متكاملة.', homePick:'اكتشف المحتوى وتابع مشاهدتك من نفس المكان.',
    catalogSearch:'بحث داخل هذا القسم', allCategories:'الكل', sortBy:'ترتيب حسب', refresh:'تحديث', continueWatching:'أكمل المشاهدة', relatedSeasons:'مواسم أخرى من نفس الاشتراك',
    language:'اللغة', noGuide:'تم حذف دليل البرامج من هذه النسخة'
  },
  en: {
    navHome:'Home',navSports:'Sports',navLive:'Live TV',navUnified:'Unified Library',navMovie:'Movies',navSeries:'Series',navFavorites:'Favorites',navRecent:'Recently Watched',navDownloads:'Download Center',navPlaylist:'Playlist Studio',navSettings:'Control Center',
    search:'Search channels, movies, series…', addSubscription:'Add Subscription', manageSubscriptions:'Manage Subscriptions', browse:'Browse', ready:'Ready to stream', chooseSubscription:'Choose subscription',
    typeLive:'Live TV', typeMovie:'Movies', typeSeries:'Series',
    goodMorning:'Good morning', goodEvening:'Good evening', homeTag:'Your library, playlists, and downloads — all in one polished experience.', homePick:'Discover content and continue watching from one place.',
    catalogSearch:'Search in this section', allCategories:'All', sortBy:'Sort by', refresh:'Refresh', continueWatching:'Continue watching', relatedSeasons:'Other seasons from this subscription',
    language:'Language', noGuide:'EPG removed in this build'
  },
  fr: {
    navHome:'Accueil',navSports:'Sport',navLive:'TV en direct',navUnified:'Bibliothèque unifiée',navMovie:'Films',navSeries:'Séries',navFavorites:'Favoris',navRecent:'Vu récemment',navDownloads:'Téléchargements',navPlaylist:'Studio playlist',navSettings:'Centre de contrôle',
    search:'Rechercher chaînes, films, séries…', addSubscription:'Ajouter un abonnement', manageSubscriptions:'Gérer les abonnements', browse:'Parcourir', ready:'Prêt à diffuser', chooseSubscription:'Choisir un abonnement',
    typeLive:'TV en direct', typeMovie:'Films', typeSeries:'Séries',
    goodMorning:'Bonjour', goodEvening:'Bonsoir', homeTag:'Votre bibliothèque, vos playlists et vos téléchargements — dans une seule expérience.', homePick:'Découvrez du contenu et reprenez la lecture au même endroit.',
    catalogSearch:'Rechercher dans cette section', allCategories:'Tout', sortBy:'Trier par', refresh:'Actualiser', continueWatching:'Continuer', relatedSeasons:'Autres saisons du même abonnement',
    language:'Langue', noGuide:'Guide TV supprimé dans cette version'
  },
  it: {
    navHome:'Home',navSports:'Sport',navLive:'Live TV',navUnified:'Libreria unificata',navMovie:'Film',navSeries:'Serie',navFavorites:'Preferiti',navRecent:'Visti di recente',navDownloads:'Centro download',navPlaylist:'Studio playlist',navSettings:'Centro di controllo',
    search:'Cerca canali, film, serie…', addSubscription:'Aggiungi abbonamento', manageSubscriptions:'Gestisci abbonamenti', browse:'Sfoglia', ready:'Pronto per lo streaming', chooseSubscription:'Scegli abbonamento',
    typeLive:'Live TV', typeMovie:'Film', typeSeries:'Serie',
    goodMorning:'Buongiorno', goodEvening:'Buonasera', homeTag:'La tua libreria, le tue playlist e i download — in un’unica esperienza.', homePick:'Scopri contenuti e riprendi la visione dallo stesso posto.',
    catalogSearch:'Cerca in questa sezione', allCategories:'Tutti', sortBy:'Ordina per', refresh:'Aggiorna', continueWatching:'Continua', relatedSeasons:'Altre stagioni nello stesso abbonamento',
    language:'Lingua', noGuide:'EPG rimosso in questa versione'
  },
  es: {
    navHome:'Inicio',navSports:'Deportes',navLive:'TV en vivo',navUnified:'Biblioteca unificada',navMovie:'Películas',navSeries:'Series',navFavorites:'Favoritos',navRecent:'Visto recientemente',navDownloads:'Centro de descargas',navPlaylist:'Estudio de playlist',navSettings:'Centro de control',
    search:'Buscar canales, películas, series…', addSubscription:'Agregar suscripción', manageSubscriptions:'Gestionar suscripciones', browse:'Explorar', ready:'Listo para reproducir', chooseSubscription:'Elegir suscripción',
    typeLive:'TV en vivo', typeMovie:'Películas', typeSeries:'Series',
    goodMorning:'Buenos días', goodEvening:'Buenas noches', homeTag:'Tu biblioteca, listas y descargas — en una sola experiencia.', homePick:'Descubre contenido y continúa viendo desde el mismo lugar.',
    catalogSearch:'Buscar en esta sección', allCategories:'Todo', sortBy:'Ordenar por', refresh:'Actualizar', continueWatching:'Continuar viendo', relatedSeasons:'Otras temporadas de la misma suscripción',
    language:'Idioma', noGuide:'EPG eliminado en esta versión'
  }
};
const LANG_DIR = { ar:'rtl', en:'ltr', fr:'ltr', it:'ltr', es:'ltr' };
const label = value => translateLabel(value, settings.language);
const number = value => Number(value).toLocaleString(settings.language);
const t = key => (I18N[settings.language] || I18N.ar)[key] || I18N.ar[key] || key;
const typeLabel = type => ({ live:t('typeLive'), movie:t('typeMovie'), series:t('typeSeries') }[type] || TYPE_NAMES[type] || type);
function formatResume(position,duration){ const pct = duration>0 ? Math.round(position/duration*100) : 0; return `${prettyTime(position)} / ${prettyTime(duration)}${pct?` · ${pct}%`:''}`; }
function syncCatalogSidebarSearch(){ const field = document.querySelector('#catalogSidebarSearch'); if(field && document.activeElement !== field) field.value = app.search || ''; }
async function findRelatedSeriesVariants(item){
  const all=await getCatalog('series','',app.activeProfile).catch(()=>[]);
  const family=groupSeasonCards(all).find(card=>card.seasonVariants?.some(row=>String(row.id)===String(item.id)));
  return family?.seasonVariants||item.seasonVariants||[];
}
function relatedSeasonsMarkup(items,currentId){
  const rows = (items||[]).filter(Boolean);
  if(rows.length < 2) return '';
  return `<div class="cinema-related-seasons">${rows.map(row=>`<button type="button" class="cinema-related-season ${String(row.id)===String(currentId)?'active':''}" data-action="related-series" data-id="${e(row.id)}">${e(row.name)}</button>`).join('')}</div>`;
}
function applyLanguageChrome(){
  const dir = LANG_DIR[settings.language] || 'rtl';
  document.documentElement.lang = settings.language;
  document.documentElement.dir = dir;
  document.body?.setAttribute('dir', dir);
  const search = $('#searchInput'); if(search) search.placeholder = label('ابحث في التطبيق');
  const addBtn = $('#addBtn span'); if(addBtn) addBtn.textContent = t('addSubscription');
  const manageBtn = $('#manageBtn span'); if(manageBtn) manageBtn.textContent = label('الاشتراكات');
  const choose = $('#profileSelect option[value=""]'); if(choose) choose.textContent = t('chooseSubscription');
  const sideCaption = document.querySelector('.side-caption'); if(sideCaption) sideCaption.textContent = t('browse');
  const ready = document.querySelector('.connection-status'); if(ready) ready.innerHTML = '<span class="green-dot"></span> ' + t('ready');
  const labels = {home:'navHome',live:'navLive',sports:'navSports',unified:'navUnified',movie:'navMovie',series:'navSeries',favorites:'navFavorites',recent:'navRecent',downloads:'navDownloads',playlist:'navPlaylist',settings:'navSettings'};
  document.querySelectorAll('.nav-item[data-view]').forEach(node=>{ const span=node.querySelector('span:last-child'); const key=labels[node.dataset.view]; if(span && key) span.textContent=node.dataset.view==='downloads'?label('التنزيلات'):t(key);});
  document.title = `Infinity Studio ${AZURE_UI_RELEASE} — By Ahmed EL-Behiry`;
  translateInterface(document.body,settings.language);
}
const icon = name => `<svg aria-hidden="true"><use href="#i-${name}"></use></svg>`;
const e = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
function loadLocal(key, backup) { try { return JSON.parse(localStorage.getItem(key)) ?? backup; } catch { return backup; } }
function saveLocal(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
// Windows-native history is stored outside localhost localStorage: port changes
// and Chromium cache resets must not erase movie and episode resume points.
let nativeWatchReady = false;
let browserProgressWrite=Promise.resolve();
function watchSnapshot(){
  return {progress:app.progress,progressMeta:app.progressMeta,seriesProgress:app.seriesProgress,recent:app.recent};
}
function saveWatchFallback(){
  saveLocal('nova.progress',app.progress);
  saveLocal('nova.progressMeta',app.progressMeta);
  saveLocal('azure.seriesProgress.v1',app.seriesProgress);
  saveLocal('nova.recent',app.recent);
}
function persistPlaybackProgress(changes){
  if(!nativeWatchReady){saveWatchFallback();return;}
  const bridge=window.novaDesktop;
  if(changes && bridge?.patchWatchProgress){bridge.patchWatchProgress(changes);return;}
  if(bridge?.saveWatchProgress){bridge.saveWatchProgress(watchSnapshot());return;}
  const body=JSON.stringify(changes?{patch:true,changes}:watchSnapshot());
  browserProgressWrite=browserProgressWrite.then(async()=>{
    const response=await fetch('/api/watch-progress',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body,keepalive:new Blob([body]).size<=60000});
    if(!response.ok)throw new Error(String(response.status));
  }).catch(saveWatchFallback);
}
function checkpointChanges(p){
  const key=watchKey(p.profile||app.activeProfile,p.type,p.id);
  const changes={progress:{},progressMeta:{},seriesProgress:{}};
  for(const id of [key,p.sharedKey].filter(Boolean)){
    changes.progress[id]=app.progress[id];changes.progressMeta[id]=app.progressMeta[id];
  }
  const seriesKey=(p.profile||app.activeProfile)+':'+p.item.id,series=app.seriesProgress[seriesKey];
  if(p.type==='series' && series){
    const {episodes,...summary}=series;
    changes.seriesProgress[seriesKey]={...summary,episodes:episodes?.[p.id]?{[p.id]:episodes[p.id]}:{}};
  }
  return changes;
}
async function hydratePlaybackProgress(){
  try{
    let saved=null;
    if(window.novaDesktop?.readWatchProgress) saved=await window.novaDesktop.readWatchProgress();
    if(!saved) saved=await request('/api/watch-progress').catch(()=>null);
    if(saved){
      app.progress=saved.progress||{};
      app.progressMeta=saved.progressMeta||{};
      app.seriesProgress=saved.seriesProgress||{};
      app.recent=saved.recent||[];
    }
    nativeWatchReady=true;
    if(!saved)persistPlaybackProgress(); // migrate legacy localStorage on first use
  }catch(err){console.warn('[AZURE] Unable to open watch history:',err?.message||err);}
}
function safeImage(src) { try { const u = new URL(src); return ['https:', 'http:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } }
function makeUrl(path, params = {}) { const u = new URL(path, location.href); Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null) u.searchParams.set(k, v); }); return u.pathname + u.search; }
async function request(path, options = {}) {
  let res;
  try { res = await fetch(path, { credentials: 'same-origin', ...options }); }
  catch { throw new Error('تعذر الاتصال بالمشغل المحلي. تأكد من تشغيل Infinity Studio.'); }
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { throw new Error('الرد غير صالح من الخادم المحلي'); }
  if (!res.ok) throw Object.assign(new Error(data.error || `HTTP ${res.status}`),{status:res.status});
  return data;
}
let toastTimer;
function toast(message, error = false) {
  clearTimeout(toastTimer);
  const node = $('#toast');
  node.textContent = message;
  node.className = `toast${error ? ' error' : ''}`;
  toastTimer = setTimeout(() => node.classList.add('hidden'), 4500);
}
function setLoading() { $('#mainView').innerHTML = `<div class="section-heading"><h2>جاري تحميل المحتوى…</h2></div><div class="media-grid">${Array.from({ length: 10 }, () => '<div class="skeleton skeleton-card"></div>').join('')}</div>`; }
function empty(title, body, iconName = 'tv', action = '') {
  return `<div class="empty"><div class="empty-icon">${icon(iconName)}</div><h3>${e(title)}</h3><p>${e(body)}</p>${action ? `<button class="btn btn-primary" data-action="${e(action)}">${icon('plus')} إضافة اشتراك</button>` : ''}</div>`;
}
function profile() { return app.profiles.find(p => p.id === app.activeProfile); }
function keyFor(type, id) { return `${app.activeProfile}:${type}:${id}`; }
function safeSavedItem(item){if(!item||typeof item!=='object')return item;const {url,referer,originalWork, ...safe}=item;return safe;}
function scrubLegacyLocalPlaybackUrls(){
 let changed=false;
 for(const entry of Object.values(app.favorites))if(entry?.item?.url){entry.item=safeSavedItem(entry.item);changed=true;}
 for(const entry of app.recent)if(entry?.item?.url){entry.item=safeSavedItem(entry.item);changed=true;}
 if(changed){saveLocal('nova.favorites',app.favorites);saveLocal('nova.recent',app.recent);}
}
function saved(type, id) { return !!app.favorites[keyFor(type, id)]; }
function remember(type, item) {
  const k = keyFor(type, item.id);
  app.recent = [{ key: k, profile: app.activeProfile, type, item:safeSavedItem({...item,logo:historyArt(item)||(app.currentDetail?.type===type && String(app.currentDetail.item.id)===String(item.id)?historyArt(app.currentInfo?.info||{}):'')}), ts: Date.now() }, ...app.recent.filter(x => x.key !== k)].slice(0, 100);
  persistPlaybackProgress();
}
function toggleFavorite(type, item) {
  const k = keyFor(type, item.id);
  if (app.favorites[k]) delete app.favorites[k];
  else app.favorites[k] = { type, item:safeSavedItem(item), profile: app.activeProfile };
  saveLocal('nova.favorites', app.favorites);
  toast(app.favorites[k] ? 'تمت الإضافة للمفضلة' : 'تمت الإزالة من المفضلة');
  if (['favorites', 'recent'].includes(app.view)) showCollection();
  else if (app.view === 'unified') searchUnifiedLibrary();
  else if (app.view === 'home' && app.search) setView('unified');
  else if (app.view === 'home') {
    for(const button of document.querySelectorAll('.poster-favorite')){
      if(button.dataset.type!==type||button.dataset.id!==String(item.id))continue;
      const chosen=!!app.favorites[k];button.classList.toggle('saved',chosen);button.setAttribute('aria-pressed',String(chosen));button.setAttribute('aria-label',label(chosen?'إزالة من المفضلة':'إضافة للمفضلة'));
    }
  }
  else renderCatalog();
}
function itemById(type, id) {
  if (app.view === 'home') return (app.homeLists[type]||[]).find(x=>String(x.id)===String(id)) || app.recent.find(x=>x.type===type && x.profile===app.activeProfile && String(x.item?.id)===String(id))?.item;
  if (app.view === 'favorites') return Object.values(app.favorites).filter(x => x.profile === app.activeProfile && x.type === type).map(x => x.item).find(x=>String(x.id)===String(id));
  if (app.view === 'recent') return app.recent.filter(x => x.profile === app.activeProfile && x.type === type).map(x => x.item).find(x=>String(x.id)===String(id));
  return app.items.find(x=>String(x.id)===String(id));
}
const coverScores=cardRatings({request,makeUrl,escape:e,label,lang:()=>settings.language,profile:()=>app.activeProfile});
function card(item, type) {
  item=corrected(item,type);
  const src = settings.images ? historyArt(item) : '';
  const isLive = type === 'live';
  const tag = label(isLive ? 'مباشر' : type==='series'?'مسلسل':'فيلم');
  const fav=saved(type,item.id);
  const detail=[item.year,item.genre && String(item.genre).split(/[,،|/]/)[0]].filter(Boolean);

  const tone=Array.from(String(item.name||item.id)).reduce((n,c)=>(n+c.codePointAt(0))%6,0);
  const visual = type === 'movie'
    ? progressVisual(app.progressMeta[keyFor(type, item.id)])
    : type === 'series'
      ? seriesProgressVisual(app.seriesProgress[`${app.activeProfile}:${item.id}`])
      : {visible:false,percent:0,complete:false};
  const progressTitle = type === 'series' && visual.visible && visual.totalEpisodes
    ? `تقدم المسلسل ${visual.percent}% · ${visual.completedEpisodes} من ${visual.totalEpisodes} حلقة مكتملة`
    : `تمت مشاهدة ${visual.percent}%`;
  const progressBar = visual.visible ? `<div class="poster-watch-progress ${visual.complete?'complete':''}" role="progressbar" aria-label="${e(progressTitle)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${visual.percent}" title="${e(progressTitle)}"><progress class="azure-watch" value="${visual.percent}" max="100" aria-hidden="true"></progress></div>` : '';
  return `<article class="media-card" tabindex="0" data-type="${e(type)}" data-id="${e(item.id)}" aria-label="${e(item.name)}">
    <div class="poster tone-${tone}">${coverScores.badge(item,type)}<div class="poster-fallback" aria-hidden="true"><b dir="auto">${e(item.name)}</b>${icon(TYPE_ICONS[type])}</div>${src ? `<img loading="lazy" decoding="async" alt="" referrerpolicy="no-referrer" src="${e(src)}">` : ''}${settings.showBadges ? `<span class="poster-tag">${tag}</span>` : ''}<button type="button" aria-pressed="${fav}" aria-label="${e(label(fav?'إزالة من المفضلة':'إضافة للمفضلة'))}" class="poster-favorite ${fav ? 'saved' : ''}" data-action="favorite" data-type="${e(type)}" data-id="${e(item.id)}">${icon('heart')}</button><button type="button" class="play-circle" data-action="card-play" data-type="${e(type)}" data-id="${e(item.id)}" aria-label="تشغيل ${e(item.name)}">${icon('play')}</button>${progressBar}</div>
    <div class="media-meta"><strong dir="auto" title="${e(item.name)}">${e(item.name)}</strong>${visual.complete?`<small class="seen-mark">✓ ${e(homeWords()[1])}</small>`:detail.length?`<small dir="auto">${e(detail.join(' · '))}</small>`:''}</div>${previewMarkup(item,type)}</article>`;
}
async function playLibraryItem(item,type,resume=false){
  if(!item)return;
  if(type!=='series'||profile()?.kind==='m3u'){
    const record=type==='series'?app.seriesProgress[app.activeProfile+':'+item.id]:app.progressMeta[keyFor(type,item.id)];
    return play(item,type,item.id,item.extension,{resumeAt:resume?record?.position:0,explicitResume:resume});
  }
  const owner=app.activeProfile,requestId=++playbackRequest;
  try{
    const info=await request(makeUrl('/api/info',{profile:owner,type,id:item.id,family:'1',title:item.name}));
    if(owner!==app.activeProfile || requestId!==playbackRequest)return;
    const entries=flattenEpisodes(info.episodes||{});
    const saved=app.seriesProgress[owner+':'+item.id];
    let index=entries.findIndex(row=>String(row.id)===String(saved?.episodeId));
    if(index<0)index=0;else if(saved?.completed && entries[index+1])index++;
    const ep=entries[index];if(!ep)return toast('تعذر العثور على حلقة متاحة',true);
    return play(item,type,ep.id,ep.container_extension||'mp4',{episodeEntries:entries,explicitResume:resume,resumeAt:String(ep.id)===String(saved?.episodeId)&&!saved?.completed?saved?.position:0});
  }catch(err){toast(err.message||'تعذر تحميل الحلقات',true);}
}
function applySearch(items) { const matches = app.search ? compileSearch(app.search).search(items,app.view).map(hit=>hit.row) : items; const ordered = sortItems(matches, settings.sort); return settings.favoriteFirst ? [...ordered.filter(x => saved(app.view, x.id)), ...ordered.filter(x => !saved(app.view, x.id))] : ordered; }
function resetCatalogMemory(){
  app.catalogCache.clear();
  app.inflight.clear();
}
async function getCatalog(type, category = '', profileId = app.activeProfile, {forceRefresh=false} = {}) {
  const k = `${profileId}:${type}:${category}`;
  const cacheKey=catalogCacheKey(profileId,type,category);
  const source=app.profiles.find(p=>p.id===profileId);
  const useDisk=source?.kind==='xtream'; // M3U rows contain credential-bearing URLs: never persist them.
  const cached = app.catalogCache.get(k);
  if(!forceRefresh && cached && Date.now()-cached.at<settings.catalogCacheMinutes*60000) return cached.items;
  if(!forceRefresh&&app.inflight.has(k))return app.inflight.get(k);
  const current=()=>app.inflight.get(k)===promise;
  const promise=(async()=>{
    if(!forceRefresh && useDisk){
      const disk=await readCachedCatalog(cacheKey,settings.catalogCacheMinutes);
      if(disk) {if(current())app.catalogCache.set(k,{items:disk.items,at:disk.at});return disk.items;}
    }
    try {
      const items=await request(makeUrl('/api/catalog',{profile:profileId,type,category}));
      if(!current())return items;
      app.catalogCache.set(k,{items,at:Date.now()});
      if(useDisk)void writeCachedCatalog(cacheKey,items);
      return items;
    }catch(err){
      if(!forceRefresh && useDisk){
        const disk=await readCachedCatalog(cacheKey,settings.catalogCacheMinutes,{allowStale:true});
        if(disk){toast('تعذر التحديث: يتم عرض نسخة مكتبتك المحفوظة؛ قد تكون قديمة',true);return disk.items;}
      }
      throw err;
    }
  })().finally(()=>{if(current())app.inflight.delete(k);});
  app.inflight.set(k,promise);
  return promise;
}
async function getCategories(type, profileId = app.activeProfile) { return request(makeUrl('/api/categories', { profile: profileId, type })); }
function viewTitle(view) { return ({ home: t('navHome'), live: t('navLive'), sports: t('navSports'), movie: t('navMovie'), series: t('navSeries'), favorites: t('navFavorites'), recent: t('navRecent'), settings: t('navSettings'), downloads: t('navDownloads'), playlist: t('navPlaylist'), unified: t('navUnified') })[view] || 'Infinity Studio'; }
const sports=sportsView({request,label,icon,e,toast,lang:()=>settings.language,openView:v=>app.view===v?null:setView(v),onPage:()=>app.view==='sports',leavePlayer:()=>{if(!$('#playerModal').classList.contains('hidden'))playerAct('close');},
  profiles:()=>[...app.profiles].sort((a,b)=>(b.id===app.activeProfile)-(a.id===app.activeProfile)).map(p=>({id:p.id,name:p.name})),liveOf:async id=>{const [items,categories]=await Promise.all([getCatalog('live','',id),getCategories('live',id).catch(()=>[])]);return {profile:id,items,categories};},
  playChannel:(profileId,item)=>{selectSourceProfile(profileId);return play(item,'live',item.id,item.extension,{profile:profileId});}});
async function setView(view) {
  const valid = ['home', 'live', 'sports', 'movie', 'series', 'favorites', 'recent', 'settings', 'downloads', 'playlist', 'unified'].includes(view);
  if (!valid) return;
  stopStory();stopClip();
  clearTimeout(searchDelay);shelfObserver?.disconnect();
  if(app.view==='playlist')clearExtractResults();
  if(app.view==='unified'){libraryAbort?.abort();unified.seq++;unified.loading=false;}
  smart.close();app.search='';$('#searchInput').value='';hideGlobalResults();
  app.view = view;
  $('#searchInput').placeholder=label('ابحث في التطبيق');
  // Avoid retaining the scroll position of a previous long catalog or playlist.
  window.scrollTo?.(0, 0);
  app.category = '';app.categories=[];app.items=[];categoryLimit=60;
  app.indexedPage = null;
  app.limit = settings.pageSize;
  app.requestNo++;
  $$('.nav-item[data-view]').forEach(n => {n.classList.toggle('active',n.dataset.view===view);if(n.dataset.view===view)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current');});
  $('#sidebar').classList.remove('show');
  if (view === 'settings') { renderSettings(); return; }
  if (view === 'downloads') { await refreshDownloads(); return; }
  if (view === 'playlist') { renderPlaylistStudio(); return; }
  if (view === 'sports') return sports.open($('#mainView'));
  if (view === 'unified' && libraryMode==='offline')return openOffline();
  if (view === 'unified') { if(!unified.selectedProfiles.size)app.profiles.forEach(p=>unified.selectedProfiles.add(p.id));return searchUnifiedLibrary(); }
  if (!profile()) { renderNoProfile(); return; }
  if (view === 'home') return loadHome();
  if (view === 'favorites' || view === 'recent') return showCollection();
  return loadCatalog(view);
}
function unifiedScopeRows() {
  return app.profiles.map(p=>`<label class="nova-unified-source"><input type="checkbox" data-unified-profile="${e(p.id)}" ${unified.selectedProfiles.has(p.id)?'checked':''}><span>${e(p.name)}</span><small>${e(p.kind.toUpperCase())}</small></label>`).join('');
}
let qualityJob;
async function qualityCenter(){
  if(qualityJob?.running){
    showPicker('جودة المكتبة','');
    $('#pickerBody').append(qualityJob.session);
    qualityJob.update();
    return;
  }
  const scope=[...unified.selectedProfiles];
  if(!scope.length)return toast('اختر اشتراكًا أولًا');
  showPicker('جودة المكتبة','<p role="status">جاري فحص بيانات الأفلام والمسلسلات…</p>');
  const root=$('#pickerBody');
  const session=document.createElement('section');
  session.className='quality-center';
  root.append(session);
  const active=()=>session.isConnected && $('#libraryPicker').open;
  const rows=[];
  let failed=0,total=0;
  for(const owner of scope){
    for(const type of ['movie','series']){
      if(!active())return;
      try{
        const items=await getCatalog(type,'',owner);
        for(const item of items){
          total++;
          const work=corrected(item,type,owner);
          const missing=[];
          if(!historyArt(work))missing.push('صورة');
          if(!providerScore(work))missing.push('تقييم');
          if(!bestStory([work.plot,work.description,work.overview].map(plot=>({plot})),settings.language).plot)missing.push('نبذة');
          if(missing.length)rows.push({owner,type,item,work,missing});
        }
      }catch{failed++;}
    }
  }
  if(!active())return;
  root.querySelector('p').remove();
  let page=0,filter='';
  const selected=new Set();
  const batchSize=24;
  function draw(){
    const pending=rows.filter(row=>row.missing.length && (!filter||row.missing.includes(filter)));
    page=Math.min(page,Math.max(0,Math.ceil(pending.length/batchSize)-1));
    const visible=pending.slice(page*batchSize,(page+1)*batchSize);
    session.innerHTML=`<div class="coverage-grid">${coverage(total,rows).map(m=>`<div><small>${m.name}</small><strong>${m.percent===null?'—':m.percent+'%'}</strong><progress aria-label="${m.name}" value="${m.count}" max="${total||1}"></progress><small>${number(m.count)} من ${number(total)}</small></div>`).join('')}</div>
    <p>سجلات الاشتراكات المحددة · ${number(pending.length)} بها نواقص ضمن الفلتر · تعذّر فحص ${failed} مصادر</p>
      <div class="quality-tools"><select class="studio-select">${['','صورة','تقييم','نبذة'].map(k=>'<option value="'+k+'" '+(filter===k?'selected':'')+'>'+(k||'كل النواقص')+'</option>').join('')}</select>
      <button class="btn btn-secondary" id="selectBatch">تحديد الصفحة</button>
      <button class="btn btn-primary" id="repairBatch">استكمال المحدد (${selected.size})</button>
      <button class="btn btn-secondary" id="fillAll" ${pending.length?'':'disabled'}>استكمال نتائج الفلتر في الخلفية</button></div>
      <p role="status"></p><div class="quality-rows"></div>
      <div class="quality-tools"><button id="prevBatch" class="btn btn-ghost">السابق</button>${page+1}<button id="nextBatch" class="btn btn-ghost">التالي</button></div>`;
    const repair=session.querySelector('#repairBatch');
    repair.disabled=!selected.size;
    session.querySelector('#selectBatch').disabled=!visible.length;
    for(const row of visible){
      const line=document.createElement('label');
      line.innerHTML=`<input type="checkbox"><span dir="auto">${e(row.work.name)} · ${e(app.profiles.find(p=>p.id===row.owner)?.name||'')}</span><small>${e(row.missing.join(' · '))}</small>`;
      const input=line.querySelector('input');
      input.checked=selected.has(row);
      input.onchange=()=>{
        if(input.checked)selected.add(row);else selected.delete(row);
        repair.disabled=!selected.size;
        repair.textContent='استكمال المحدد ('+selected.size+')';
      };
      session.querySelector('.quality-rows').append(line);
    }
    session.querySelector('select').onchange=ev=>{filter=ev.target.value;page=0;selected.clear();draw();};
    session.querySelector('#selectBatch').onclick=()=>{
      const all=visible.every(row=>selected.has(row));
      for(const row of visible)if(all)selected.delete(row);else selected.add(row);
      draw();
    };
    const prev=session.querySelector('#prevBatch'),next=session.querySelector('#nextBatch');
    prev.disabled=!page;next.disabled=(page+1)*batchSize>=pending.length;
    prev.onclick=()=>{page--;draw();};next.onclick=()=>{page++;draw();};
    repair.onclick=()=>start([...selected]);
    session.querySelector('#fillAll').onclick=()=>start(pending);
  }
  function start(batch){
    if(qualityJob?.running||!batch.length)return;
    const job=qualityJob={session,rows:batch,done:0,changed:0,errors:0,lang:settings.language};
    session.innerHTML='<p>يمكنك إغلاق النافذة أثناء الاستكمال. اترك التطبيق مفتوحًا.</p><progress aria-label="تقدم الاستكمال" style="width:100%"></progress><p role="status"></p><button class="btn btn-secondary">إيقاف</button>';
    session.querySelector('button').onclick=ev=>{job.stop=true;ev.currentTarget.disabled=true;};
    job.update=()=>{
      if(!job.running){
        selected.clear();
        qualityJob=null;
        if(active())draw();
        if(app.view==='unified'&&libraryMode==='online')renderUnifiedLibrary();
      }
      const message=(job.storageError?'تعذّر حفظ بيانات العمل · ':job.stop?'تم الإيقاف · ':'')+job.done+' / '+batch.length+' · تم تحديث '+job.changed+' · أخطاء '+job.errors;
      if(!active()){if(!job.running)toast(message);return;}
      if(job.running){
        const bar=session.querySelector('progress');bar.max=batch.length;bar.value=job.done;
      }
      session.querySelector('[role=status]').textContent=message;
    };
    const fetchPatch=row=>fetchRepair(row,job,{request,makeUrl,historyArt});
    const save=(row,patch)=>workData.save('repair',row.owner+':'+row.type+':'+row.item.id,patch);
    fillQueue(job,fetchPatch,save,job.update,()=>new Promise(resolve=>setTimeout(resolve,app.currentPlayback?2000:300)));
    job.update();
  }
  draw();
}
async function playBestMovie(node){
  const group=unified.groups[Number(node.dataset.groupIndex)];
  if(!group||group.tentative||group.type!=='movie')return;
  node.disabled=true;
  const available=[];
  try{
    for(const source of group.sources){
      if(!node.isConnected)return;
      try{
        const probe=await probeSource(request,source);
        available.push({name:source.name,source,probe});
      }catch{}
    }
    if(!node.isConnected)return;
    const best=bestSource(available,'quality')?.source;
    if(!best)return toast('تعذر التحقق من المصادر، اختر مصدرًا يدويًا',true);
    selectSourceProfile(best.profile);showExpiry();
    app.playbackSources=matchingSources(group.sources,best);
    app.playbackSourceFailed=new Set();
    await playLibraryItem(best,'movie',true);
  }finally{node.disabled=false;}
}
const smartKey='azure.smart.rules.v1';
const smartRules=()=>loadLocal(smartKey,[]);
function smartPanel(){
  const counts=unified.counts||{};
  const saved=smartRules();
  const chip=(k,name)=>'<button type="button" class="btn btn-secondary" data-action="smart-filter" data-filter="'+k+'" aria-pressed="'+((unified.collection||'')===k)+'">'+e(name)+' <b>'+Number(counts[k||'all']||0)+'</b></button>';
  return '<div class="smart-list">'+
    chip('',followText('الكل','All'))+Object.entries(smartLabels).filter(([k])=>counts[k]||unified.collection===k).map(([k,n])=>chip(k,followText(...n))).join('')+
    '</div><div class="smart-list">'+saved.map(r=>'<span class="smart-rule"><button class="btn" data-action="smart-open" data-rule="'+e(r.id)+'">'+e(r.name)+'</button><button class="btn" data-action="smart-remove" aria-label="'+e(followText('حذف ','Delete ')+r.name)+'" data-rule="'+e(r.id)+'">×</button></span>').join('')+
    '<input id="smartName" class="studio-select" maxlength="60" placeholder="'+followText('اسم المجموعة','Collection name')+'"><button class="btn btn-secondary" data-action="smart-save">'+followText('احفظ كمجموعة ذكية','Save as a smart collection')+'</button></div>';
}
function smartAction(action,node){
  clearTimeout(searchDelay);
  if(action==='smart-filter'){
    unified.collection=node.dataset.filter;
    return searchUnifiedLibrary();
  }
  const rules=smartRules(),rule=rules.find(x=>x.id===node.dataset.rule);
  if(action==='smart-open'&&rule){
    const selected=new Set(app.profiles.filter(p=>rule.profiles.includes(p.id)).map(p=>p.id));
    if(!selected.size)return toast(followText('الاشتراكات المحفوظة غير متاحة','Saved subscriptions unavailable'),true);
    unified.selectedProfiles=selected;
    unified.type=rule.type;unified.collapse=rule.collapse;unified.collection=rule.collection;unified.filters=readFilters(rule.filters);
    app.search=rule.query;$('#searchInput').value=app.search;
    return searchUnifiedLibrary();
  }
  if(action==='smart-save'){
    const name=$('#smartName').value.trim();
    if(!name||!unified.selectedProfiles.size)return toast(followText('اكتب اسمًا واختر اشتراكًا','Enter a name and select a subscription'),true);
    if(rules.some(x=>x.name===name))return toast(followText('الاسم مستخدم','Name already used'),true);
    rules.push({name,id:crypto.randomUUID(),profiles:[...unified.selectedProfiles],type:unified.type,collapse:unified.collapse,collection:unified.collection||'',query:app.search.trim(),filters:readFilters(unified.filters)});
  }else if(action==='smart-remove'&&rule)rules.splice(rules.indexOf(rule),1);
  else return;
  try{localStorage.setItem(smartKey,JSON.stringify(rules));}
  catch{return toast(followText('تعذّر الحفظ','Could not save'),true);}
  if(action==='smart-save')$('#smartName').value='';
  if(unified.loading)return searchUnifiedLibrary();
  renderUnifiedLibrary(unified.groups.length);
}
const libraryName=()=>{const lang=settings.language;if(libraryName.lang!==lang){libraryName.lang=lang;libraryName.read=namer(lang);}return libraryName.read;};
function libraryCard(group,idx){
    const sources=group.sources.map(s=>corrected(s,s.type,s.profile)),facts=group.facts||{},name=libraryName();
    const art=settings.images?sources.map(historyArt).find(Boolean):'';
    const best=sources.find(s=>providerScore(s))||sources.find(s=>s.imdb||s.tmdb)||sources[0],primary=facts.rating?{...best,rating:facts.rating}:best;
    const about=[group.year||facts.year,facts.lang&&name('language',facts.lang),...(facts.country||[]).slice(0,2).map(c=>name('region',c)),group.sources.length>1&&number(group.sources.length)+followText(group.tentative?' مصادر محتملة':' مصادر',group.tentative?' possible sources':' sources')].filter(Boolean).join(' · ');
    const line=(s,j)=>{
      const height=advertisedHeight(s.name),season=group.type==='series'?seasonParts(s.name).number:null;
      const more=[s.minutes&&number(s.minutes)+followText(' د',' min'),season!==null&&label('الموسم')+' '+number(season),s.extension&&s.extension.toUpperCase()].filter(Boolean).join(' · ');
      return `<button type="button" data-action="unified-open" data-group-index="${idx}" data-source-index="${j}" title="${e(s.name)}">${height?`<b>${QUALITIES.find(([k])=>k===String(height))?.[1]}</b>`:''}<span>${e(s.profileName)}</span>${more?`<small>${e(more)}</small>`:''}</button>`;
    };
    const lines=group.sources.map(line),picked=unified.picked.has(group.key);
    return `<article class="nova-unified-card${picked?' is-picked':''}" data-card="${idx}"><div class="nova-unified-poster"><button type="button" class="lib-open" data-action="unified-open" data-group-index="${idx}" data-source-index="0" aria-label="${e(group.name)}">${art?`<img src="${e(art)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="">`:icon(TYPE_ICONS[group.type])}</button>${coverScores.badge(primary,group.type)}<span class="nova-unified-pill">${e(label({movie:'فيلم',series:'مسلسل',live:'قناة'}[group.type]))}</span><input type="checkbox" class="lib-pick" data-pick="${idx}" aria-label="${e(followText('تحديد ','Select ')+group.name)}" ${picked?'checked':''}></div><div class="nova-unified-content"><strong dir="auto">${e(group.name)}</strong><p>${e(about)}</p><div class="nova-unified-provider-list">${lines.slice(0,3).join('')}${lines.length>3?`<details><summary>${e(followText('و','+')+number(lines.length-3)+followText(' مصادر كمان',' more'))}</summary>${lines.slice(3).join('')}</details>`:''}</div>${group.type==='movie'&&!group.tentative&&group.sources.length>1?`<button class="btn btn-primary" data-action="best-movie" data-group-index="${idx}">${e(followText('تشغيل أفضل نسخة','Play the best copy'))}</button>`:''}</div></article>`;
}
// A picture that does not answer leaves its place to the sign of the type.
document.addEventListener('error',ev=>{const box=ev.target.closest?.('.lib-open');if(box)box.innerHTML=icon(TYPE_ICONS[unified.groups[Number(box.dataset.groupIndex)]?.type]||'film');},true);
function libraryTools(){
  const title=followText('البحث في المكتبة','Search library');
  return libraryTabs()+'<section class="lib-health" aria-label="'+followText('صحة المكتبة','Library health')+'" hidden></section><section class="lib-index" id="libIndexLine" aria-label="'+followText('فهرسة القصص والممثلين','Stories and cast indexing')+'" hidden></section><section class="compact-library"><div class="library-bar"><input type="search" class="studio-select" id="unifiedQuery" aria-label="'+title+'" placeholder="'+title+'" value="'+e(app.search)+'">'+
    '<div class="lib-layout" role="group" aria-label="'+followText('طريقة العرض','View')+'">'+[['grid',followText('شبكة','Grid')],['list',followText('قائمة','List')]].map(([k,n])=>'<button type="button" data-action="lib-layout" data-layout="'+k+'">'+n+'</button>').join('')+'</div>'+
    '<button class="btn btn-secondary" data-action="lib-pick" aria-pressed="false">'+followText('تحديد','Select')+'</button>'+
    '<button class="btn btn-secondary" data-action="library-quality">'+followText('استكمال النواقص','Fill missing details')+'</button>'+
    '<button class="btn btn-secondary" data-action="library-reset" hidden>'+followText('مسح الفلاتر','Reset filters')+'</button></div></section>'+
    '<div class="lib-body"><details class="lib-side" '+(innerWidth>1000?'open':'')+'><summary>'+followText('الفلاتر','Filters')+'</summary><div></div></details><div class="lib-main"><div class="nova-unified-message" role="status"></div><div class="nova-unified-errors" hidden></div><div class="nova-unified-grid"></div><button class="btn btn-secondary load-more" data-action="unified-more" hidden></button></div></div>'+
    '<div class="lib-bulk" role="toolbar" aria-label="'+followText('العناوين المحددة','Selected titles')+'" hidden></div>';
}
function librarySummary(){
  const collection=smartLabels[unified.collection],f=unified.filters,name=libraryName(),unknown=followText('غير معروف','Unknown');
  return [unified.type!=='all'&&typeLabel(unified.type),collection&&followText(...collection),f.rating&&'★ '+f.rating+'+',
    ...f.quality.map(q=>QUALITIES.find(([k])=>k===q)?.[1]||followText('جودة مش مكتوبة','Quality not stated')),
    (f.from||f.to)&&(f.from||'…')+' – '+(f.to||'…'),...f.lang.map(c=>c==='unknown'?followText('اللغة: ','Language: ')+unknown:name('language',c)),...f.country.map(c=>c==='unknown'?followText('البلد: ','Country: ')+unknown:name('region',c)),
    f.missing.includes('story')&&followText('بلا نبذة','No story'),f.missing.includes('rating')&&followText('بلا تقييم','No rating'),
    unified.selectedProfiles.size!==app.profiles.length&&unified.selectedProfiles.size+'/'+app.profiles.length+followText(' اشتراكات',' subscriptions'),
    !unified.collapse&&followText('بدون تجميع','Ungrouped')].filter(Boolean).join(' · ');
}
/** Redraws the filters around whatever the person is typing or focusing in them. */
function paintSide(root){
  const panel=root.querySelector('.lib-side>div'),active=panel.contains(document.activeElement)?document.activeElement:null,draft=panel.querySelector('#smartName')?.value||'';
  const mark=active&&(active.id?'#'+active.id:active.dataset.unifiedProfile?`[data-unified-profile="${CSS.escape(active.dataset.unifiedProfile)}"]`:['action','facet','value','filter','rule'].filter(k=>active.dataset[k]!==undefined).map(k=>`[data-${k}="${CSS.escape(active.dataset[k])}"]`).join(''));
  const top=panel.scrollTop;
  panel.innerHTML=sideFilters({type:unified.type,filters:unified.filters,facets:unified.facets,open:unified.open,escape:e,text:followText,number,name:libraryName(),typeLabel,collections:smartPanel(),
    sources:unifiedScopeRows()+'<label class="nova-unified-check"><input id="unifiedCollapse" type="checkbox" '+(unified.collapse?'checked':'')+'> '+followText('كارت واحد لكل عمل','One card per title')+'</label>'});
  panel.scrollTop=top;if(draft)$('#smartName').value=draft;if(mark)panel.querySelector(mark)?.focus({preventScroll:true});
}
function paintPicked(root=$('#mainView')){
  const bar=root.querySelector('.lib-bulk');if(!bar)return;
  const n=unified.picked.size,grid=root.querySelector('.nova-unified-grid');grid.classList.toggle('is-picking',unified.picking);
  root.querySelector('[data-action=lib-pick]').setAttribute('aria-pressed',String(unified.picking));
  bar.hidden=!unified.picking;
  bar.innerHTML='<strong>'+number(n)+followText(' محدد',' selected')+'</strong>'+[['lib-pick-page',followText('حدد المعروض','Select shown'),'check'],['lib-bulk-fav',followText('للمفضلة','To favourites'),'heart'],['lib-bulk-list',followText('للقائمة','To playlist'),'listadd'],['lib-bulk-download',followText('تنزيل','Download'),'download'],['lib-pick',followText('إلغاء','Cancel'),'close']].map(([action,name,i])=>'<button type="button" class="btn btn-secondary" data-action="'+action+'" '+(n||['lib-pick','lib-pick-page'].includes(action)?'':'disabled')+'>'+icon(i)+' '+name+'</button>').join('');
}
function pickCard(idx,on){
  const g=unified.groups[idx];if(!g)return;
  if(on)unified.picked.set(g.key,g);else unified.picked.delete(g.key);
  const node=document.querySelector(`.nova-unified-card[data-card="${idx}"]`);node?.classList.toggle('is-picked',on);if(node)node.querySelector('.lib-pick').checked=on;
}
async function libraryAction(action,node){
  if(action==='lib-filter'){
    const {facet,value}=node.dataset;
    if(facet==='type')unified.type=value;else unified.filters={...unified.filters,[facet]:toggleValue(unified.filters[facet],value)};
    return searchUnifiedLibrary();
  }
  if(action==='lib-open'){unified.open[node.dataset.facet]=!unified.open[node.dataset.facet];return paintSide($('#mainView'));}
  if(action==='lib-layout'){unified.layout=node.dataset.layout;try{localStorage.setItem('azure.library.layout',unified.layout);}catch{}return renderUnifiedLibrary(unified.groups.length);}
  if(action==='lib-pick'){unified.picking=!unified.picking;if(!unified.picking){unified.picked.clear();document.querySelectorAll('.nova-unified-card.is-picked').forEach(n=>pickCard(Number(n.dataset.card),false));}return paintPicked();}
  if(action==='lib-pick-page'){const all=unified.groups.every(g=>unified.picked.has(g.key));unified.groups.forEach((g,i)=>pickCard(i,!all));return paintPicked();}
  const works=[...unified.picked.values()];if(!works.length)return;
  if(action==='lib-bulk-fav'){
    let added=0;
    for(const g of works){const s=g.sources[0],key=`${s.profile}:${s.type}:${s.id}`;if(g.sources.some(x=>app.favorites[`${x.profile}:${x.type}:${x.id}`]))continue;app.favorites[key]={type:s.type,item:safeSavedItem(s),profile:s.profile};added++;}
    saveLocal('nova.favorites',app.favorites);
    return toast(number(added)+followText(' اتضافوا للمفضلة',' added to favourites')+(added<works.length?' · '+number(works.length-added)+followText(' موجودين من قبل',' already there'):''));
  }
  if(action==='lib-bulk-list')return detailPicker(works.map(g=>({...g.sources[0]})));
  if(action==='lib-bulk-download')return askBulkDownload(works);
}
function askBulkDownload(works){
  if(!window.novaDesktop?.startBatchDownload)throw Error('تنزيل الفيديو يحتاج تشغيل Infinity Studio كتطبيق Windows.');
  const films=works.filter(g=>g.type==='movie'),shows=works.filter(g=>g.type==='series'),live=works.length-films.length-shows.length;
  if(!films.length&&!shows.length)return toast(followText('القنوات المباشرة مش بتتنزّل','Live channels cannot be downloaded'),true);
  if(films.length+shows.length>100)return toast(followText('اختار ١٠٠ عنوان بالكتير في المرة','Choose at most 100 titles at a time'),true);
  showPicker('تنزيل','<p>'+e([films.length&&number(films.length)+followText(' فيلم',' films'),shows.length&&number(shows.length)+followText(' مسلسل بكل حلقاته',' series with every episode'),live&&number(live)+followText(' قناة هتتساب',' channels are left out')].filter(Boolean).join(' · '))+'</p><p>'+followText('هتختار مجلد الحفظ مرة واحدة، والتنزيل هيمشي بالدور.','You choose the folder once; the files download in turn.')+'</p><button type="button" class="btn btn-primary" id="bulkGo">'+followText('كمّل','Continue')+'</button><p role="status"></p>');
  const button=$('#bulkGo'),status=button.nextElementSibling;
  button.onclick=async()=>{
    button.disabled=true;const links=[];let failed=0,done=0;const post=(url,body)=>request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    for(const g of [...films,...shows]){
      if(!button.isConnected)return;
      status.textContent=followText('بيجهّز الروابط… ','Preparing… ')+number(++done)+' / '+number(films.length+shows.length);
      const s=g.sources[0],art=historyArt(s);
      try{
        if(g.type==='movie'){const d=await post('/api/download-link',{profile:s.profile,type:'movie',id:s.id,ext:s.extension,name:s.name});links.push({name:d.name,url:d.url,format:d.format,meta:{art,title:s.name}});}
        else{const d=await post('/api/download-batch',{profile:s.profile,seriesId:s.id,family:true,name:g.name,season:''});links.push(...d.links.map(l=>({...l,meta:{art,series:g.name}})));}
      }catch{failed++;}
    }
    try{
      if(!links.length)throw Error(followText('مفيش عنوان من المحدد قابل للتنزيل','None of the selected titles can be downloaded'));
      if(links.length>3000)throw Error(followText('الدفعة أكبر من ٣٠٠٠ ملف. قلّل المسلسلات.','More than 3000 files. Choose fewer series.'));
      const out=await window.novaDesktop.startBatchDownload({links,meta:{}});if(out?.cancelled){button.disabled=false;status.textContent='';return;}
      $('#libraryPicker').close();toast(number(out.count)+followText(' ملف اتضافوا للتنزيلات',' files added to downloads')+(failed?' · '+number(failed)+followText(' عنوان ماتجهزش',' titles failed'):''));
    }catch(err){button.disabled=false;status.textContent=err.message;}
  };
}
function renderUnifiedLibrary(appendFrom=0) {
  if(app.view!=='unified'||libraryMode==='offline')return;
  const root=$('#mainView');
  if(!root.querySelector('.compact-library')){
    root.innerHTML=libraryTools();
    appendFrom=0;
  }
  const grid=root.querySelector('.nova-unified-grid'),status=root.querySelector('.nova-unified-message'),more=root.querySelector('[data-action="unified-more"]');
  const showing=unified.groups.length;
  if($('#unifiedQuery').value!==app.search)$('#unifiedQuery').value=app.search;
  const summary=librarySummary();
  root.querySelector('[data-action="library-reset"]').hidden=!(summary||app.search);
  const msg=unified.loading?followText('جار البحث…','Searching…'):!unified.selectedProfiles.size?followText('اختار اشتراك من الفلاتر','Select a subscription'):showing?number(showing)+' / '+number(unified.total)+followText(' عنوان',' titles'):followText('مفيش نتائج مطابقة','No results');
  status.textContent=[summary,msg].filter(Boolean).join(' · ');
  grid.setAttribute('aria-busy',String(unified.loading));
  grid.classList.toggle('is-list',unified.layout==='list');
  root.querySelectorAll('[data-action=lib-layout]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layout===unified.layout)));
  more.disabled=unified.loading;
  more.hidden=unified.next==null;
  paintPicked(root);
  if(unified.loading){
    if(!root.querySelector('.lib-side>div').childElementCount)paintSide(root);
    if(!showing){grid.replaceChildren();root.querySelector('.nova-unified-errors').hidden=true;}
    return;
  }
  paintSide(root);
  const strip=root.querySelector('.lib-health');strip.innerHTML=healthStrip(unified.health,{escape:e,text:followText,number});strip.hidden=!strip.childElementCount;
  strip.querySelectorAll('i').forEach(i=>i.style.setProperty('--part',i.dataset.part));
  const errors=unified.sources.filter(s=>s.error),notice=root.querySelector('.nova-unified-errors');
  notice.hidden=!errors.length;
  notice.textContent=followText('تعذّر تحميل ','Unavailable ')+errors.map(x=>x.name+' ('+typeLabel(x.type)+')').join('، ');
  if(appendFrom&&grid.childElementCount===appendFrom)grid.insertAdjacentHTML('beforeend',unified.groups.slice(appendFrom).map((g,i)=>libraryCard(g,i+appendFrom)).join(''));
  else grid.innerHTML=unified.groups.map(libraryCard).join('');
  more.textContent=followText('عرض المزيد','Show more')+' ('+number(unified.total-showing)+')';
}
let libraryAbort;
async function searchUnifiedLibrary(more=false) {
  if(app.view!=='unified'||libraryMode!=='online'||(more&&(unified.loading||unified.next==null)))return;
  clearTimeout(searchDelay);
  libraryAbort?.abort();
  libraryAbort=new AbortController();
  const seq=++unified.seq,offset=more?unified.next:0;
  if(!more){unified.groups=[];unified.sources=[];unified.total=0;unified.next=null;}
  if(!unified.selectedProfiles.size){unified.loading=false;renderUnifiedLibrary();return;}
  unified.loading=true;renderUnifiedLibrary();
  try{
    const data=await request(makeUrl('/api/library/works',{facets:'1',...filterQuery(unified.filters),collection:unified.collection||'',q:app.search.trim(),type:unified.type,profiles:[...unified.selectedProfiles].join(','),limit:48,offset,collapse:unified.collapse?'1':'0'}),{signal:libraryAbort.signal});
    if(app.view!=='unified'||unified.seq!==seq)return;
    unified.counts=data.counts;unified.facets=data.facets||{};if(data.health&&!app.search.trim())unified.health=data.health;
    if(more)unified.groups.push(...data.groups);else unified.groups=data.groups;
    unified.sources=data.sources;unified.total=data.total;unified.next=data.next;
  }catch(err){if(seq===unified.seq&&!libraryAbort.signal.aborted)toast(err.message,true);}
  finally{if(app.view==='unified'&&seq===unified.seq){unified.loading=false;renderUnifiedLibrary(offset);}}
}

function openUnifiedResult(groupIndex,sourceIndex) {
  const group=unified.groups[Number(groupIndex)];
  const item=group?.sources[Number(sourceIndex)];
  if(!item||!app.profiles.some(p=>p.id===item.profile))return;
  app.playbackSources = matchingSources(group.sources,item);
  app.playbackSourceFailed = new Set();
  // The active profile changes explicitly to the chosen source; all existing
  // details, playback, downloads and quick-M3U code paths remain unchanged.
  app.activeProfile=item.profile;
  localStorage.setItem('nova.activeProfile',app.activeProfile);
  $('#profileSelect').value=app.activeProfile;
  if(item.type==='live')return play(item,'live',item.id,item.extension);
  return showDetails(item,item.type);
}

function renderNoProfile() {
  $('#mainView').innerHTML=`<section class="library-welcome"><div class="welcome-copy">
    <h1>أضف اشتراكك الأول</h1><p>اربط اشتراك Xtream أو قائمة M3U لتظهر أفلامك ومسلسلاتك وقنواتك هنا.</p>
    <div class="feature-actions"><button class="btn btn-primary" data-action="profiles">${icon('plus')} ${e(t('addSubscription'))}</button>
    <button class="btn btn-ghost" data-action="go" data-view="downloads">${icon('download')} مدير التنزيلات</button></div></div></section>`;
}
async function loadHome() {
  if (!profile()) return renderNoProfile();
  const requestNo = ++app.requestNo;
  setLoading();
  const types = ['live', 'movie', 'series'];
  const results = await Promise.allSettled(types.map(t => getCatalog(t)));
  if (requestNo !== app.requestNo) return;
  app.homeLists = {};
  results.forEach((r, i) => app.homeLists[types[i]] = r.status === 'fulfilled' ? r.value : []);
  renderHome();
  const error = results.find(r => r.status === 'rejected');
  if (error) toast(`تعذر تحميل بعض الأقسام: ${error.reason.message}`, true);
}

function openWorkSource(row,group){
  if(!row||!app.profiles.some(p=>p.id===row.profile))return;
  app.activeProfile=row.profile;localStorage.setItem('nova.activeProfile',row.profile);$('#profileSelect').value=row.profile;
  app.playbackSources=matchingSources(group?.sources||[],row);app.playbackSourceFailed=new Set();
  return row.type==='live'?play(row,'live',row.id,row.extension):showDetails(row,row.type);
}
const workData=libraryMetadata(request,localStorage);
const {repair:repairs,edit:corrections}=workData;
function corrected(item,type,owner=app.activeProfile) {
  const key=owner+':'+type+':'+item.id;
  const patch=corrections[key];
  const repair=repairs[key];
  if(repair)item={...item,...repair,...(providerScore(item)?{rating:providerScore(item),ratingCredit:item.ratingCredit}:{}),...(item.plot?{plot:item.plot}:{}),...(item.logo?{logo:item.logo}:{})};
  return patch ? {...item,...patch,corrected:true,originalWork:item.originalWork||item} : item;
}
/** The person says which work this is; what was guessed or typed before gives way to that. */
function matchWork(){
  const {item,type}=app.currentDetail,owner=item.profile||app.activeProfile,key=owner+':'+type+':'+item.id;
  openWorkMatch({item,type,profile:owner,request,makeUrl,escape:e,label,safeImage:url=>settings.images?safeImage(url):'',icon,toast,corrected:Boolean(corrections[key]),onManual:editWork,async onDone(){
    if(corrections[key])await workData.save('edit',key,null);
    if(repairs[key])await workData.save('repair',key,null);
    coverScores.forget(item.id);
    if(app.view==='home')renderHome();else if(app.view===type)renderCatalog();
    showDetails(item.originalWork||item,type);
  }});
}
function editWork() {
  const {item,type}=app.currentDetail;
  const key=keyFor(type,item.id), owner=app.activeProfile;
  const dialog=document.createElement('dialog');
  dialog.className='work-editor';
  dialog.innerHTML=`<form><h2>تصحيح بيانات العمل</h2>
    <label>العنوان<input name="name" required maxlength="150"></label>
    <label>سنة الإصدار<input name="year" pattern="[0-9]{4}" dir="ltr"></label>
    <label>IMDb<input name="imdb" pattern="tt[0-9]{5,12}" dir="ltr"></label>
    <label>رابط البوستر<input name="logo" type="url" dir="ltr"></label>
    <label>النبذة<textarea name="plot" rows="3"></textarea></label>
    <div><button type="button" class="btn btn-secondary" id="matchTitle">بحث في المكتبة</button>
    <select aria-label="اختيار العمل" hidden></select></div>
    <div><button class="btn btn-primary">حفظ</button><button class="btn btn-ghost" type="button" id="undoMatch">استعادة بيانات المزود</button><button class="btn btn-ghost" type="button" id="cancelMatch">إلغاء</button></div></form>`;
  document.body.append(dialog);
  const form=dialog.querySelector('form'), choices=form.querySelector('select');
  function fill(row){
    for(const field of ['name','year','imdb','logo','plot']){
      form.elements.namedItem(field).value=row[field]||'';
    }
  }
  fill({...item,year:String(item.year||'').match(/\d{4}/)?.[0]||'',logo:safeImage(item.logo)});
  form.querySelector('#matchTitle').onclick=async()=>{
    const term=form.elements.namedItem('name').value.trim();
    if(!term)return;
    const rows=[];
    try{
      const data=await request(makeUrl('/api/library/works',{q:term,type,limit:60}));
      for(const group of data.groups||[]){
        if(group.type===type && cleanTitle(group.name).includes(cleanTitle(term))) rows.push({...group.sources[0],...group});
      }
    }catch{}
    if(!rows.length){toast('لم تظهر مطابقة، يمكنك إدخال البيانات يدويًا');return;}
    choices.replaceChildren(new Option('اختر العمل',''),...rows.map((row,i)=>new Option(row.name+' · '+(row.year||''),String(i))));
    choices.hidden=false;
    choices.onchange=()=>{if(choices.value!=='')fill(rows[Number(choices.value)]);};
  };
  const commit=async patch=>{
    if(owner!==app.activeProfile)return dialog.close();
    if(form.dataset.saving)return;
    form.dataset.saving='true';
    const buttons=[...form.querySelectorAll('button')];
    buttons.forEach(button=>button.disabled=true);
    try{await workData.save('edit',key,patch);}
    catch{toast('تعذر حفظ التصحيح',true);return;}
    finally{delete form.dataset.saving;buttons.forEach(button=>button.disabled=false);}
    if(!dialog.open||owner!==app.activeProfile)return;
    dialog.close();
    if(app.view==='home')renderHome();
    else if(app.view===type)renderCatalog();
    showDetails(item.originalWork||item,type);
  };
  form.onsubmit=event=>{
    event.preventDefault();
    const patch=Object.fromEntries(new FormData(form));
    patch.name=patch.name.trim();
    if(!patch.name || (patch.logo&&!safeImage(patch.logo)))return toast('راجع العنوان ورابط الصورة',true);
    patch.tmdb='';patch.rating='';patch.rating_5based='';patch.vote_average='';
    commit(patch);
  };
  form.querySelector('#cancelMatch').onclick=()=>dialog.close();
  form.querySelector('#undoMatch').onclick=()=>commit(null);
  dialog.onclose=()=>dialog.remove();
  dialog.showModal();
}
function shelfLayout(){
  const defaults=['continue','latest','movie','series','live','more','recent'];
  const saved=loadLocal('azure.layout.'+app.activeProfile,{});
  const order=[...new Set([...(saved.order||[]),...defaults])].filter(k=>defaults.includes(k));
  return {order,hidden:saved.hidden|| (settings.homeRecent?[]:['recent'])};
}
function configureHome(){
  const layout=shelfLayout(),host=$('#homeLayout');
  const titles={latest:homeWords()[0],continue:t('continueWatching'),movie:typeLabel('movie'),series:typeLabel('series'),live:typeLabel('live'),more:label('مقترحات لك'),recent:t('navRecent')};
  function move(from,to){
    if(from<0||to<0||to>=layout.order.length)return;
    layout.order.splice(to,0,layout.order.splice(from,1)[0]);
    saveLocal('azure.layout.'+app.activeProfile,layout);draw();
  }
  function draw(){
    host.replaceChildren();
    layout.order.forEach((id,index)=>{
      const row=document.createElement('div');
      row.draggable=true;
      row.innerHTML=`<label><input type="checkbox"> ${e(titles[id])}</label><button type="button" aria-label="لأعلى">↑</button><button type="button" aria-label="لأسفل">↓</button>`;
      const input=row.querySelector('input');
      input.checked=!layout.hidden.includes(id);
      input.onchange=()=>{
        layout.hidden=layout.hidden.filter(k=>k!==id);
        if(!input.checked)layout.hidden.push(id);
        saveLocal('azure.layout.'+app.activeProfile,layout);
      };
      row.ondragstart=ev=>ev.dataTransfer.setData('application/x-azure-shelf',id);
      row.ondragover=ev=>ev.preventDefault();
      row.ondrop=ev=>{ev.preventDefault();move(layout.order.indexOf(ev.dataTransfer.getData('application/x-azure-shelf')),index);};
      const [up,down]=row.querySelectorAll('button');
      up.disabled=index===0;down.disabled=index===layout.order.length-1;
      up.onclick=()=>move(index,index-1);down.onclick=()=>move(index,index+1);
      host.append(row);
    });
  }
  draw();
}
function historyArt(item) {
  return [item.logo,item.cover,item.cover_big,item.movie_image,item.stream_icon,item.poster,...[].concat(item.backdrop_path || [])].map(safeImage).find(Boolean) || '';
}
function previewMarkup(item,type) {
  if (!settings.cardPreview || app.view!=='home' || !['movie','series'].includes(type)) return '';
  const plot = [item.plot,item.overview,item.description].find(v=>typeof v==='string' && v.trim()) || '';
  return `<span class="home-preview" data-owner="${e(item.profile||app.activeProfile)}" data-work-id="${e(item.id)}" data-ext="${e(item.extension||'mp4')}" data-name="${e(item.name)}" data-kind="${e(type)}" data-year="${e(item.year||'')}" dir="auto">${e(plot)}</span>`;
}
const previewCache = new Map();
let previewTimer,previewController;
function stopStory(){
  clearTimeout(previewTimer);
  previewController?.abort();
  previewController=null;
}
const CLIP_SECONDS=20;
let clipSession;
function stopClip(){
  if(!clipSession)return;
  const {video,timer,late,line,controller,observer}=clipSession;
  clipSession=null;
  clearTimeout(timer);clearTimeout(late);line?.remove();
  controller.abort();
  observer?.disconnect();
  if(!video)return;
  video.pause();
  video.removeAttribute('src');
  video.load();
  video.remove();
}
/** A preview takes a connection from the subscription: never beside a download. */
const downloading=()=>[...localDownloads.values()].some(d=>['starting','downloading','recording','running'].includes(d.status||d.state));
function scheduleClip(card,box){
  stopClip();
  if(!settings.motionPreview || !settings.animations || matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const controller=new AbortController();
  const session=clipSession={controller};
  card.addEventListener('pointerleave',stopClip,{once:true,signal:controller.signal});
  const ready=()=>clipSession===session && card.isConnected && card.matches(':hover') &&
    !document.hidden && !app.currentPlayback && !downloading() && !app.currentDetail && app.view==='home';
  session.timer=setTimeout(async()=>{
    if(clipSession!==session)return;
    if(!ready())return stopClip();
    session.observer=new MutationObserver(()=>{
      if(clipSession===session && !card.isConnected)stopClip();
    });
    session.observer.observe($('#mainView'),{childList:true,subtree:true});
    const {owner,kind,workId,ext}=box.dataset;
    let id=workId,extension=ext;
    try{
      if(kind==='series' && app.profiles.find(p=>p.id===owner)?.kind!=='m3u'){
        const data=await request(makeUrl('/api/info',{profile:owner,type:kind,id}),{signal:controller.signal});
        const first=flattenEpisodes(data.episodes||{})[0];
        if(!first)throw Error('No episode');
        id=first.id;
        extension=first.container_extension;
      }
      if(!ready()){if(clipSession===session)stopClip();return;}
      const video=session.video=document.createElement('video');
      video.muted=true;
      video.playsInline=true;
      video.className='hover-film';
      video.setAttribute('aria-hidden','true');
      let from=null;
      // From inside the work, past the opening titles, when its length is known.
      video.onloadedmetadata=()=>{if(Number.isFinite(video.duration)&&video.duration>180)video.currentTime=Math.min(video.duration*.2,900);};
      video.onplaying=()=>{if(video.seeking)return;clearTimeout(session.late);from??=video.currentTime;video.classList.add('show');line.classList.add('show');};
      video.onseeked=()=>{if(!video.paused)video.onplaying();};
      video.ontimeupdate=()=>{if(from===null)return;const part=(video.currentTime-from)/CLIP_SECONDS;line.style.setProperty('--part',Math.min(1,Math.max(0,part)));if(part>=1&&clipSession===session)stopClip();};
      const line=session.line=document.createElement('span');line.className='clip-line';line.setAttribute('aria-hidden','true');
      // Slow to answer: give the connection back and keep the moving poster.
      session.late=setTimeout(()=>{if(clipSession===session)stopClip();},9000);
      video.onended=video.onerror=()=>{if(clipSession===session)stopClip();};
      video.src=makeUrl('/api/play',{profile:owner,type:kind,id,ext:extension||'mp4'});
      const art=card.querySelector('.poster,.home-work-poster')||card;art.append(video,line);
      await video.play();
    }catch{if(clipSession===session)stopClip();}
  },700);
}
document.addEventListener('pointerdown',stopClip,true);
document.addEventListener('keydown',stopClip,true);
document.addEventListener('visibilitychange',()=>{stopStory();stopClip();});
window.addEventListener('blur',()=>{stopStory();stopClip();});
function schedulePreview(event) {
  const card=event.target.closest('.media-card,.azure-home-work');
  const box=card?.querySelector('.home-preview');
  if(!box || card.contains(event.relatedTarget))return;
  if(event.type==='pointerover' && event.pointerType==='mouse')scheduleClip(card,box);
  stopStory();
  if(box.textContent)return;
  const controller=previewController=new AbortController();
  const {signal}=controller;
  const leave=()=>{if(controller===previewController)stopStory();};
  if(event.type==='pointerover')card.addEventListener('pointerleave',leave,{once:true,signal});
  else card.addEventListener('focusout',ev=>{if(!card.contains(ev.relatedTarget))leave();},{signal});
  previewTimer=setTimeout(async()=>{
    if(signal.aborted || !card.isConnected || !card.matches(':hover,:focus-within'))return leave();
    const args={title:box.dataset.name,type:box.dataset.kind,year:box.dataset.year,lang:settings.language,profile:box.dataset.owner||'',id:box.dataset.workId||''};
    const key=JSON.stringify(args);
    try {
      let plot=previewCache.get(key);
      if(!plot){
        const result=await request(makeUrl('/api/story',args),{signal});
        plot=result.story?.plot;
        if(signal.aborted||!box.isConnected)return;
        if(!plot)plot=(await request(makeUrl('/api/ratings',args),{signal})).plot;
        if(plot){previewCache.set(key,plot);if(previewCache.size>200)previewCache.delete(previewCache.keys().next().value);}
      }
      if(!signal.aborted && box.isConnected && plot)box.textContent=plot;
    }catch{}finally{leave();}
  },350);
}
document.addEventListener('pointerover',schedulePreview);
document.addEventListener('focusin',schedulePreview);
function homeWorkCard(g,i){
  const image=settings.images?safeImage(g.logo):'';
  return '<button type="button" class="azure-home-work" data-action="home-work" data-work="'+i+'">'+'<div class="home-work-poster">'+coverScores.badge({...g.sources[0],...g},g.type)+(image?'<img loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" src="'+e(image)+'">':'<span>'+icon(TYPE_ICONS[g.type])+'</span>')+'<span class="play-circle" data-action="home-work-play" data-work="'+i+'">'+icon('play')+'</span></div><strong dir="auto">'+e(g.name)+'</strong><small class="'+(g.reason?'taste-why':'')+'" title="'+e(g.reason||'')+'">'+e([g.year,g.reason||g.sources[0].profileName].filter(Boolean).join(' · '))+'</small>'+previewMarkup({...g.sources[0],...g},g.type)+'</button>';
}
const hiddenTaste=()=> 'azure.hiddenPicks.v1.'+app.activeProfile;
const pickKey=g=>JSON.stringify([g.type,cleanTitle(g.name),String(g.year||'')]);
function manageTaste(){
  const hidden=loadLocal(hiddenTaste(),[]);
  const row=(name,action,i)=>'<p class="taste-row"><strong dir="auto">'+e(name)+'</strong><button class="btn btn-secondary" data-action="'+action+'" data-index="'+i+'">'+(action==='pick-hide'?followText('مش مهتم','Not interested'):followText('استرجاع','Restore'))+'</button></p>';
  showPicker(followText('تخصيص المقترحات','Tune suggestions'),(app.homeWorks||[]).map((g,i)=>g.reason?row(g.name,'pick-hide',i):'').join('')+
    (hidden.length?'<h3>'+followText('أعمال مخفية','Hidden titles')+'</h3>'+hidden.map((g,i)=>row(g.name,'pick-restore',i)).join(''):''));
}
async function loadHomeWorks(host,exclude){
  const seen=new Set(),rows=[],owner=app.activeProfile;
  function record(row,favorite,index){
    if(!row.item||row.type==='live'||row.profile!==owner)return;
    seen.add(row.type+'|'+cleanTitle(row.item.name));
    const state=row.type==='series'?app.seriesProgress[row.profile+':'+row.item.id]:app.progressMeta[row.key];
    rows.push({item:row.item,state,favorite,index});
  }
  if(settings.personalPicks){
    for(const row of Object.values(app.favorites))record(row,true,0);
    app.recent.filter(row=>row.profile===owner).forEach((row,index)=>record(row,false,index));
  }
  const {weights,examples}=tasteOf(rows);
  const hidden=new Set(settings.personalPicks?loadLocal(hiddenTaste(),[]).map(x=>x.key):[]);
  const allowed=g=>Array.isArray(g.sources)&&g.sources.length&&!g.sources.some(s=>s.profile===owner&&exclude.has(s.type+':'+s.id));
  async function candidates(type){
    if(!weights.size)return [];
    const params=new URLSearchParams({type,limit:'96'});
    for(const [genre,w] of weights)params.append('taste',w+':'+genre);
    const picks=[],unique=new Set();
    do{
      const page=await request('/api/library/works?'+params);
      if(!host.isConnected||owner!==app.activeProfile)return [];
      for(const g of page.groups){
        const key=pickKey(g);
        if(unique.has(key)||hidden.has(key)||!allowed(g)||seen.has(g.type+'|'+cleanTitle(g.name)))continue;
        const {genre,score}=matchTaste(g.sources,weights);
        const example=examples.get(genre);
        if(!example)continue;
        unique.add(key);
        const tag=Object.hasOwn(smartLabels,genre)?followText(...smartLabels[genre]):genre;
        const reason=tag+' · '+(example.favorite?followText('من مفضّلاتك','You favourited'):followText('لأنك شاهدت','You watched'))+' «'+example.name+'»';
        picks.push({...g,reason,rank:score,genre});
      }
      if(page.next==null||picks.length>=8)break;
      params.set('offset',page.next);
    }while(true);
    return picks;
  }
  const [library,movies,shows]=await Promise.all([
    app.profiles.length>1?request(makeUrl('/api/library/works',{type:'movie',limit:24})).catch(()=>null):null,
    candidates('movie').catch(()=>[]),candidates('series').catch(()=>[])]);
  if(!host.isConnected||owner!==app.activeProfile)return;
  const picked=diverse([...movies,...shows]);
  const shown=new Set(picked.map(g=>cleanTitle(g.name)));
  const all=(library?.groups||[]).filter(g=>allowed(g)&&!shown.has(cleanTitle(g.name))).slice(0,10);
  app.homeWorks=[...picked,...all];
  host.innerHTML=homeShelf(label('مقترحات لك'),picked.map(homeWorkCard).join(''),'')+homeShelf(label('أفلام من كل الاشتراكات'),all.map((g,i)=>homeWorkCard(g,i+picked.length)).join(''),'unified');
  if(picked.length||hidden.size){
    const button=document.createElement('button');
    button.className='btn btn-secondary';button.dataset.action='pick-manage';
    button.textContent=followText('تخصيص المقترحات','Tune suggestions');
    (picked.length?host.querySelector('.shelf-actions'):host).prepend(button);
  }
  observeShelves();
}
// Home: big shortcut tiles to each section, with the real catalog counts.
function royalLaunch(){
  const tiles=[['live','tv',t('navLive')],['movie','film',t('navMovie')],['series','series',t('navSeries')],['unified','list',t('navUnified')],['favorites','heart',t('navFavorites')]];
  return `<section class="royal-launch" aria-label="${e(label('اختصارات الأقسام'))}">${tiles.map(([view,glyph,name])=>{
    const count=['live','movie','series'].includes(view)?app.homeLists[view]?.length:null;
    return `<button type="button" class="royal-tile" data-action="go" data-view="${view}"><span class="royal-tile-icon">${icon(glyph)}</span><strong>${e(name)}</strong>${count?`<small>${number(count)}</small>`:''}</button>`;
  }).join('')}</section>`;
}
// Home: the ten best-rated movies and series by provider rating, with rank numerals.
function royalTopShelf(){
  const ranked=['movie','series'].flatMap(type=>(app.homeLists[type]||[]).map(item=>({type,item})))
    .filter(row=>Number(row.item.rating)>0).sort((a,b)=>Number(b.item.rating)-Number(a.item.rating)).slice(0,10);
  if(ranked.length<3)return '';
  const html=ranked.map((row,i)=>`<div class="royal-rank" data-rank="${i+1}"><b aria-hidden="true">${i+1}</b>${card(corrected(row.item,row.type),row.type)}</div>`).join('');
  return homeShelf(label('الأعلى تقييمًا'),html,'').replace('library-shelf ','library-shelf royal-top-shelf ');
}
function homeShelf(title, html, view, compact=false) {
  if(!html)return '';
  return `<section class="nova-home-section library-shelf ${compact?'resume-shelf':''}">
    <div class="section-heading"><h2>${e(title)}</h2><div class="shelf-actions">
    ${view?`<button class="link-button" data-action="go" data-view="${e(view)}">${e(label('عرض الكل'))}</button>`:''}
    <div class="shelf-paging" hidden><button type="button" data-shelf-step="-1" aria-label="${e(label('السابق'))}">${icon('chevron')}</button><button type="button" data-shelf-step="1" aria-label="${e(label('التالي'))}">${icon('chevron')}</button></div></div></div>
    <div class="nova-home-shelf" tabindex="0" role="group" aria-label="${e(title)}">${html}</div></section>`;
}
function refreshShelf(shelf) {
  const paging=shelf.closest('.library-shelf')?.querySelector('.shelf-paging');
  if(!paging)return;
  const available=shelf.scrollWidth-shelf.clientWidth;
  const at=Math.abs(shelf.scrollLeft);
  if(paging.hidden!==(available<=3))paging.hidden=available<=3;
  const prev=paging.firstElementChild,next=paging.lastElementChild;
  if(prev.disabled!==(at<=2))prev.disabled=at<=2;
  if(next.disabled!==(at>=available-2))next.disabled=at>=available-2;
}
let shelfObserver;
function observeShelves(){
  shelfObserver?.disconnect();
  if(typeof ResizeObserver==='function')shelfObserver=new ResizeObserver(rows=>rows.forEach(row=>refreshShelf(row.target)));
  document.querySelectorAll('.library-shelf .nova-home-shelf').forEach(shelf=>{
    refreshShelf(shelf);shelfObserver?.observe(shelf);
  });
}
const pendingShelves=new WeakSet();
function scheduleShelfRefresh(shelf){
  if(pendingShelves.has(shelf))return;
  pendingShelves.add(shelf);
  requestAnimationFrame(()=>{
    pendingShelves.delete(shelf);
    if(shelf.isConnected)refreshShelf(shelf);
  });
}
$('#mainView').addEventListener('scroll',ev=>{
  if(ev.target.matches?.('.nova-home-shelf'))scheduleShelfRefresh(ev.target);
},{capture:true,passive:true});
$('#mainView').addEventListener('click',ev=>{
  const button=ev.target.closest('[data-shelf-step]');if(!button)return;
  const shelf=button.closest('.library-shelf').querySelector('.nova-home-shelf');
  const direction=getComputedStyle(shelf).direction==='rtl'?-1:1;
  const motion=settings.animations&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  shelf.scrollBy({left:direction*Number(button.dataset.shelfStep)*shelf.clientWidth*.86,behavior:motion?'smooth':'auto'});
});
function watchLine(state){
  const parts=[];
  if(state.upNext)parts.push(label('الحلقة التالية'));
  if(state.title)parts.push(state.title);
  if(state.season)parts.push(label('الموسم')+' '+number(state.season));
  if(state.episode)parts.push(label('الحلقة')+' '+number(state.episode));
  const min=Math.ceil((state.duration-state.position)/60);
  if(min>0)parts.push(label('الوقت المتبقي')+' '+new Intl.NumberFormat(settings.language,{style:'unit',unit:'minute',unitDisplay:'short'}).format(min));
  return parts.join(' · ');
}
function resumeTile(row){
  const {type}=row, item=corrected(row.item,type), state=resumeRecord(row,app.progressMeta,app.seriesProgress);
  const picture=settings.images?(safeImage(state?.art)||historyArt(item)):'',visual=progressVisual(state);
  return `<button class="resume-tile" data-action="card-play" data-resume="true" data-type="${e(type)}" data-id="${e(item.id)}"><span class="resume-art">${icon(TYPE_ICONS[type])}${picture?`<img loading="lazy" decoding="async" src="${e(picture)}" alt="" referrerpolicy="no-referrer">`:''}</span>
    <span class="resume-copy"><strong dir="auto">${e(item.name)}</strong><small>${e(watchLine(state))}</small><progress value="${visual.percent}" max="100" aria-label="${e(t('continueWatching'))}"></progress></span><span class="resume-play">${icon('play')}</span></button>`;
}
function homeWords(){
  const words={ar:['أضيف حديثًا','تمت المشاهدة','الحلقات المكتملة'],en:['Recently added','Watched','Episodes watched'],fr:['Ajouts récents','Vu','Épisodes vus'],es:['Recién añadido','Visto','Episodios vistos'],it:['Aggiunti di recente','Visto','Episodi visti']};
  return words[settings.language]||words.en;
}
function spotlightTabs(chosen){
  const deck=app.spotlights||[];
  if(deck.length<2)return '';
  const head=app.spotTitle||label('التالي');
  return '<div class="up-next"><h2>'+e(head)+'</h2><div class="spot-tabs" role="group" aria-label="'+e(head)+'">'+deck.map((entry,i)=>{
    const {item,type}=entry,name=plainTitle(item.name),state=resumeRecord(entry,app.progressMeta,app.seriesProgress),art=settings.images?(safeImage(state?.art)||historyArt(item)):'';
    const kind=[label(type==='movie'?'فيلم':type==='series'?'مسلسل':'مباشر'),/\d{4}/.exec(item.year||'')?.[0],entry.minutes&&number(entry.minutes)+followText(' د',' min')].filter(Boolean).join(' · ');
    const picture=art?'<img class="clip-air" src="'+e(art)+'" alt="" decoding="async" referrerpolicy="no-referrer"><img class="clip-poster" src="'+e(art)+'" alt="" decoding="async" referrerpolicy="no-referrer">':'';
    return '<button type="button" data-spot="'+i+'" aria-label="'+e(name)+'" title="'+e(name)+'" aria-pressed="'+(entry===chosen)+'"><span class="stage-face">'+icon(TYPE_ICONS[type])+picture+'<span class="next-copy"><strong dir="auto">'+e(name)+'</strong><small>'+e(kind)+'</small></span>'+(state?'<progress value="'+progressVisual(state).percent+'" max="100" aria-hidden="true"></progress>':'')+'</span></button>';
  }).join('')+'</div>'+[[-1,followText('السابق','Previous')],[1,followText('التالي','Next')]].map(([by,name])=>'<button type="button" class="deck-turn" data-turn="'+by+'" aria-label="'+e(name)+'">'+icon('chevron')+'</button>').join('')+'</div>';
}
$('#mainView').addEventListener('click',event=>{
  const turner=event.target.closest('.deck-turn');if(turner){deckStage?.turn(Number(turner.dataset.turn));return;}
  const node=event.target.closest('[data-spot]');
  if(!node||app.view!=='home')return;
  const next=app.spotlights?.[Number(node.dataset.spot)];
  if(!next)return;
  // Pointing at a poster has already brought its scene; choosing it goes inside.
  showSpotlight(next);
  if(next.type==='live')return void play(next.item,'live');
  return void showDetails(next.item,next.type);
});
let spotTimer,spotAt='',spotOver=null;
// Only a pointer that really moves chooses a card, not one that rests where a card slides or the page opens.
$('#mainView').addEventListener('pointermove',event=>{
  const at=event.screenX+','+event.screenY;if(at===spotAt)return;spotAt=at;
  const node=event.target.closest?.('[data-spot]')||null;if(deckStage?.busy||node===spotOver)return;spotOver=node;if(node)pointSpot(event);
},{passive:true});
const pointSpot=event=>{
  const node=event.target.closest?.('[data-spot]');if(!node||app.view!=='home'||deckStage?.busy)return;clearTimeout(spotTimer);
  spotTimer=setTimeout(()=>{const next=app.spotlights?.[Number(node.dataset.spot)];if(node.isConnected&&next&&next!==app.featured)showSpotlight(next);},event.type==='focusin'?0:110);
};
$('#mainView').addEventListener('focusin',pointSpot);
$('#mainView').addEventListener('pointerout',event=>{if(event.target.closest?.('[data-spot]')&&!event.relatedTarget?.closest?.('[data-spot]')){clearTimeout(spotTimer);spotOver=null;}});
let deckStage,deckBox;
/** Puts the films in the sliding row, then gives each its wide picture and drawn title as they become known. */
function layDeck(){
  const box=$('#mainView .spot-tabs');if(!box)return;
  if(box!==deckBox){deckBox=box;const room=()=>Math.max(180,Math.min(300,innerWidth*.165,innerHeight*.3));deckStage=slidingRow(box,{rtl:()=>document.documentElement.dir!=='ltr',still:stillScreen,size:()=>({card:room(),ratio:.5625}),onturn:i=>{clearTimeout(spotTimer);spotOver=null;const next=app.spotlights?.[i];if(next)showSpotlight(next);}});deckStage.start(app.spotlights.indexOf(app.featured));void dressDeck(box);}
  else deckStage.lay();
}
async function dressDeck(box,again=6){
  const owner=app.activeProfile,deck=app.spotlights;let later=false;
  for(const [i,{item,type}] of deck.entries()){
    const art=await artFor(item,type,owner);if(box!==deckBox||app.spotlights!==deck||!box.isConnected)return;
    later||=Boolean(art.later);const face=box.querySelector('[data-spot="'+i+'"] .stage-face');if(!face||face.dataset.art===(art.wide||'')+art.logo)continue;face.dataset.art=(art.wide||'')+art.logo;face.querySelectorAll('.clip-wide,.clip-logo').forEach(x=>x.remove());
    const add=(src,cls,mark)=>{const p=new Image();p.alt='';p.decoding='async';p.referrerPolicy='no-referrer';p.className=cls;p.src=src;p.decode().then(()=>{face.querySelector('.next-copy').before(p);face.classList.add(mark);},()=>{});};
    if(art.clip||art.wide)add(art.clip||art.wide,'clip-wide','has-wide');if(art.logo)add(art.logo,'clip-logo','has-logo');
  }
  if(later&&again)setTimeout(()=>{if(box!==deckBox||!box.isConnected||app.spotlights!==deck)return;void dressDeck(box,again-1);if(app.view==='home')paintSpotlight();},10000);
}
addEventListener('resize',()=>{if(app.view==='home')layDeck();});
const stillScreen=()=>!settings.animations||matchMedia('(prefers-reduced-motion: reduce)').matches;
// The wide picture, drawn title and clean poster of a title, asked once. The subscription's own wide picture is second.
const artRows=new Map(),artKey=(item,type,owner)=>owner+':'+type+':'+item.id;
const wideOf=item=>settings.images?bigger([].concat(item?.backdrop_path||[]).map(safeImage).find(Boolean),true):'';
const artNow=(item,type,owner=app.activeProfile)=>settings.images&&artRows.get(artKey(item,type,owner))?.now||{wide:wideOf(item)};
function artFor(item,type,owner=app.activeProfile){
  if(!settings.images||!['movie','series'].includes(type))return Promise.resolve({});
  const key=artKey(item,type,owner);let row=artRows.get(key);if(row)return row.wait;
  const ask=query=>request(makeUrl('/api/artwork',{type,...query}));
  row={now:null,wait:null};artRows.set(key,row);if(artRows.size>400)artRows.delete(artRows.keys().next().value);
  row.wait=(async()=>{
    let art={},failed=false;const imdb=String(item.imdb||'');
    // What the person corrected by hand is not looked up under its old name.
    if(!item.corrected||imdb)art=await ask(imdb?{imdb}:{profile:owner,id:item.id}).catch(()=>{failed=true;return {};});
    if(!art.wide&&!art.fixed&&!item.corrected){
      const info=(await request(makeUrl('/api/info',{profile:owner,type,id:item.id,title:item.name})).catch(()=>{failed=true;return null;}))?.info||{},own=[info.imdb_id,info.imdb].map(String).find(x=>/^tt\d+$/.test(x));
      if(own&&!imdb&&!art.logo)art={...art,...await ask({imdb:own}).catch(()=>({}))};
      if(!art.wide)art={...art,wide:wideOf(info)||wideOf(item)};
    }
    // A library that is still being read is asked again in a while.
    if(failed||art.later)setTimeout(()=>{if(artRows.get(key)===row)artRows.delete(key);},failed?30000:8000);
    return row.now=art;
  })();
  return row.wait;
}
let homeViews,homeStage;
/** Draws the picture behind the featured title, and the wide one when it is known. */
function paintSpotlight(instant=false,from=false){
  const chosen=app.featured,stage=$('#mainView .home-scene');if(!chosen||!stage)return;
  if(stage!==homeStage){homeStage=stage;homeViews=pictures(stage,{still:stillScreen});}
  const {item,type}=chosen,owner=app.activeProfile,state=resumeRecord(chosen,app.progressMeta,app.seriesProgress),poster=settings.images?bigger(historyArt(item)||safeImage(state?.art)):'',at=type+item.id;
  const draw=(art,more)=>{homeViews.set({poster:art.poster||poster,wide:art.wide,clip:art.clip},{at,...more});wearLogo($('#mainView .is-living h1'),art.logo);};
  const known=artNow(item,type,owner),tab=from&&$('#mainView [data-spot="'+app.spotlights?.indexOf(chosen)+'"]')?.getBoundingClientRect();
  draw(known,{instant,from:tab&&{x:tab.left+tab.width/2,y:tab.top+tab.height/2}});layDeck();
  if(type!=='live')void artFor(item,type,owner).then(art=>{if(app.featured===chosen&&homeStage===stage&&stage.isConnected)draw(art);});
}
/** The words change in place, so the posters under them stay where they are. */
function showSpotlight(next){
  if(next===app.featured)return;app.featured=next;
  const section=$('#mainView .library-feature'),copy=section?.querySelector('.feature-copy');if(!copy)return;
  copy.outerHTML=spotlightCopy(next);section.setAttribute('aria-label',plainTitle(next.item.name));
  for(const b of section.querySelectorAll('[data-spot]'))b.setAttribute('aria-pressed',String(app.spotlights[Number(b.dataset.spot)]===next));
  deckStage?.choose(app.spotlights.indexOf(next));
  paintSpotlight(false,true);
}
const dayWords=()=>{const w={ar:['قصيرة على قد وقتك','سهرة الليلة'],en:['Short ones for today','For tonight'],fr:['Courts pour la journée',"Pour ce soir"],es:['Cortas para hoy','Para esta noche'],it:['Brevi per oggi','Per stasera']};return (w[settings.language]||w.en)[partOfDay(new Date().getHours())==='day'?0:1];};
/** By day the deck offers short films, in the evening long ones, once the library knows their length. */
function dayDeck(skip){
  const part=partOfDay(new Date().getHours()),key=app.activeProfile+'|'+part;
  if(app.day?.key===key&&app.day.rows){
    const first=app.featured,seen=new Set([...skip,...Object.entries(app.progressMeta).filter(([,m])=>progressVisual(m).complete).map(([k])=>k.replace(app.activeProfile+':',''))]);
    const rows=pickForNow(app.day.rows,{profile:app.activeProfile,skip:seen,seed:new Date().toDateString()});
    if(first&&rows.length>=3){app.spotlights=[first,...rows.map(r=>({...r,item:corrected(r.item,r.type)}))];app.spotTitle=dayWords();return true;}
    return false;
  }
  if(app.day?.key===key)return false;
  const day=app.day={key,rows:null},owner=app.activeProfile;
  setTimeout(()=>request('/api/ai/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q:'-',plan:dayPlan(part)})}).then(r=>{
    day.rows=r.rows||[];if(app.day!==day||app.view!=='home'||app.activeProfile!==owner||app.search.trim())return;
    const strip=$('#mainView .up-next'),first=app.spotlights?.[0];if(!strip||app.featured!==first||strip.matches(':hover,:focus-within'))return;
    if(dayDeck(skip)){strip.outerHTML=spotlightTabs(app.featured);layDeck();}
  }).catch(()=>{if(app.day===day)app.day=null;}),900);
  return false;
}
// Any other poster that is pointed at lends the page its colours.
const homeAir=document.createElement('div');homeAir.id='homeAir';homeAir.setAttribute('aria-hidden','true');document.body.prepend(homeAir);
let airTimer,airSource='';
function breathe(src){
  if(src===airSource)return;airSource=src;
  for(const old of homeAir.children){old.classList.remove('is-on');setTimeout(()=>old.remove(),1000);}
  if(!src)return;const i=new Image();i.alt='';i.referrerPolicy='no-referrer';i.src=src;i.decode().then(()=>{if(airSource!==src)return;homeAir.append(i);void i.offsetWidth;i.classList.add('is-on');},()=>{});
}
const pointAir=event=>{
  if(!settings.images||app.view!=='home')return;const card=event.target.closest?.('.media-card,.resume-tile,.azure-home-work'),src=card?.querySelector('img')?.currentSrc||'';clearTimeout(airTimer);
  airTimer=setTimeout(()=>breathe(app.view==='home'?src:''),src?160:500);
};
$('#mainView').addEventListener('pointerover',pointAir);$('#mainView').addEventListener('focusin',pointAir);
function spotlightCopy(chosen){
  const {item,type}=chosen, state=resumeRecord(chosen,app.progressMeta,app.seriesProgress);
  const context=[type==='movie'?label('فيلم'):type==='series'?label('مسلسل'):label('مباشر'),/\d{4}/.exec(item.year||'')?.[0],chosen.minutes&&number(chosen.minutes)+followText(' د',' min'),item.genre].filter(Boolean).join(' · ');
  return `<div class="feature-copy"><div class="feature-context">${icon(state?'clock':TYPE_ICONS[type])}<span>${e(state?t('continueWatching'):label('من مكتبتك'))}</span></div>
    <h1 dir="auto">${e(plainTitle(item.name))}</h1><p class="feature-meta">${providerScore(item)?`<b class="spot-score" dir="ltr">★ ${providerScore(item).toFixed(1)}</b> `:''}${e(context)}</p>
    ${item.plot?`<p class="feature-intro" dir="auto">${e(String(item.plot).slice(0,380))}</p>`:''}
    ${state?`<div class="feature-progress"><progress value="${progressVisual(state).percent}" max="100" aria-label="${e(t('continueWatching'))}"></progress><small>${e(watchLine(state))}</small></div>`:''}
    <div class="feature-actions"><button type="button" class="btn btn-primary" data-action="featured-play">${icon('play')}${e(label(state?'استكمال المشاهدة':'تشغيل الآن'))}</button>
    ${type!=='live'?`<button type="button" class="btn btn-ghost" data-action="featured-open">${icon('info')}${e(type==='series'?smartText('ادخل جوه المسلسل','Step inside'):smartText('ادخل جوه الفيلم','Step inside'))}</button>`:''}</div></div>`;
}
function homeSpotlight(chosen){
  if(!chosen)return '';
  return `<section class="nova-featured library-feature is-living" aria-label="${e(plainTitle(chosen.item.name))}"><div class="home-scene scene-art" aria-hidden="true"></div>${spotlightCopy(chosen)}${spotlightTabs(chosen)}</section>`;
}
const followText=(ar,en)=>settings.language==='en'?en:ar;
const followKey=owner=>'azure.follow.v1.'+owner;
const follows=owner=>loadLocal(followKey(owner),[]);
const watching=id=>follows(app.activeProfile).find(r=>r.id===String(id));
function saveFollow(owner,id,row){
  const list=follows(owner).filter(r=>r.id!==String(id));
  if(row)list.unshift(row);
  localStorage.setItem(followKey(owner),JSON.stringify(list));
  if(owner===app.activeProfile&&$('#followShelf'))$('#followShelf').innerHTML=followShelf();
}
function pendingEpisodes(r){
  return r.rows.filter(x=>!progressVisual(app.progressMeta[watchKey(app.activeProfile,'series',x.id)]).complete);
}
function followTools(item,episodes){
  if(!Object.values(episodes).some(x=>x?.length))return '';
  const r=watching(item.id);
  const follow=r?followText('إلغاء المتابعة','Unfollow'):followText('متابعة المسلسل','Follow series');
  const auto=r&&followText('تنزيل الحلقات الجديدة','Download future episodes')+' · '+(r.auto?followText('مفعّل','On'):followText('متوقف','Off'));
  const unseen=r&&pendingEpisodes(r).length+' '+followText('لم تُشاهد','unwatched');
  return '<div class="follow-tools"><button type="button" class="royal-round" data-action="follow-toggle" aria-pressed="'+!!r+'" data-royal-tip="'+e(follow)+'">'+icon('bookmark')+'<span class="royal-sr">'+e(follow)+'</span></button>'+
    (r?'<span class="royal-follow-count" data-royal-tip="'+e(unseen)+'">'+e(String(pendingEpisodes(r).length))+'<span class="royal-sr"> '+e(followText('لم تُشاهد','unwatched'))+'</span></span><button type="button" class="royal-round" data-action="follow-auto" aria-pressed="'+r.auto+'" data-royal-tip="'+e(auto)+'">'+icon('cloud')+'<span class="royal-sr">'+e(auto)+'</span></button>':'')+'</div>';
}
function followShelf(){
  const list=follows(app.activeProfile);
  if(!list.length)return '';
  const cards=list.map(r=>{
    const pending=pendingEpisodes(r), fresh=new Set(r.fresh), news=pending.filter(x=>fresh.has(x.key));
    return {count:news.length,html:'<button class="btn" data-action="follow-open" data-series="'+e(r.id)+'"><strong dir="auto">'+e(r.name)+'</strong><span>'+pending.length+' '+followText('لم تُشاهد','unwatched')+'</span>'+(news.length?'<b>'+news.length+' '+followText('جديدة','new')+' · '+followText('موسم ','Season ')+e([...new Set(news.map(x=>x.season))].join(', '))+'</b>':'')+'</button>'};
  });
  return '<div class="follow-tools"><h2>'+followText('مسلسلات أتابعها','Following')+'</h2><button class="btn" data-action="follow-refresh">'+followText('تحديث الحلقات','Check episodes')+'</button></div><div class="follow-row">'+cards.sort((a,b)=>b.count-a.count).map(x=>x.html).join('')+'</div>';
}
const followBusy=new Set(), followChecked=new Map();
async function checkFollows(manual=false){
  const owner=app.activeProfile,list=follows(owner);
  if(!owner||!list.length||followBusy.has(owner)||(!manual&&Date.now()-(followChecked.get(owner)||0)<900000))return;
  followBusy.add(owner);followChecked.set(owner,Date.now());
  let added=0,seasons=0,failed=0,downloadsFailed=0;
  try{
    for(const original of list){
      if(owner!==app.activeProfile)return;
      try{
        const data=await request(makeUrl('/api/info',{profile:owner,type:'series',id:original.id,title:original.name,family:'1'}),{signal:AbortSignal.timeout(30000)});
        if(owner!==app.activeProfile)return;
        const prior=watching(original.id);
        if(!prior||prior.token!==original.token)continue;
        const diff=reconcile(prior,data.episodes);
        saveFollow(owner,prior.id,diff.record);
        added+=diff.added.length;seasons+=diff.newSeasons.length;
        if(!original.auto||!prior.auto)continue;
        for(const ep of diff.added){
          const valid=()=>owner===app.activeProfile&&watching(prior.id)?.token===prior.token&&watching(prior.id)?.auto;
          if(!valid())break;
          try{
            const link=await request('/api/download-link',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile:owner,type:'series',id:ep.id,ext:ep.ext,name:prior.name+' S'+ep.season+' E'+ep.num})});
            if(!valid())break;
            await window.novaDesktop.startBatchDownload({links:[{...link,season:ep.season,episode:ep.num}],meta:{series:prior.name},followEpisodes:true});
          }catch{downloadsFailed++;}
        }
      }catch{failed++;}
    }
    if(owner===app.activeProfile&&(manual||added||failed))toast([
      followText('حلقات جديدة ','New episodes ')+added,
      seasons?followText('مواسم جديدة ','New seasons ')+seasons:'',
      failed?followText('تعذّر تحديث ','Update failed ')+failed:'',
      downloadsFailed?followText('تعذّر تنزيل ','Download failed ')+downloadsFailed:''
    ].filter(Boolean).join(' · '),!!(failed||downloadsFailed));
  }finally{followBusy.delete(owner);}
}
setInterval(()=>checkFollows(),60000);

function renderHome() {
  queueMicrotask(()=>checkFollows());
  if (!profile()) return renderNoProfile();
  const types=['movie','series','live'],q=app.search.trim();
  if(q){
    const plan=compileSearch(q);
    const matches=types.flatMap(type=>plan.search(app.homeLists[type]||[],type,80).map(({row:item})=>({type,item})));
    $('#mainView').innerHTML=`<div class="section-heading"><h2>${e(t('search'))}</h2><span>${number(matches.length)}</span></div>${matches.length?`<div class="media-grid">${matches.map(x=>card(x.item,x.type)).join('')}</div>`:empty('لا توجد نتائج','جرّب كلمة أخرى','search')}`;return;
  }
  const recent=app.recent.filter(x=>x.profile===app.activeProfile&&x.item).map(row=>{
    let art=historyArt(row.item);
    if(!art){
      const current=app.homeLists[row.type]?.find(x=>String(x.id)===String(row.item.id));
      art=current && historyArt(current);
    }
    return art?{...row,item:{...row.item,logo:art}}:row;
  });
  const selection=homeSelection(app.homeLists,recent,app.progressMeta,app.seriesProgress,settings.showHero);
  const layout=shelfLayout();
  const visible=layout.order.filter(id=>!layout.hidden.includes(id));
  const history=visible.includes('recent')?selection.history.slice(0,8):[];
  const used=new Set();
  if(selection.feature)used.add(selection.feature.type+':'+selection.feature.item.id);
  const continuing=visible.includes('continue')?selection.continuing.slice(0,12):[];
  for(const row of continuing)used.add(row.type+':'+row.item.id);
  for(const row of history)used.add(row.type+':'+row.item.id);
  app.spotlights=suggestions(selection.feature,app.homeLists,used);
  for(const row of app.spotlights.slice(1))row.item=corrected(row.item,row.type);
  app.featured=selection.feature;
  if(app.featured)app.featured.item=corrected(app.featured.item,app.featured.type);
  app.spotTitle='';dayDeck(used);
  const shelves={};
  for(const type of visible){
    if(type==='more'){
      shelves.more='<div id="azureAllHome"></div>';
    }else if(type==='recent'){
      shelves.recent=homeShelf(t('navRecent'),history.map(x=>card(x.item,x.type)).join(''),'recent');
    }else if(type==='continue'){
      shelves.continue=homeShelf(t('continueWatching'),continuing.map(resumeTile).join(''),'recent',true);
    }else if(type==='latest'){
      const cards=[];
      for(const row of latestAdditions(app.homeLists,used)){
        const key=row.type+':'+row.item.id;
        if(used.has(key))continue;
        used.add(key);
        cards.push(card(row.item,row.type));
      }
      shelves.latest=homeShelf(homeWords()[0],cards.join(''),'');
    }else if(types.includes(type)){
      const items=[];
      for(const item of app.homeLists[type]||[]){
        const key=type+':'+item.id;
        if(used.has(key))continue;
        used.add(key);
        items.push(item);
        if(items.length===14)break;
      }
      const rows=type==='series'?groupSeasonCards(items):items;
      shelves[type]=homeShelf(typeLabel(type),rows.map(item=>card(item,type)).join(''),type);
    }
  }
  const ordered=visible.map(id=>shelves[id]).filter(Boolean);
  const top=royalTopShelf();
  if(top)ordered.splice(Math.min(1,ordered.length),0,top);
  $('#mainView').innerHTML=homeSpotlight(selection.feature)+royalLaunch()+'<section id="followShelf">'+followShelf()+'</section>'+ordered.join('');
  if(!selection.feature&&!recent.length&&!types.some(type=>app.homeLists[type]?.length))$('#mainView').insertAdjacentHTML('afterbegin',empty('لا يوجد محتوى لعرضه','اختر اشتراكًا آخر أو حدّث القوائم','film'));
  paintSpotlight(true);
  observeShelves();
  const shelf=$('#azureAllHome');if(shelf)void loadHomeWorks(shelf,used);
}
async function loadIndexedPage(type,category,{offset=0,refresh=false,requestNumber=app.requestNo}={}){
  const params={profile:app.activeProfile,type,category,q:app.search,sort:settings.sort,
    limit:settings.pageSize,offset,refresh:refresh?'1':'0'};
  const result=await request(makeUrl('/api/catalog/page',params));
  if(requestNumber!==app.requestNo)return null;
  if(!result.indexed||!Array.isArray(result.items))return null;
  return result;
}
async function loadCatalog(type, category = '', {refresh=false} = {}) {
  const no=++app.requestNo;
  app.category=category;
  app.limit=settings.pageSize;
  app.indexedPage=null;
  if($('.catalog-shell')?.dataset.type!==type)setLoading();
  const source=profile(),owner=app.activeProfile;
  const stillHere=()=>no===app.requestNo&&type===app.view&&owner===app.activeProfile;
  const cats=getCategories(type,owner).then(rows=>{
    if(stillHere()){app.categories=Array.isArray(rows)?rows:[];renderCatalog();}
    return rows;
  }).catch(()=>[]);
  if(!category&&$('.catalog-shell')?.dataset.type!==type){app.items=[];app.categories=[];renderCatalog();}

  // The server handles search/sort/page offsets for Xtream; we do not transfer
  // 50,000 catalog rows to the renderer for every single browsing view.
  if(source?.kind==='xtream' && type!=='series'){
    const [page,categories]=await Promise.allSettled([
      loadIndexedPage(type,category,{refresh,requestNumber:no}),cats
    ]);
    if(no!==app.requestNo)return;
    if(page.status==='fulfilled' && page.value){
      app.indexedPage={total:page.value.total,loading:false,stale:page.value.stale||false};
      app.items=page.value.items;
      app.categories=categories.status==='fulfilled'?categories.value:[];
      renderCatalog();
      if(page.value.stale)toast('يُعرض فهرس محفوظ لأن السيرفر غير متاح؛ البيانات قد تكون قديمة',true);
      if(categories.status==='rejected')toast('تعذر تحميل التصنيفات؛ المحتوى متاح',true);
      return;
    }
  }
  const [items,categories]=await Promise.allSettled([getCatalog(type,type==='series'?'':category,owner,{forceRefresh:refresh}),cats]);
  if(no!==app.requestNo)return;
  app.items=items.status==='fulfilled'?(type==='series'?groupSeasonCards(items.value).filter(r=>!category||(r.seasonVariants||[r]).some(s=>String(s.categoryId)===String(category))):items.value):[];
  app.categories=categories.status==='fulfilled'?categories.value:[];
  renderCatalog();
  if(items.status==='rejected')toast(items.reason.message,true);
  else if(categories.status==='rejected')toast('تعذر تحميل التصنيفات، لكن المحتوى متاح.',true);
}
async function loadMoreIndexed(){
  const page=app.indexedPage;
  if(!page||page.loading||app.items.length>=page.total)return;
  page.loading=true;
  const no=app.requestNo,type=app.view,category=app.category;
  try{
    const next=await loadIndexedPage(type,category,{offset:app.items.length,requestNumber:no});
    if(!next||app.indexedPage!==page)return;
    app.items.push(...next.items);
    renderCatalog();
  }catch(error){toast('تعذر جلب الصفحة التالية: '+error.message,true);}
  finally{page.loading=false;}
}
let categoryLimit=60;
function categoryPills(query=''){
  const {rows,total}=categoryWindow(app.categories,query,app.category,categoryLimit);
  const all=`<button class="pill ${!app.category?'active':''}" data-action="category" data-category="">${e(t('allCategories'))}</button>`;
  const pills=rows.map(row=>`<button class="pill ${String(row.id)===String(app.category)?'active':''}" data-action="category" data-category="${e(row.id)}"><span>${e(row.name)}</span></button>`).join('');
  const more=total>rows.length?`<button type="button" class="pill category-more" data-action="category-more">${e(label('عرض المزيد'))} (${number(total-rows.length)})</button>`:'';
  return {html:all+pills+more,total};
}
function renderCatalog() {
  const type=app.view;
  const paged=!!app.indexedPage;
  const filtered=paged?app.items:applySearch(app.items);
  const total=paged?app.indexedPage.total:filtered.length;
  const visible=paged?filtered:filtered.slice(0,app.limit);
  const pills=categoryPills();
  const template=document.createElement('template');
  template.innerHTML=`<div class="catalog-shell" data-type="${e(type)}" data-owner="${e(app.activeProfile)}"><aside class="catalog-sidebar"><h3>${e(viewTitle(type))}</h3><p>${total.toLocaleString('en-US')} عنصر ${app.search?'يطابق البحث':'متاح'}${paged?' · فهرس سريع':''}${app.indexedPage?.stale?' · نسخة محفوظة':''}</p><label class="catalog-search"><svg><use href="#i-search"></use></svg><input id="catalogSidebarSearch" type="search" value="${e(app.search)}" placeholder="${e(t('catalogSearch'))}" aria-label="${e(t('catalogSearch'))}"></label><div class="catalog-side-actions"><label class="inline-select">${e(t('sortBy'))} <select id="sortQuick" aria-label="ترتيب المحتوى">${sortOptions(settings.sort)}</select></label><button class="btn btn-ghost" data-action="refresh">${icon('refresh')} ${e(t('refresh'))}</button></div><label class="category-search"><span>التصنيفات</span><input type="search" id="categoryFilter" aria-label="${e(label('ابحث عن تصنيف'))}" placeholder="${e(label('ابحث عن تصنيف'))}" autocomplete="off"></label><p id="noCategoryMatch" hidden>لا توجد تصنيفات مطابقة</p><div class="catalog-rail"><button type="button" class="rail-arrow" data-action="category-slide" data-dir="-1" aria-label="${e(label('التصنيفات السابقة'))}">${icon('chevron')}</button><div class="catalog-pills">${pills.html}</div><button type="button" class="rail-arrow" data-action="category-slide" data-dir="1" aria-label="${e(label('التصنيفات التالية'))}">${icon('chevron')}</button></div></aside><section class="catalog-content"><div class="section-heading"><div><h2>${e(viewTitle(type))}</h2><p>${total.toLocaleString('en-US')} عنصر</p></div></div>${total?`<div class="media-grid">${visible.map(x=>card(x,type)).join('')}</div>${total>visible.length?`<button class="btn btn-ghost load-more" data-action="more">عرض المزيد (${(total-visible.length).toLocaleString('en-US')})</button>`:''}`:empty('لا يوجد محتوى لعرضه','غيّر التصنيف أو كلمة البحث، أو جرّب اشتراكًا آخر',TYPE_ICONS[type])}</section></div>`;
  const fresh=template.content.firstElementChild,previous=$('.catalog-shell');
  if(previous?.dataset.type===type&&previous.dataset.owner===app.activeProfile){
    for(const selector of ['.catalog-sidebar > h3','.catalog-sidebar > p','.catalog-content']){
      previous.querySelector(selector).replaceWith(fresh.querySelector(selector));
    }
    $('#sortQuick').value=settings.sort;filterCategories();
  }else $('#mainView').replaceChildren(fresh);
  syncCatalogSidebarSearch();
  translateInterface($('#mainView'),settings.language);
  revealCategory();
}
// The category row stays inside its card: arrows, wheel and drag move it, and from the last one it goes back to the first.
function railEdges(){
  const pills=$('.catalog-pills');if(!pills)return;
  const max=pills.scrollWidth-pills.clientWidth,at=Math.abs(pills.scrollLeft),rail=pills.parentElement;
  rail.classList.toggle('is-still',max<4);rail.classList.toggle('at-start',at<4);rail.classList.toggle('at-end',at>max-4);
}
function revealCategory(){
  const pills=$('.catalog-pills'),active=pills?.querySelector('.pill.active');if(!active)return;
  const a=active.getBoundingClientRect(),b=pills.getBoundingClientRect();
  pills.scrollLeft+=a.left+a.width/2-(b.left+b.width/2);railEdges();
}
function slideCategories(dir){
  const pills=$('.catalog-pills');if(!pills)return;
  const max=pills.scrollWidth-pills.clientWidth,at=Math.abs(pills.scrollLeft),sign=getComputedStyle(pills).direction==='rtl'?-1:1;
  const to=dir>0?(at>max-4?0:Math.min(max,at+pills.clientWidth*.8)):(at<4?max:Math.max(0,at-pills.clientWidth*.8));
  pills.scrollTo({left:sign*to,behavior:settings.animations?'smooth':'auto'});
}
$('#mainView').addEventListener('scroll',ev=>{if(ev.target.classList?.contains('catalog-pills'))railEdges();},{capture:true,passive:true});
$('#mainView').addEventListener('wheel',ev=>{
  const pills=ev.target.closest?.('.catalog-pills');
  if(!pills||ev.ctrlKey||Math.abs(ev.deltaX)>Math.abs(ev.deltaY)||pills.scrollWidth<=pills.clientWidth)return;
  ev.preventDefault();pills.scrollLeft+=(getComputedStyle(pills).direction==='rtl'?-1:1)*ev.deltaY;
},{passive:false});
let railDrag=null;
$('#mainView').addEventListener('pointerdown',ev=>{const pills=ev.target.closest?.('.catalog-pills');if(pills&&ev.pointerType==='mouse'&&ev.button===0)railDrag={pills,x:ev.clientX,left:pills.scrollLeft,moved:false};});
addEventListener('pointermove',ev=>{
  if(!railDrag)return;const by=ev.clientX-railDrag.x;
  if(!railDrag.moved&&Math.abs(by)<6)return;
  railDrag.moved=true;railDrag.pills.classList.add('dragging');railDrag.pills.scrollLeft=railDrag.left-by;
},{passive:true});
addEventListener('pointerup',()=>{if(!railDrag)return;const {pills,moved}=railDrag;railDrag=null;pills.classList.remove('dragging');if(moved)addEventListener('click',ev=>{if(pills.contains(ev.target)){ev.preventDefault();ev.stopPropagation();}},{capture:true,once:true});});
addEventListener('resize',railEdges,{passive:true});
function filterCategories(){
  const input=$('#categoryFilter');if(!input)return;
  const result=categoryPills(input.value);
  $('.catalog-pills').innerHTML=result.html;railEdges();
  $('#noCategoryMatch').hidden=!input.value.trim()||result.total>0;
}
$('#mainView').addEventListener('input',ev=>{if(ev.target.id==='categoryFilter'){categoryLimit=60;filterCategories();}});
function syncSeriesProgressCatalog(seriesId,episodesBySeason){
  const all=flattenEpisodes(episodesBySeason||{});
  if(!seriesId||!all.length)return;
  const key=`${app.activeProfile}:${seriesId}`;
  const previous=app.seriesProgress[key]&&typeof app.seriesProgress[key]==='object'?app.seriesProgress[key]:{};
  const episodeStates={...(previous.episodes&&typeof previous.episodes==='object'?previous.episodes:{})};
  let changed=Number(previous.totalEpisodes)!==all.length;
  for(const ep of all){
    const id=String(ep.id||''); if(!id)continue;
    const meta=app.progressMeta[watchKey(app.activeProfile,'series',id)];
    if(!meta?.duration||!meta?.position)continue;
    const old=episodeStates[id];
    if(!old||Number(old.position)!==Number(meta.position)||Number(old.duration)!==Number(meta.duration)){
      const visual=progressVisual(meta);
      episodeStates[id]={position:meta.position,duration:meta.duration,completed:visual.complete,season:String(ep.season||ep.season_number||''),episode:String(ep.episode||ep.episode_num||''),title:String(ep.title||'').slice(0,140),updated:Number(meta.updated)||Date.now()};
      changed=true;
    }
  }
  if(!changed&&previous.episodes)return;
  app.seriesProgress[key]={...previous,totalEpisodes:all.length,episodes:episodeStates};
  persistPlaybackProgress();
}
function showCollection() {
  const isFavorite = app.view === 'favorites';
  const items = isFavorite ? Object.values(app.favorites).filter(x => x.profile === app.activeProfile) : app.recent.filter(x => x.profile === app.activeProfile);
  const plan=app.search?compileSearch(app.search):null;
  const filtered=plan?items.filter(x=>x.item&&plan.match(corrected(x.item,x.type,x.profile),x.type)):items;
  $('#mainView').innerHTML = `<div class="section-heading"><div><h2>${isFavorite ? 'المفضلة' : 'شوهد مؤخرًا'}</h2><p>${filtered.length} عنصر</p></div></div>${filtered.length ? `<div class="media-grid">${filtered.slice(0, app.limit).map(x => card(x.item, x.type)).join('')}</div>${filtered.length > app.limit ? '<button class="btn btn-ghost load-more" data-action="more">عرض المزيد</button>' : ''}` : empty(isFavorite ? 'قائمتك المفضلة فاضية' : 'ما شاهدتش محتوى لسه', isFavorite ? 'اضغط على علامة القلب بجانب أي محتوى لإضافته هنا' : 'ابدأ تشغيل قناة أو فيلم وهيظهر هنا', isFavorite ? 'heart' : 'clock')}`;
}
async function showDetails(item, type) {
  item=corrected(item,type);
  const wasOpen=!$('#detailsModal').classList.contains('hidden');
  const detail=app.currentDetail = { item, type, family:[], episodeQuery:'', episodeLimit:40, returnTo:wasOpen?app.currentDetail?.returnTo:document.activeElement };
  app.currentInfo = null;
  app.currentRatings = null;
  app.relatedSeries = item.seasonVariants||[];
  app.activeSeason = '';
  $('#detailsModal').classList.remove('hidden');syncWindowFocus();
  document.body.classList.add('no-scroll');
  if(!wasOpen)$('#detailsModal .details-dialog').scrollTop=0;else $('#detailsModal .details-dialog').scrollTo({top:0,behavior:'instant'});
  detail.owner=app.activeProfile;const known=artNow(item,type);
  film.enter({poster:known.poster||(settings.images?bigger(historyArt(item)):''),wide:known.wide,clip:known.clip,series:type==='series',same:!wasOpen&&app.view==='home'&&!app.search.trim()&&app.featured?.item.id===item.id&&app.featured?.type===type&&$('#detailsModal .details-dialog').dataset.open!=='1'&&scrollY<innerHeight*.6});
  detail.art=known;void artFor(item,type).then(art=>{if(app.currentDetail!==detail)return;detail.art=art;renderDetails();if(art.later)setTimeout(()=>{if(app.currentDetail===detail)void artFor(item,type).then(art=>{if(app.currentDetail===detail){detail.art=art;renderDetails();}});},9000);});
  renderDetails();if(!wasOpen)$('#closeDetails').focus({preventScroll:true});
  if (type !== 'movie' && type !== 'series') return;
  const metadata={title:String(item.name||'').slice(0,150),type,year:item.year||'',lang:settings.language,...(item.corrected?{}:{profile:item.profile||app.activeProfile,id:item.id})};
  detail.storyPending=true;detail.rtPending=true;
  for(const [route,key,value] of [['story','story','story'],['tomatometer','rt','score']]){
    request(makeUrl('/api/'+route,metadata)).then(data=>{detail[key]=data[value];}).catch(()=>{}).finally(()=>{
      detail[key+'Pending']=false;if(app.currentDetail===detail&&settings.language===metadata.lang)renderDetails();
    });
  }
  let lastRatingRequest = '';
  function fetchDetailMetadata(info = {}) {
    const imdb = [item.imdb, info.imdb_id, info.imdb, item.imdb_id].map(String).find(id => /^tt\d+$/.test(id)) || '';
    const tmdb = [item.tmdb, info.tmdb_id, info.tmdb, item.tmdb_id].map(String).find(id => /^[1-9]\d*$/.test(id)) || '';
    const url = makeUrl('/api/ratings', {...metadata, imdb, tmdb});
    if (url === lastRatingRequest) return;
    lastRatingRequest = url;
    request(url).then(external => {
      if (app.currentDetail === detail && url === lastRatingRequest) {
        app.currentRatings = external;
        renderDetails();
      }
    }).catch(()=>{});
  }
  fetchDetailMetadata();
  if(type==='series')request(makeUrl('/api/episode-ratings',{title:item.name,year:item.year||''})).then(data=>{if(app.currentDetail===detail){detail.episodeRatings=data;if($('.episode-list'))$('.episode-list').innerHTML=episodeListMarkup();}}).catch(()=>{});
  if(type==='series')findRelatedSeriesVariants(item).then(rows=>{if(app.currentDetail===detail&&rows.length){app.relatedSeries=rows;renderDetails();}}).catch(()=>{});
  try {
    const info = await request(makeUrl('/api/info', { profile: app.activeProfile, type, id: item.id,title:item.name,family:type==='series'?'1':'' }));
    if (app.currentDetail!==detail) return;
    app.currentInfo = info;
    if(!item.corrected)fetchDetailMetadata(info?.info || {});
    if(!item.genre&&info?.info?.genre)item.genre=String(info.info.genre).slice(0,160);
    if(type==='series'){
      const key=resumeIdentity(item,type);
      if(key){
        const candidates=app.recent.filter(row=>row.type==='series'&&resumeIdentity(row.item,'series')===key)
          .map(row=>app.seriesProgress[row.profile+':'+row.item.id]).filter(s=>s?.episodeId).sort((a,b)=>(b.updated||0)-(a.updated||0));
        const previous=candidates[0],local=app.seriesProgress[app.activeProfile+':'+item.id],all=flattenEpisodes(info.episodes||{});
        if(previous && (previous.updated||0)>(local?.updated||0)){
          const match=all.filter(ep=>String(ep.season)===String(previous.season)&&Number(ep.episode_num)===Number(previous.episode));
          if(match.length===1){
            const ep=match[0];app.seriesProgress[app.activeProfile+':'+item.id]={...(local||{}),episodeId:String(ep.id),ext:ep.container_extension||'mp4',season:String(ep.season),episode:String(ep.episode_num),title:ep.title||'',position:previous.position,duration:previous.duration,updated:previous.updated};
          }
        }
      }
      syncSeriesProgressCatalog(item.id,info.episodes||{});
    }
    const seasons = Object.keys(info.episodes || {}).sort((a,b) => Number(a) - Number(b));
    const savedSeason = app.seriesProgress[`${app.activeProfile}:${item.id}`]?.season;
    app.activeSeason = seasons.includes(String(savedSeason)) ? String(savedSeason) : (seasons[0] || '');
    renderDetails();
    const family=familyKey({name:item.name,type});
    if(family&&type==='movie'){
      request(makeUrl('/api/library/works',{family,type,limit:96})).then(data=>{
        if(app.currentDetail!==detail)return;
        detail.family=(data.groups||[]).flatMap(g=>g.sources).filter(row=>cleanTitle(row.name)!==cleanTitle(item.name));
        if(detail.family.length)renderDetails();
      }).catch(()=>{});
    }
  } catch (err) { toast(`تعذر تحميل معلومات المحتوى: ${err.message}`, true); }
}
function detailButtons(item,type,canDownload=true) {
  const isShow=type==='series'&&profile()?.kind!=='m3u';
  const state=isShow?app.seriesProgress[app.activeProfile+':'+item.id]:app.progressMeta[keyFor(type,item.id)];
  const visual=progressVisual(state);
  const resume=visual.visible&&!visual.complete&&!state.completed;
  const primary=resume?label('استكمال المشاهدة')+' · '+prettyTime(state.position):label('تشغيل الآن');
  // Everything but play is a round icon with its name in a tip, all in one row.
  const round=(action,glyph,text)=>`<button type="button" class="royal-round" data-action="${action}" data-royal-tip="${e(label(text))}">${icon(glyph)}<span class="royal-sr">${e(label(text))}</span></button>`;
  return `<div class="detail-actions nova-detail-actions">
   <button type="button" class="btn btn-primary" data-action="${isShow&&resume?'resume-series':'play-detail'}" data-resume="${resume}">${icon('play')} ${e(primary)}</button>
   ${canDownload?round('download-detail','download','تنزيل'):''}${isShow?round('download-all','download','تنزيل المسلسل'):''}${round('detail-to-list','listadd','للقائمة')}${round('quick-playlist-all','filelist','حفظ ملف M3U')}${round('wrong-work','sliders','البيانات دي غلط')}</div>`;
}
function detailFavorite(item,type){
  const fav=saved(type,item.id),text=label(fav?'في المفضلة':'أضف للمفضلة');
  return `<button type="button" class="royal-round" data-action="favorite-detail" aria-pressed="${fav}" data-royal-tip="${e(text)}">${icon('heart')}<span class="royal-sr">${e(text)}</span></button>`;
}
function episodeMarkup(ep,i,selectedSeason) {
  const provider=providerScore(ep.info)||providerScore(ep),score=provider||app.currentDetail?.episodeRatings?.[Number(selectedSeason)+':'+Number(ep.episode_num)];
  const rating=score?`<span class="episode-score" dir="ltr" title="${e(provider?label('تقييم المزود'):'TVmaze')}">★ ${Number(score).toFixed(1)}/10</span>`:`<span class="episode-score unrated">${e(label('غير مُقيّم'))}</span>`;
  const progress=app.progressMeta[watchKey(app.activeProfile,'series',ep.id)]; const visual=progressVisual(progress); const labelText=ep.title||`الحلقة ${i+1}`; const progressText=visual.complete?'تمت المشاهدة':`${visual.percent}%`; return `<div class="episode nova-episode ${visual.complete?'episode-complete':''}"><div class="episode-number">${String(ep.episode_num||i+1).padStart(2,'0')}</div><div class="episode-label"><strong dir="auto">${e(labelText)}</strong>${rating}<small>الموسم ${e(selectedSeason)} • الحلقة ${e(ep.episode_num||i+1)} ${ep.container_extension?`• ${e(ep.container_extension).toUpperCase()}`:''}</small>${visual.visible?`<div class="episode-progress-row" title="${e(progressText)}"><div class="episode-watch-progress ${visual.complete?'complete':''}" role="progressbar" aria-label="${e(progressText)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${visual.percent}"><progress class="azure-watch" value="${visual.percent}" max="100" aria-hidden="true"></progress></div><span class="episode-progress-text">${e(progressText)}</span></div>`:''}${visual.visible&&!visual.complete?`<div class="cinema-episode-resume"><span class="cinema-resume-badge">استكمال ${e(formatResume(progress.position,progress.duration))}</span></div>`:''}</div><div class="episode-buttons"><button class="icon-btn" aria-label="${e(label('تشغيل الآن')+' · '+labelText)}" title="تشغيل" data-action="episode" data-id="${e(ep.id)}" data-ext="${e(ep.container_extension||'mp4')}">${icon('play')}</button><button class="icon-btn" aria-label="${e(label('تنزيل الحلقة')+' · '+labelText)}" title="تنزيل الحلقة" data-action="download-episode" data-id="${e(ep.id)}" data-ext="${e(ep.container_extension||'mp4')}" data-name="${e(ep.title||'حلقة')}">${icon('download')}</button></div></div>`;
}
function episodeListMarkup(){
  const detail=app.currentDetail;if(!detail)return '';
  const all=app.currentInfo?.episodes?.[app.activeSeason]||[];
  const query=detail.episodeQuery||'';
  const result=[];let total=0;
  for(let i=0;i<all.length;i++){
    if(!matchEpisode(all[i],i,query))continue;
    total++;
    if(result.length<detail.episodeLimit)result.push(episodeMarkup(all[i],i,app.activeSeason));
  }
  if(!result.length)return '<p class="episode-no-match" role="status">'+e(label('لا توجد حلقات مطابقة'))+'</p>';
  if(total>result.length)result.push('<button type="button" class="btn btn-ghost episode-more" data-action="episode-more">'+e(label('عرض المزيد'))+' ('+number(total-result.length)+')</button>');
  return result.join('');
}
const detailSnippets=new Map();
$('#detailsContent').addEventListener('click',event=>{
  const button=event.target.closest('[data-season-jump]'),select=$('#seasonSelect');
  if(!button||!select)return;
  select.value=button.dataset.seasonJump;
  select.dispatchEvent(new Event('change',{bubbles:true}));
  const active=$('#detailsContent [data-season-jump][aria-pressed=true]');
  active?.focus({preventScroll:true});active?.scrollIntoView({block:'nearest',inline:'nearest'});
});
// Long stories show a few lines first. The choice stays while late data redraws the page.
function foldStory(content,detail){
  const text=content.querySelector('.work-story .cinema-description, .work-story details p');if(!text)return;
  text.classList.add('is-folded');
  if(text.scrollHeight<=text.clientHeight+4){text.classList.remove('is-folded');return;}
  text.classList.toggle('is-folded',!detail.expanded);
  const button=document.createElement('button');button.type='button';button.className='story-more';button.dataset.action='story-more';
  button.setAttribute('aria-expanded',String(Boolean(detail.expanded)));button.textContent=label(detail.expanded?'عرض أقل':'قراءة المزيد');text.after(button);
}
// Photos arrive after the page is drawn; people step onto the stage as theirs do.
function loadCastPhotos(detail,names){
  const list=names.slice(0,40),key=list.join('|');if(!settings.images||!list.length||detail.photoKey===key)return;
  detail.photoKey=key;
  const current=()=>app.currentDetail===detail&&detail.photoKey===key,left=()=>list.filter(name=>!detail.photos?.[name]&&!app.currentRatings?.photos?.[name]);
  const ask=more=>{
    const names=left();if(!names.length||!current())return;
    return request('/api/cast-photos?'+new URLSearchParams([...names.map(name=>['name',name]),...more])).then(data=>{
      if(current()&&Object.keys(data.photos||{}).length){detail.photos={...detail.photos,...data.photos};renderDetails();}
    });
  };
  // The title's own cast page answers quickly and for most names; the rest are looked up one by one.
  Promise.resolve(ask([['title',String(detail.item.name||'').slice(0,150)],['type',detail.type],['year',String(detail.item.year||app.currentInfo?.info?.releaseDate||'').slice(0,10)],...(detail.item.corrected?[]:[['profile',detail.item.profile||app.activeProfile],['id',detail.item.id]])])).catch(()=>{}).then(()=>ask([])).catch(()=>{if(detail.photoKey===key)detail.photoKey='';});
}
function photoCredit(names,photos){
  const from=[...new Set(names.map(name=>photos[name]?.credit).filter(Boolean))];
  return from.length?'<p class="cast-credit">'+e(label('صور الممثلين'))+' · <bdi>'+e(from.join(' · '))+'</bdi></p>':'';
}
/** The people who are not on the stage, by name. */
function castLine(names){
  if(!names.length)return '';
  return '<p class="film-names"><span>'+e(label('بطولة'))+'</span>'+names.slice(0,14).map(name=>'<button type="button" data-action="cast-search" data-name="'+e(name)+'" dir="auto">'+e(name)+'</button>').join('')+(names.length>14?'<button type="button" data-action="cast-all">'+e(label('عرض الكل'))+'</button>':'')+'</p>';
}
function castMarkup(names,all,photos={}){
  if(!names.length)return '';
  const shown=all?names:names.slice(0,12);
  return '<section class="cast-chips"><h3>'+e(label('بطولة'))+'</h3><div>'+shown.map(name=>'<button type="button" data-action="cast-search" data-name="'+e(name)+'" title="'+e(name)+'"><i aria-hidden="true">'+icon('user')+(safeImage(photos[name]?.url)?'<img src="'+e(safeImage(photos[name].url))+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">':'')+'</i><span dir="auto">'+e(name)+'</span></button>').join('')+
    (names.length>shown.length?'<button type="button" data-action="cast-all"><i aria-hidden="true">+'+(names.length-shown.length)+'</i><span>'+e(label('عرض الكل'))+'</span></button>':'')+'</div>'+photoCredit(shown,photos)+'</section>';
}
function renderDetails() {
  const content=$('#detailsContent'),scroller=$('#detailsModal .details-dialog'),focus=document.activeElement;
  const previousScroll=scroller.scrollTop;
  const hadFocus=content.contains(focus);
  const focusKey=hadFocus?{id:focus.id,action:focus.dataset.action,item:focus.dataset.id}:null;
  const selected=app.currentDetail;
  if (!selected) return;
  const {item,type}=selected, data=app.currentInfo||{}, meta=data.info||{}, movie=data.movie_data||{};
  const cover=settings.images&&safeImage((item.corrected&&item.logo)||meta.movie_image||meta.cover_big||meta.cover||item.logo);
  // A page opened for another title starts with its menu closed.
  // A work the person pinned, or hid, speaks for itself: the subscription's own text may be about another one.
  const pinned=!item.corrected&&app.currentRatings?.state==='fixed'?app.currentRatings:null;
  const providerPlot=pinned?'':bestStory([meta.plot,meta.description,item.plot,item.description,item.overview].map(plot=>({plot})),settings.language).plot||'';
  const title=String(item.name||'');
  const year=pinned?pinned.year||'':(item.corrected&&item.year)||meta.releaseDate||meta.release_date||movie.releaseDate||item.year||'';
  const genre=pinned?pinned.genre||'':meta.genre||item.genre||meta.category||'';
  const length=type==='movie'?lengthText(meta,settings.language):(meta.duration||'');
  const rated=app.currentRatings;
  const score=pinned?Number(pinned.average):providerScore(meta)||providerScore(item)||Number(rated?.average);
  const scores=detailScores(rated,selected,e);
  const rating=!scores&&score>0&&score<=10?`★ ${score.toFixed(1)}`:'';
  const director=pinned?'':meta.director||'';
  const cast=pinned?castNames(pinned.cast):castNames([...castNames(meta.cast),...castNames(meta.actors),...castNames(item.cast),...castNames(rated?.cast)]);
  const episodes=data.episodes||{};
  const seasons=Object.keys(episodes).sort((a,b)=>Number(a)-Number(b));
  const selectedSeason=app.activeSeason||seasons[0];if(selectedSeason)app.activeSeason=selectedSeason;
  const stats=[[/\d{4}/.exec(year)?.[0]||year,'السنة'],[length,'المدة'],[rating,'التقييم']].filter(([v])=>v);
  const rail=seasons.map(k=>{
    const {done,total}=seasonCounts(episodes[k],id=>progressVisual(app.progressMeta[watchKey(app.activeProfile,'series',id)]).complete);
    return `<button type="button" data-season-jump="${e(k)}" aria-pressed="${String(selectedSeason)===k}"><strong>${e(label('الموسم'))} ${e(k)}</strong><small>${e(homeWords()[2])} <bdi>${number(done)} / ${number(total)}</bdi></small><progress value="${done}" max="${total||1}"></progress></button>`;
  }).join('');
  const metaList=[[director,'الإخراج']].filter(([v])=>v);
  loadCastPhotos(selected,cast);
  // A wide picture that is already there stays; the clean one is used when it comes first.
  const drawn=selected.art||{};selected.wide||=drawn.wide||wideOf(meta)||wideOf(item);
  const poster=drawn.poster||(settings.images?bigger(historyArt(item)||cover):'');
  if(poster||selected.wide)film.picture({poster,wide:selected.wide,clip:drawn.wide===selected.wide?drawn.clip:''});
  const photos=settings.images?{...selected.photos,...rated?.photos}:{};
  content.innerHTML=`<div class="nova-cinema-hero is-living ${type==='movie'?'is-movie':''} ${cover||selected.wide?'has-cover':'no-cover'} ${selected.castAll?'shows-cast':''}">
    <div class="nova-cinema-shade"></div><div class="nova-cinema-main">
    <div class="nova-cinema-poster">${cover?`<img src="${e(cover)}" alt="" referrerpolicy="no-referrer">`:icon(type==='movie'?'film':'series')}</div>
    <div class="nova-cinema-copy"><div class="royal-detail-top"><div class="cinema-kicker">${type==='movie'?'فيلم':'مسلسل'} <span>•</span> ${e(genre||profile()?.name||'')}</div><div class="royal-detail-quick">${detailFavorite(item,type)}${type==='series'&&profile()?.kind!=='m3u'?followTools(item,episodes):''}</div></div>
    <h2 dir="auto">${e(plainTitle(title))}</h2><div class="cinema-stats">${stats.map(([v,label])=>`<span title="${label}">${e(String(v))}</span>`).join('')}${scores}</div>
    ${item.corrected&&item.plot?`<div class="work-story"><p class="cinema-description" dir="auto">${e(item.plot)}</p></div>`:detailStory({provider:providerPlot,rated,detail:selected,lang:settings.language,label,escape:e})}${detailButtons(item,type,type==='movie'||profile()?.kind==='m3u')}${castLine(cast)}
    </div>${castMarkup(cast,selected.castAll,photos)}</div></div><div class="nova-cinema-body" ${type==='movie'&&!metaList.length?'hidden':''}><div class="cinema-section-heading"><div><h3>${type==='movie'?'تفاصيل الفيلم':'المواسم والحلقات'}</h3></div></div>
    ${type==='series' ? `${(data.familyCombined?'':relatedSeasonsMarkup(app.relatedSeries,item.id))}${seasons.length?`<div class="season-rail">${rail}</div><div class="cinema-season-toolbar"><label>الموسم <select class="season-select" id="seasonSelect" aria-label="الموسم"><optgroup label="مواسم هذا المسلسل">${seasons.map(k=>`<option value="${e(k)}" ${String(k)===String(selectedSeason)?'selected':''}>${e(k)}</option>`).join('')}</optgroup>${!data.familyCombined&&app.relatedSeries.filter(r=>String(r.id)!==String(item.id)).length?`<optgroup label="مواسم منفصلة من نفس الاشتراك">${app.relatedSeries.filter(r=>String(r.id)!==String(item.id)).map(r=>`<option value="related:${e(r.id)}">${e(r.name)}</option>`).join('')}</optgroup>`:''}</select></label><button class="btn btn-secondary" data-action="download-season">${icon('download')} تنزيل الموسم</button><button class="btn btn-ghost" data-action="quick-playlist-season" title="حفظ M3U لحلقات الموسم المحدد">${icon('list')} بلايليست الموسم (M3U)</button></div><label class="episode-search">${icon('search')}<input type="search" id="episodeFilter" placeholder="${e(label('ابحث باسم الحلقة أو رقمها'))}" aria-label="${e(label('ابحث باسم الحلقة أو رقمها'))}" value="${e(selected.episodeQuery)}"></label><div class="episode-list">${episodeListMarkup()}</div>`:`<div class="cinema-empty" role="status">${e(label(app.currentInfo?'لا تتوفر حلقات من هذا المصدر':'جارٍ تحميل الحلقات'))}</div>`}` : `<div class="cinema-data-grid">${metaList.length?metaList.map(([v,label])=>`<div><small>${label}</small><strong>${e(v)}</strong></div>`).join(''):''}</div>`}</div>`;
  if(data.unavailableSeasons?.length){
    const note=document.createElement('p');note.setAttribute('role','status');note.textContent=label('تعذر تحميل بعض المواسم')+' · '+data.unavailableSeasons.join('، ');content.append(note);
  }
  if(selected.family?.length){
    const el=document.createElement('section');el.className='azure-work-family';
    el.innerHTML='<h3>'+(type==='movie'?'أجزاء الفيلم':'مواسم من اشتراكاتك')+'</h3>'+selected.family.map((row,i)=>'<button class="btn btn-secondary" data-action="family-source" data-work="'+i+'">'+e(row.name)+' · '+e(row.profileName)+'</button>').join('');
    $('#detailsContent').appendChild(el);
  }
  if(cover)content.querySelector('.nova-cinema-hero').style.setProperty('--poster-image','url('+JSON.stringify(cover)+')');
  const snippetKey=JSON.stringify([app.activeProfile,type,String(item.id),settings.language]);
  const detailPlot=content.querySelector('.work-story .cinema-description, .work-story details p')?.textContent;
  if(detailPlot){
    detailSnippets.set(snippetKey,detailPlot.slice(0,220));
    if(detailSnippets.size>600)detailSnippets.delete(detailSnippets.keys().next().value);
  }
  foldStory(content,selected);wearLogo(content.querySelector('.nova-cinema-copy h2'),drawn.logo);
  film.cast(selected,cast,photos);film.fit(content.querySelector('.nova-cinema-hero'));
  scroller.scrollTop=previousScroll;
  if(focusKey){
    const target=focusKey.id?content.querySelector('#'+CSS.escape(focusKey.id)):
      Array.from(content.querySelectorAll('[data-action]')).find(el=>el.dataset.action===focusKey.action&&el.dataset.id===focusKey.item);
    target?.focus({preventScroll:true});
  }
}
$('#detailsContent').addEventListener('input',ev=>{
  if(ev.target.id!=='episodeFilter'||!app.currentDetail)return;
  app.currentDetail.episodeQuery=ev.target.value;app.currentDetail.episodeLimit=40;
  $('.episode-list').innerHTML=episodeListMarkup();
});
// The film page is one picture with the words, and the cast around it.
const film=filmScene({dialog:$('#detailsModal .details-dialog'),content:$('#detailsContent'),still:stillScreen,rtl:()=>document.documentElement.dir!=='ltr',escape:e,safe:safeImage,icon,text:(ar,en)=>smartText(ar,en),number,
  async find(name){
    const me=app.currentDetail,r=await request('/api/ai/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q:name,plan:{type:'all',people:[name],sort:'rating'}})}),own=aliasKey(cleanTitle(me?.item.name||''));
    const rows=(r.rows||[]).filter(g=>aliasKey(cleanTitle(g.name||g.sources[0].name))!==own).map(g=>({name:plainTitle(g.name||g.sources[0].name),art:settings.images?g.sources.map(s=>historyArt(corrected(s,s.type,s.profile))).find(Boolean)||'':'',type:g.type,year:g.facts?.year||'',group:g}));
    return {rows,total:Math.max(rows.length,(r.total||0)-((r.rows||[]).length-rows.length))};
  },
  look:w=>{const s=w.group.sources[0];return artFor(corrected(s,s.type,s.profile),s.type,s.profile);},
  openWork:w=>openWorkSource(w.group.sources[0],w.group),current:()=>({item:app.currentDetail.item,type:app.currentDetail.type,owner:app.currentDetail.owner}),
  reopen(d){if(d.owner!==app.activeProfile&&app.profiles.some(p=>p.id===d.owner))selectSourceProfile(d.owner);return showDetails(d.item,d.type);}});
function closeDetails(quiet) {
  if(!$('#detailsModal').classList.contains('hidden'))film.leave(quiet===true);
  const origin=app.currentDetail?.returnTo;
  $('#detailsModal').classList.add('hidden');syncWindowFocus();
  app.currentDetail = null;
  app.currentInfo = null;
  if ($('#playerModal').classList.contains('hidden')){
    document.body.classList.remove('no-scroll');if(origin?.isConnected)origin.focus({preventScroll:true});
  }
}
function playUrl(type, id, ext) { return makeUrl('/api/play', { profile: app.activeProfile, type, id, ext }); }
// What the downloads page shows for a task: the poster, and the season and episode when it is one.
function downloadMeta(type,id,item){
  const info=app.currentDetail?.item===item?app.currentInfo:null,art=historyArt(item||{})||safeImage(info?.info?.movie_image||info?.info?.cover_big||info?.info?.cover);
  if(type!=='series')return {art,title:item?.name};
  for(const [season,rows] of Object.entries(info?.episodes||{})){const ep=rows.find(row=>String(row.id)===String(id));if(ep)return {art,series:item.name,season,episode:ep.episode_num};}
  return {art,title:''};
}
async function downloadOne(type,id,ext,name='',item=app.currentDetail?.item) {
  if (!window.novaDesktop?.startMediaDownload) throw new Error('تنزيل الفيديو يحتاج تشغيل Infinity Studio كتطبيق Windows.');
  const data=await request('/api/download-link',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile:app.activeProfile,type,id,ext,name})});
  const result=await window.novaDesktop.startMediaDownload({url:data.url,format:data.format,name:data.name,meta:downloadMeta(type,id,item)});
  if (result?.cancelled) return toast(result.message||'تم إلغاء اختيار الملف',Boolean(result.message));
  toast('تمت إضافة الفيديو إلى مدير تنزيلات Infinity.');
}
async function downloadSeason(allSeasons=false) {
  const d=app.currentDetail;
  if (!d||d.type!=='series') return;
  if (!window.novaDesktop?.startBatchDownload) throw new Error('تنزيل الحلقات يحتاج تشغيل Infinity Studio كتطبيق Windows.');
  const data=await request('/api/download-batch',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile:app.activeProfile,seriesId:d.item.id,family:true,name:d.item.name,season:allSeasons?'':app.activeSeason})});
  const out=await window.novaDesktop.startBatchDownload({links:data.links,meta:{art:downloadMeta('movie','',d.item).art,series:d.item.name}});
  if (out?.cancelled) return;
  toast(`أُضيفت ${out.count} حلقة إلى قائمة التنزيلات`);
}
/** Saves the selected movie / complete series / chosen season directly; no Studio navigation or selection. */
async function downloadQuickPlaylist(scope='all') {
  const d=app.currentDetail;
  if (!d || !['movie','series'].includes(d.type)) throw new Error('افتح فيلمًا أو مسلسلًا أولًا');
  if (scope==='season' && d.type!=='series') throw new Error('تصدير الموسم للمسلسلات فقط');
  const selectedProfile=app.activeProfile;
  const season=scope==='season' ? app.activeSeason : '';
  if (scope==='season' && !season) throw new Error('اختر موسمًا صحيحًا أولًا');
  const body=quickPlaylistRequest({profile:selectedProfile,type:d.type,id:d.item.id,season});
  if(d.type==='series')body.family=true;
  toast('جار تجهيز ملف M3U من المحتوى المحدد…');
  const result=await request('/api/playlist-export',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  });
  validateQuickPlaylist(result,{type:d.type,id:d.item.id,season});
  const filename=quickPlaylistFilename(d.item.name,d.type,season);
  const content=playlistText(result.entries,'m3u');
  if (window.novaDesktop?.savePlaylist) {
    const savedFile=await window.novaDesktop.savePlaylist({filename,content});
    toast(`تم حفظ ${result.entries.length} رابطًا في التنزيلات باسم ${savedFile.filename}${result.credentialsIncluded?' — يحتوي الملف على بيانات الاشتراك':''}`);
  } else {
    saveTextFile(content,filename,'audio/x-mpegurl');
    toast(`بدأ تنزيل ${result.entries.length} رابطًا في ${filename}${result.credentialsIncluded?' — يحتوي الملف على بيانات الاشتراك':''}`);
  }
}
async function enqueueStudioList(input) {
  if(!window.novaDesktop?.startBatchDownload)throw new Error('افتح نسخة Infinity لويندوز لتنزيل الفيديوهات.');
  const data=await request('/api/download-import',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
  const out=await window.novaDesktop.startBatchDownload({links:data.links});
  if(out?.cancelled)return '';
  return 'أُضيف '+out.count+' إلى طابور التنزيل'+(data.skipped?'، وتم تخطّي '+data.skipped+' من القنوات أو الروابط المكررة أو غير المدعومة.':'.');
}
$('#studioImportForm').addEventListener('submit',async ev=>{
  ev.preventDefault();
  const file=$('#studioImportFile').files[0],button=$('#studioImportSubmit'),status=$('#studioImportStatus');
  button.disabled=true;status.textContent='جاري قراءة القائمة…';
  try{
    if(file?.size>8*1024*1024)throw new Error('الحد الأقصى لحجم القائمة 8 ميغابايت.');
    const text=file?await file.text():$('#studioImportText').value.trim();
    const url=$('#studioImportUrl').value.trim(),referer=$('#studioImportRef').value.trim();
    if(!url&&!text)throw new Error('أدخل رابطًا أو اختر ملفًا أو الصق قائمة.');
    const msg=await enqueueStudioList({url,text,referer});
    if(!msg){status.textContent='تم إلغاء اختيار المجلد';return;}
    $('#studioImportDialog').close();ev.target.reset();await setView('downloads');toast(msg);
  }catch(err){status.textContent=err.message;}finally{button.disabled=false;}
});
function saveTextFile(content, name, type='text/plain') {
  const url=URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}));
  const a=document.createElement('a');
  try{a.href=url;a.download=name;document.body.appendChild(a);a.click();}
  finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);}
}
let downloadFilter='all', downloadQuery='';
let downloadConcurrent=2;
let downloadSpeed=0;
let downloadRetries=2;
let downloadOptionsOpen=false,downloadTool=null,downloadDrag=null;
const openSeasons=new Set(),brokenArt=new Set();
function renderDownloads() {
  const all=[...localDownloads.values()];
  if(!all.length){
    $('#mainView').innerHTML=`<section class="downloads-start"><div class="downloads-start-icon">${icon('download')}</div><h1>التنزيلات</h1><p>نزّل فيلمًا أو حلقة من المكتبة، أو اختَر قائمة لتنزيل ملفاتها.</p><div><button type="button" class="btn btn-primary" data-action="studio-import-open">تنزيل قائمة من ملف أو رابط</button><button class="btn btn-secondary" data-action="go" data-view="movie">تصفح الأفلام</button></div></section>`;
    return;
  }
  if(downloadDrag)return;
  const content=document.createElement('template');
  content.innerHTML=downloadsMarkup({tasks:all,filter:downloadFilter,query:downloadQuery,open:openSeasons,settingsOpen:downloadOptionsOpen,
    options:{concurrent:downloadConcurrent,speed:downloadSpeed,retries:downloadRetries},tool:downloadTool,lang:settings.language,label,escape:e,icon,
    image:src=>{const url=settings.images?safeImage(src):'';return brokenArt.has(url)?'':url;}});
  const main=$('#mainView'),fresh=content.content;
  if(!main.querySelector('.dl-page')){main.replaceChildren(fresh);return;}
  // Progress arrives several times a second: change only what differs, so nothing on the page is rebuilt or blinks.
  for(const part of ['.dl-summary','.dl-tools','.dl-tabs','.dl-foot'])patchNode(main.querySelector(part),fresh.querySelector(part));
  const list=main.querySelector('.dl-list'),nextList=fresh.querySelector('.dl-list');
  if(list&&nextList)patchRows(list,nextList);
  else (list||main.querySelector('.dl-none')).replaceWith(nextList||fresh.querySelector('.dl-none'));
  $('#downloadOptions').hidden=!downloadOptionsOpen;
  for(const id of ['downloadConcurrency','downloadSpeed','downloadRetries'])if(document.activeElement!==$('#'+id))$('#'+id).value=fresh.querySelector('#'+id).value;
}
function patchNode(now,next){
  if(!now||!next)return;
  if(now.isEqualNode(next))return;
  if(now.nodeType===3&&next.nodeType===3){
    // Labels are replaced, not edited: the translator remembers a text node by its first wording.
    if(/\d/.test(now.data)&&/\d/.test(next.data))now.data=next.data;else now.replaceWith(next.cloneNode());return;
  }
  if(now.nodeName!==next.nodeName||now.nodeType!==1||now.childNodes.length!==next.childNodes.length||[...now.childNodes].some((n,i)=>n.nodeName!==next.childNodes[i].nodeName)){now.replaceWith(next.cloneNode(true));return;}
  for(const {name} of [...now.attributes])if(!next.hasAttribute(name))now.removeAttribute(name);
  for(const {name,value} of next.attributes)if(now.getAttribute(name)!==value)now.setAttribute(name,value);
  [...now.childNodes].forEach((child,i)=>patchNode(child,next.childNodes[i]));
}
function patchRows(list,nextList){
  const rows=new Map([...list.children].map(row=>[row.dataset.row,row]));
  [...nextList.children].forEach((next,i)=>{
    const row=rows.get(next.dataset.row);rows.delete(next.dataset.row);
    if(!row)list.insertBefore(next.cloneNode(true),list.children[i]||null);
    else{
      const at=list.children[i],focused=row.contains(document.activeElement)?document.activeElement.dataset.mode||'':'';
      if(at!==row)list.insertBefore(row,at||null);
      patchNode(row,next);
      if(focused&&!row.contains(document.activeElement))row.querySelector('[data-mode="'+CSS.escape(focused)+'"]')?.focus({preventScroll:true});
    }
  });
  for(const row of rows.values())row.remove();
}
// Drag a waiting download by its handle, or press the arrows on it.
function downloadOrder(){return [...document.querySelectorAll('.dl-row')].map(row=>[row,row.querySelector('[data-dl-grip]')?.dataset.dlGrip.split(',')]);}
async function moveDownload(ids,before){
  try{await window.novaDesktop.downloadMove(ids,before);await refreshDownloads();}catch(error){toast(error.message,true);}
}
$('#mainView').addEventListener('dragstart',event=>{
  const grip=event.target.closest?.('[data-dl-grip]');if(!grip)return;
  const row=grip.closest('.dl-row');downloadDrag={ids:grip.dataset.dlGrip.split(','),row};row.classList.add('is-dragged');
  event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain','');event.dataTransfer.setDragImage(row,20,20);
});
$('#mainView').addEventListener('dragover',event=>{
  if(!downloadDrag)return;const over=event.target.closest('.dl-row');
  document.querySelectorAll('.dl-row.drop-before,.dl-row.drop-after').forEach(el=>el.classList.remove('drop-before','drop-after'));
  if(!over||over===downloadDrag.row||!over.querySelector('[data-dl-grip]'))return;
  event.preventDefault();const box=over.getBoundingClientRect();
  over.classList.add(event.clientY<box.top+box.height/2?'drop-before':'drop-after');
});
$('#mainView').addEventListener('drop',event=>{
  const target=downloadDrag&&document.querySelector('.dl-row.drop-before,.dl-row.drop-after');if(!target)return;
  event.preventDefault();const {ids,row}=downloadDrag,rows=downloadOrder().filter(([el,list])=>list&&el!==row),at=rows.findIndex(([el])=>el===target);
  const next=rows[target.classList.contains('drop-before')?at:at+1];downloadDrag=null;moveDownload(ids,next?.[1][0]||null);
});
$('#mainView').addEventListener('dragend',()=>{downloadDrag=null;document.querySelectorAll('.dl-row').forEach(el=>el.classList.remove('is-dragged','drop-before','drop-after'));if(app.view==='downloads')renderDownloads();});
$('#mainView').addEventListener('keydown',async event=>{
  const grip=event.target.closest?.('[data-dl-grip]');if(!grip||!['ArrowUp','ArrowDown'].includes(event.key))return;
  event.preventDefault();event.stopPropagation();
  const key=grip.closest('.dl-row').dataset.row,rows=downloadOrder().filter(([,list])=>list),at=rows.findIndex(([row])=>row.dataset.row===key);
  if(event.key==='ArrowUp'?at===0:at===rows.length-1)return;
  await moveDownload(rows[at][1],event.key==='ArrowUp'?rows[at-1][1][0]:rows[at+2]?.[1][0]||null);
  document.querySelector('.dl-row[data-row="'+CSS.escape(key)+'"] [data-dl-grip]')?.focus({preventScroll:true});
});
async function playDownload(id){
  const fileId=await window.novaDesktop.downloadPlay(id),row=(await request('/api/offline')).find(r=>r.id===fileId);
  if(!row)throw Error(label('الملف مش متاح للتشغيل'));
  const list=assignQueue([offlineQueueRow(row)]);return playRow(list[0],list);
}
async function refreshDownloads() {
  if (!window.novaDesktop?.downloadsList) return renderDownloads();
  const dlOptions=await window.novaDesktop.downloadsSettings?.();
  downloadConcurrent=dlOptions?.concurrent||2;downloadSpeed=dlOptions?.speedKBps||0;downloadRetries=dlOptions?.maxRetries??2;
  if(!downloadTool)window.novaDesktop.ytdlp?.().then(state=>{downloadTool=state;if(app.view==='downloads')renderDownloads();}).catch(()=>{});
  const tasks=await window.novaDesktop.downloadsList();
  localDownloads.clear();for(const t of tasks)localDownloads.set(t.id,t);
  if (app.view==='downloads')renderDownloads();
}
function persistExtractQueue() {
  saveLocal('nova.playlist.queue.v1', extractQueue);
}
function selectedExtractProfiles() {
  return [...document.querySelectorAll('[data-extract-profile]:checked')].map(n=>n.dataset.extractProfile);
}
function renderPlaylistStudio() {
  if (!extractProfiles.size && app.activeProfile) extractProfiles.add(app.activeProfile);
  $('#mainView').innerHTML=`<div class="studio-heading"><div><h1>اصنع قائمتك <span class="gradient-text">بالترتيب اللي تختاره.</span></h1><p>حدد الأفلام والقنوات والمسلسلات بالترتيب، ثم حرّك أي عنصر قبل تصدير M3U أو TXT.</p></div><div class="settings-mark">${icon('list')}</div></div>
  <section class="studio-section playlist-form"><div class="studio-section-head"><span class="studio-section-icon">${icon('sliders')}</span><div><h2>1. ابحث واختار العناصر</h2><p>تقدر تجمع عناصر من اشتراكات وأقسام مختلفة. إضافتك الأولى تظهر أولًا في قائمة الترتيب.</p></div></div>
  <div class="playlist-source-section"><strong>مصادر البحث</strong><div class="playlist-source-list">${app.profiles.map(p=>`<label><input type="checkbox" data-extract-profile="${e(p.id)}" ${extractProfiles.has(p.id)?'checked':''}>${e(p.name)}</label>`).join('') || '<small>أضف اشتراك IPTV أولًا</small>'}</div></div>
  <div class="playlist-grid"><label>نوع المحتوى<select id="extractType" class="studio-select"><option value="live">القنوات المباشرة</option><option value="movie" selected>الأفلام</option><option value="series">المسلسلات (تُصدَّر حلقاتها)</option></select></label>
  <label>التصنيف<select id="extractCategory" class="studio-select"><option value="">كل التصنيفات</option></select></label>
  <label>اسم / بحث<input id="extractQuery" placeholder="اسم فيلم أو قناة أو مسلسل" type="search"></label>
  <label>صيغة الملف<select id="extractFormat" class="studio-select"><option value="m3u">M3U — VLC وIPTV</option><option value="txt">TXT — روابط التشغيل</option></select></label>
  <label>الحد الأقصى للروابط<select id="extractLimit" class="studio-select"><option>100</option><option selected>500</option><option>1000</option><option>3000</option></select></label>
  <label id="extractShowsWrap" class="hidden">عدد المسلسلات عند تصدير نتائج البحث<select id="extractShows" class="studio-select"><option>5</option><option selected>20</option><option>50</option><option>100</option></select></label>
  <label id="extractSeasonWrap" class="hidden">الموسم (لتصدير نتائج البحث بدون قائمة يدوية)<input id="extractSeason" type="number" min="1" max="300" placeholder="فارغ = كل المواسم"></label></div>
  <div class="playlist-actions"><button class="btn btn-secondary" data-action="studio-import-open">تنزيل قائمة من ملف أو رابط</button><button class="btn btn-secondary" data-action="studio-download-selection">تنزيل الفيديوهات المحددة</button><button class="btn btn-secondary" data-action="playlist-preview">${icon('search')} عرض نتائج البحث واختيار العناصر</button><button class="btn btn-primary" data-action="playlist-export">${icon('download')} حفظ البلايليست بنفس الترتيب</button></div>
  <div class="playlist-preview-items hidden" id="playlistSelection"><div class="download-toolbar"><strong id="playlistCandidatesTitle">نتائج البحث</strong><div class="download-task-actions"><button class="btn btn-ghost" data-action="extract-select-all">اختيار كل النتائج المعروضة</button><button class="btn btn-ghost" data-action="extract-clear-visible">إلغاء اختيار المعروض</button></div></div><div id="playlistRows"></div><button id="playlistShowMore" class="btn btn-ghost hidden" data-action="extract-more" style="margin-top:13px">عرض نتائج إضافية</button></div>
  <section class="nova-projects" aria-label="مشاريع البلايليست المحفوظة">
    <div class="nova-project-title"><div><h2>مشاريعي المحفوظة</h2><p>احفظ ترتيبك الحالي باسم، وافتحه بعد إغلاق التطبيق. البيانات المحفوظة أسماء ومعرّفات فقط، بدون روابط البث.</p></div><span class="nova-project-counter" id="projectCount">0 / 12</span></div>
    <div class="nova-project-controls"><label>مشروع محفوظ<select id="playlistProjectSelect" class="studio-select"><option value="">مشروع جديد / غير محدد</option></select></label><label>اسم المشروع<input type="text" id="playlistProjectName" maxlength="90" placeholder="مثال: قائمة أفلام الجمعة"></label></div>
    <div class="nova-project-buttons"><button class="btn btn-primary" data-action="project-save">حفظ الترتيب الحالي</button><button class="btn btn-secondary" data-action="project-new">حفظ كمشروع جديد</button><button class="btn btn-ghost" data-action="project-open">فتح المشروع</button><button class="btn btn-ghost" data-action="project-export">نسخة احتياطية JSON</button><button class="btn btn-ghost" data-action="project-import">استيراد مشروع</button><button class="btn btn-ghost" data-action="project-delete">حذف المشروع</button></div>
    <input type="file" id="playlistProjectFile" accept="application/json,.json" class="hidden">
    <p id="novaProjectStatus" class="nova-project-status" aria-live="polite">حفظ المشروع لا يصدر M3U؛ استخدم زر «حفظ البلايليست» للتصدير النهائي.</p>
  </section>
  <section class="playlist-queue-panel" aria-labelledby="playlistOrderHeading"><div class="playlist-queue-header"><div><span class="playlist-step-tag">الخطوة الثانية</span><h2 id="playlistOrderHeading">2. رتب البلايليست قبل التصدير</h2><p>اسحب أي سطر أو استخدم الأسهم. اضغط القلم لتعديل اسم العنصر أو مجموعته قبل التصدير. ترتيبك وتعديلاتك محفوظان بالمشاريع.</p></div><strong class="playlist-queue-count" id="extractQueueCount">0 عناصر</strong></div>
  <div class="playlist-order-toolbar"><button class="btn btn-primary" type="button" data-action="studio-play" ${extractQueue.length?'':'disabled'}>${icon('play')} ${e(label('تشغيل البلايليست'))}</button><label>ترتيب سريع<select class="studio-select" id="extractSort"><option value="manual">ترتيب يدوي (الحالي)</option><option value="picked">حسب وقت الاختيار</option><option value="name">الاسم أ ← ي</option><option value="name-desc">الاسم ي ← أ</option><option value="type">حسب نوع المحتوى</option><option value="source">حسب الاشتراك</option></select></label><button class="btn btn-ghost" data-action="extract-reset-order">استعادة ترتيب الاختيار</button><button class="btn btn-ghost" data-action="extract-dedupe">إزالة التكرارات بالاسم</button><button class="btn btn-ghost" data-action="extract-clear-all">تفريغ القائمة</button></div>
  <div id="extractQueueRows" class="playlist-queue-list" aria-live="polite"></div><div id="playlistEpisodeEditor" class="nova-episode-editor hidden" aria-live="polite"></div><div class="playlist-queue-note" id="extractQueueNote">لو لم تختر أي عنصر، يمكنك تصدير نتائج البحث العادية، بترتيب السيرفر.</div></section>
  <p class="playlist-warning">تنبيه خصوصية: ملفات Xtream قد تتضمن بيانات الاشتراك في روابط البث. لا تشاركها بدون تصريح. تُحفظ قائمة الترتيب على جهازك بمعرّفات العناصر وأسمائها فقط، بدون روابط البث.</p><div id="playlistStatus" class="playlist-status" aria-live="polite"></div></section>`;
  renderExtractQueue();
  renderPlaylistProjects();
  $('#playlistProjectFile')?.addEventListener('change',importPlaylistProjectFile);
  updatePlaylistCategories();
}
function renderExtractQueue() {
  const list = $('#extractQueueRows'), counter = $('#extractQueueCount'), note = $('#extractQueueNote');
  if (!list || !counter) return;
  counter.textContent = `${extractQueue.length} عنصر`;
  const playButton=$('[data-action="studio-play"]');if(playButton)playButton.disabled=!extractQueue.length;
  const names = {live:'قناة',movie:'فيلم',series:'مسلسل'};
  list.innerHTML = extractQueue.length ? extractQueue.map((item,idx)=>`<div class="playlist-queue-row" draggable="${extractEditKey===item.key?'false':'true'}" tabindex="0" data-queue-key="${e(item.key)}" aria-label="${e(item.name)}، ترتيب ${idx+1}">
    <span class="playlist-grab" title="اسحب لإعادة الترتيب" aria-hidden="true">⠿</span><span class="playlist-position">${idx+1}</span>
    <span class="playlist-queue-name" dir="auto">${e(item.alias||item.name)}${item.alias?` <small class="playlist-original-name">(${e(item.name)})</small>`:''}</span><small class="playlist-queue-source">${e(names[item.type])} · ${e(item.group||item.sourceName || app.profiles.find(p=>p.id===item.profile)?.name || 'مصدر غير متاح')}</small>
    <span class="playlist-queue-actions">${item.type==='series'?`<button class="queue-icon-btn nova-ep-config" data-action="extract-episodes" data-key="${e(item.key)}" title="اختيار وترتيب حلقات المسلسل">${item.episodeMode==='custom'?`✓ ${item.episodeOrder.length} حلقة`:'☷ الحلقات'}</button>`:''}<button class="queue-icon-btn" data-action="extract-edit" data-key="${e(item.key)}" title="تعديل الاسم والمجموعة" aria-label="تعديل الاسم والمجموعة">✎</button><button class="queue-icon-btn" data-action="extract-up" data-key="${e(item.key)}" ${idx===0?'disabled':''} aria-label="تحريك لأعلى" title="تحريك لأعلى">↑</button><button class="queue-icon-btn" data-action="extract-down" data-key="${e(item.key)}" ${idx===extractQueue.length-1?'disabled':''} aria-label="تحريك لأسفل" title="تحريك لأسفل">↓</button><button class="queue-icon-btn queue-remove" data-action="extract-remove" data-key="${e(item.key)}" aria-label="إزالة ${e(item.name)}" title="إزالة من التحديد">×</button></span>
    ${extractEditKey===item.key?`<div class="playlist-inline-editor" data-editor-key="${e(item.key)}"><label>الاسم عند التصدير<input class="playlist-alias-input" maxlength="200" placeholder="الاسم الأصلي: ${e(item.name)}" value="${e(item.alias||'')}"></label><label>المجموعة داخل M3U<input class="playlist-group-input" maxlength="150" placeholder="اتركها فارغة للاسم الافتراضي" value="${e(item.group||'')}"></label><button class="btn btn-primary" data-action="extract-edit-save" data-key="${e(item.key)}">حفظ التعديل</button><button class="btn btn-ghost" data-action="extract-edit-cancel">إلغاء</button></div>`:''}
  </div>`).join('') : `<div class="playlist-order-empty">ما اخترتش حاجة لسه. اضغط «عرض نتائج البحث»، واختار العناصر بالترتيب اللي تحبه.</div>`;
  if (note) note.textContent = extractQueue.length
    ? `جاهز لتصدير ${extractQueue.length} عنصر (المسلسل الواحد قد ينتج عدة حلقات). آخر ترتيب معروض هو ترتيب التصدير.`
    : 'إذا صدّرت بدون اختيار، هيتم استخراج نتائج البحث المطابقة بترتيب السيرفر.';
  const selectedKeys=selectedExtractKeys();
  document.querySelectorAll('[data-extract-item]').forEach(input => input.checked = selectedKeys.has(input.dataset.extractItem));
  if (episodeEditor) renderEpisodeEditor();
}
function episodeDraftOrdered() {
  if(!episodeEditor)return [];
  const map=new Map(episodeEditor.all.map(ep=>[ep.id,ep]));
  return episodeEditor.order.map(id=>map.get(id)).filter(Boolean);
}
function renderEpisodeEditor(){
  const box=$('#playlistEpisodeEditor');if(!box)return;
  if(!episodeEditor){box.classList.add('hidden');box.innerHTML='';return;}
  const x=episodeEditor;box.classList.remove('hidden');
  const seasons=[...new Set(x.all.map(ep=>ep.season))];
  if(!seasons.includes(x.season))x.season=seasons[0]||'';
  const shown=x.all.filter(ep=>ep.season===x.season);
  const pickedIds=new Set(x.order);
  const selected=episodeDraftOrdered();
  box.innerHTML=`<div class="nova-episode-head"><div><strong>اختيار وترتيب حلقات «${e(x.name)}»</strong><p>رتّب المختار بالأسهم؛ الملف النهائي هيحفظ بنفس الترتيب. التغييرات لا تُحفظ إلا بعد «اعتماد الحلقات».</p></div><button class="btn btn-ghost" data-action="ep-cancel">إغلاق</button></div>
  <div class="nova-episode-tools"><label>الموسم <select id="episodeSeasonFilter" class="studio-select">${seasons.map(s=>`<option value="${e(s)}" ${s===x.season?'selected':''}>${e(s)}</option>`).join('')}</select></label><button class="btn btn-secondary" data-action="ep-all">كل الحلقات</button><button class="btn btn-ghost" data-action="ep-season-all">إضافة الموسم المعروض</button><button class="btn btn-ghost" data-action="ep-season-none">حذف حلقات الموسم المعروض</button><button class="btn btn-ghost" data-action="ep-none">إلغاء كل الاختيارات</button></div>
  <div class="nova-episode-columns"><div class="nova-episode-picker"><h4>حلقات الموسم ${e(x.season)} (${shown.length})</h4>${shown.map(ep=>`<label><input type="checkbox" data-episode-pick="${e(ep.id)}" ${pickedIds.has(ep.id)?'checked':''}><span>${e(ep.title||`حلقة ${ep.number}`)}</span><small>حلقة ${e(ep.number)}</small></label>`).join('')}</div>
  <div class="nova-episode-picked"><h4>الترتيب النهائي (${selected.length})</h4>${selected.length?selected.map((ep,i)=>`<div class="nova-episode-picked-row"><span>${i+1}</span><strong dir="auto">${e(ep.title||`الحلقة ${ep.number}`)}</strong><small>S${e(ep.season)} E${e(ep.number)}</small><button data-action="ep-up" data-id="${e(ep.id)}" ${i===0?'disabled':''} aria-label="لأعلى">↑</button><button data-action="ep-down" data-id="${e(ep.id)}" ${i===selected.length-1?'disabled':''} aria-label="لأسفل">↓</button></div>`).join(''):'<p>اختار حلقات من القائمة على اليمين.</p>'}</div></div>
  <div class="nova-episode-actions"><span>${selected.length} من ${x.all.length} حلقة محددة</span><button class="btn btn-primary" data-action="ep-save" ${selected.length?'':'disabled'}>اعتماد الحلقات والترتيب</button><button class="btn btn-ghost" data-action="ep-reset">إعادة كل المسلسل للوضع الافتراضي</button></div>`;
}
async function openEpisodeEditor(key){
  const item=extractQueue.find(row=>row.key===key);
  if(!item||item.type!=='series')return;
  const box=$('#playlistEpisodeEditor');box.classList.remove('hidden');box.textContent='جارِ جلب حلقات المسلسل…';
  episodeEditor=null;
  try{
    const data=await request(makeUrl('/api/info',{profile:item.profile,type:'series',id:item.id}));
    if(!extractQueue.some(x=>x.key===key) || app.view!=='playlist')return;
    const providerEpisodes=flattenEpisodes(data.episodes||{});
    if(providerEpisodes.length>3000)throw new Error('المسلسل يحتوي على أكثر من 3000 حلقة. قسّم التصدير حسب الموسم.');
    const all=providerEpisodes.map(ep=>({id:String(ep.id),season:String(ep.season),number:String(ep.episode_num||ep.episode||''),title:String(ep.title||'')}))
      .filter(ep=>ep.id&&ep.id!=='undefined');
    if(!all.length)throw new Error('مزود IPTV لم يرجع حلقات قابلة للتحرير لهذا المسلسل');
    const known=new Set(all.map(ep=>ep.id));
    const old=item.episodeMode==='custom'?item.episodeOrder.filter(ep=>known.has(ep.id)).map(ep=>ep.id):all.map(ep=>ep.id);
    episodeEditor={key,name:item.name,all,order:old,season:all[0].season};
    renderEpisodeEditor();box.scrollIntoView({behavior:'smooth',block:'nearest'});
  }catch(error){box.textContent=error.message;toast(error.message,true);}
}
function updateEpisodeDraft(action,id){
  const x=episodeEditor;if(!x)return;
  if(action==='ep-all')x.order=x.all.map(ep=>ep.id);
  if(action==='ep-none')x.order=[];
  if(action==='ep-season-all')for(const ep of x.all.filter(y=>y.season===x.season))if(!x.order.includes(ep.id))x.order.push(ep.id);
  if(action==='ep-season-none')x.order=x.order.filter(k=>!x.all.some(y=>y.id===k&&y.season===x.season));
  if(action==='ep-up'||action==='ep-down'){
    const index=x.order.indexOf(id),next=index+(action==='ep-up'?-1:1);
    if(index>=0&&next>=0&&next<x.order.length)[x.order[index],x.order[next]]=[x.order[next],x.order[index]];
  }
  renderEpisodeEditor();
}
function renderPlaylistProjects(){
  const target=$('#playlistProjectSelect');if(!target)return;
  const selected=playlistProjects.find(p=>p.id===activePlaylistProjectId);
  target.innerHTML='<option value="">مشروع جديد / غير محدد</option>'+playlistProjects.map(p=>`<option value="${e(p.id)}" ${p.id===activePlaylistProjectId?'selected':''}>${e(p.name)} (${p.rows.length})</option>`).join('');
  $('#projectCount').textContent=`${playlistProjects.length} / 12`;
  $('#playlistProjectName').value=selected?.name||'';
}
function persistPlaylistProjects(){
  // Do not silently claim a save if local storage quota is exceeded.
  localStorage.setItem(PLAYLIST_PROJECTS_KEY,JSON.stringify(playlistProjects));
  localStorage.setItem('nova.playlist.activeProject',activePlaylistProjectId);
}
function writePlaylistProjects(next,id){
  const previous=playlistProjects,oldId=activePlaylistProjectId;
  playlistProjects=next;activePlaylistProjectId=id;
  try{persistPlaylistProjects();}catch(error){playlistProjects=previous;activePlaylistProjectId=oldId;throw new Error('مساحة حفظ المشاريع ممتلئة؛ صدّر مشروعًا كنسخة احتياطية أو احذف بعض المشاريع');}
  renderPlaylistProjects();
}
function savePlaylistProject(asNew=false){
  const name=$('#playlistProjectName')?.value.trim()||'';
  const id=(!asNew&&activePlaylistProjectId)||(globalThis.crypto?.randomUUID?.()||`project-${Date.now()}-${Math.floor(Math.random()*1e8)}`);
  writePlaylistProjects(upsertProject(playlistProjects,{id,name,rows:extractQueue}),id);
  $('#novaProjectStatus').textContent=`تم حفظ «${name}» (${extractQueue.length} عنصر) على الجهاز.`;
  toast('تم حفظ مشروع البلايليست');
}
function openPlaylistProject(){
  const project=playlistProjects.find(p=>p.id===activePlaylistProjectId);
  if(!project)throw new Error('اختار مشروعًا محفوظًا');
  saveExtractQueue(normalizeSelection(project.rows));
  $('#novaProjectStatus').textContent=`تم فتح «${project.name}». يمكنك تعديل الترتيب وحفظه من جديد.`;
  toast(`تم فتح المشروع: ${project.name}`);
}
function downloadPlaylistProject(){
  const project=playlistProjects.find(p=>p.id===activePlaylistProjectId);
  if(!project)throw new Error('اختار المشروع المطلوب');
  saveTextFile(exportProject(project),`Infinity-Project-${project.name.replace(/[\\/:*?"<>|]/g,'_')}.json`,'application/json');
}
async function importPlaylistProjectFile(ev){
  const file=ev.target.files?.[0];if(!file)return;
  try{
    if(file.size>2_000_000)throw new Error('الملف أكبر من 2MB');
    const candidate=importProject(await file.text(),globalThis.crypto?.randomUUID?.()||`import-${Date.now()}-${Math.floor(Math.random()*1e8)}`);
    const next=upsertProject(playlistProjects,candidate);
    writePlaylistProjects(next,candidate.id);
    $('#novaProjectStatus').textContent=`تم استيراد «${candidate.name}». اضغط «فتح المشروع» لتحميل ترتيبه.`;
    toast('تم استيراد المشروع بنجاح');
  }catch(err){toast(err.message,true);}finally{ev.target.value='';}
}
function saveExtractQueue(rows) {
  extractQueue = rows;
  persistExtractQueue();
  const sel = $('#extractSort'); if (sel) sel.value='manual';
  renderExtractQueue();
}
function clearExtractResults(){
  ++extractPreviewId;
  extractCandidateLookup.clear();
  extractCandidates=[];
  extractCandidateCount=150;
  $('#playlistRows')?.replaceChildren();
}
function selectedExtractKeys(){
  return new Set(extractQueue.map(row=>row.key));
}
function renderExtractCandidates() {
  const target=$('#playlistSelection'); if (!target) return;
  target.classList.remove('hidden');
  const selectedKeys=selectedExtractKeys();
  const shown=extractCandidates.slice(0,extractCandidateCount);
  $('#playlistCandidatesTitle').textContent=`${extractCandidates.length} نتيجة · المعروض ${shown.length}`;
  $('#playlistRows').innerHTML=shown.length?shown.map(item=>`<label class="playlist-choice"><input type="checkbox" data-extract-item="${e(item.key)}" ${selectedKeys.has(item.key)?'checked':''}><span dir="auto">${e(item.name)}</span><small>${e(item.sourceName)} · ${e(({live:'قناة',movie:'فيلم',series:'مسلسل'})[item.type])}</small></label>`).join(''):'<div class="playlist-order-empty">لا توجد نتائج مطابقة. جرب تغيير كلمة البحث أو القسم.</div>';
  $('#playlistShowMore').classList.toggle('hidden',extractCandidates.length<=extractCandidateCount);
}
async function updatePlaylistCategories() {
  const sel=$('#extractCategory'); if(!sel)return;
  const type=$('#extractType').value;
  $('#extractShowsWrap').classList.toggle('hidden',type!=='series');
  $('#extractSeasonWrap').classList.toggle('hidden',type!=='series');
  const sources=selectedExtractProfiles();
  if(sources.length!==1) {
    sel.innerHTML='<option value="">كل التصنيفات (بحث في عدة اشتراكات)</option>';
    sel.disabled=true;
    return;
  }
  sel.disabled=false;
  sel.innerHTML='<option value="">جار جلب التصنيفات…</option>';
  try { const cats=await getCategories(type,sources[0]); if(!sel.isConnected||$('#extractType').value!==type||selectedExtractProfiles().join()!==sources.join())return;
    sel.innerHTML='<option value="">كل التصنيفات</option>'+cats.slice(0,500).map(c=>`<option value="${e(c.id)}">${e(c.name)}</option>`).join('');
  } catch(err) {sel.innerHTML='<option value="">كل التصنيفات</option>';$('#playlistStatus').textContent=err.message;}
}
async function previewExtractCandidates() {
  const type=$('#extractType').value, category=$('#extractCategory').value, query=$('#extractQuery').value.trim().toLocaleLowerCase();
  const sources=selectedExtractProfiles(), status=$('#playlistStatus');
  if (!sources.length) {status.textContent='اختار اشتراكًا للبحث أولًا';return;}
  const requestId=++extractPreviewId;
  status.textContent=`جار البحث في ${sources.length} اشتراك…`;
  const result=await Promise.allSettled(sources.map(id=>getCatalog(type,sources.length===1?category:'',id)));
  if (requestId!==extractPreviewId || app.view!=='playlist') return;
  clearExtractResults();
  let failed=0;
  for (let i=0;i<result.length;i++) {
    if (result[i].status!=='fulfilled') { failed++;continue; }
    const source=app.profiles.find(p=>p.id===sources[i]);
    for (const item of result[i].value) {
      if(query&&!String(item.name||'').toLocaleLowerCase().includes(query))continue;
      const row={profile:sources[i],type,id:String(item.id),name:String(item.name||item.id),sourceName:source?.name||sources[i]};
      row.key=selectionKey(row.profile,row.type,row.id);
      if(extractCandidateLookup.has(row.key))continue;
      extractCandidateLookup.set(row.key,row);extractCandidates.push(row);
    }
  }
  renderExtractCandidates();
  status.textContent=`وجدت ${extractCandidates.length} عنصرًا${failed?`، وتعذر جلب ${failed} اشتراك`:''}. الاختيار يُضاف إلى قائمة الترتيب في الأسفل، ولن تُفقد اختياراتك السابقة عند تغيير البحث.`;
}
async function exportPlaylist(asDownload=false) {
  const status=$('#playlistStatus');
  const sources=selectedExtractProfiles(),ordered=extractQueue.filter(x=>app.profiles.some(p=>p.id===x.profile));
  if(extractQueue.length && ordered.length!==extractQueue.length){status.textContent='بعض عناصر الترتيب مرتبطة باشتراك محذوف. احذفها من القائمة أولًا.';return;}
  if(!ordered.length&&!sources.length) {status.textContent='اختر اشتراكًا واحدًا على الأقل';return;}
  const type=$('#extractType').value,category=$('#extractCategory').value,query=$('#extractQuery').value,format=$('#extractFormat').value;
  const maxLinks=Number($('#extractLimit').value),season=$('#extractSeason').value;
  const usedSources=ordered.length?[...new Set(ordered.map(x=>x.profile))]:sources;
  if (!asDownload && usedSources.some(id=>app.profiles.find(x=>x.id===id)?.kind==='xtream') && !confirm('ملفات Xtream قد تتضمن بيانات الاشتراك داخل الروابط. هل تريد حفظ القائمة محليًا؟')) {status.textContent='تم إلغاء التصدير';return;}
  status.textContent='جار تجهيز الروابط حسب ترتيبك…';
  try {
    let entries=[];let truncated=false;
    if (ordered.length) {
      const groups=groupedSelections(ordered),received=[];
      for (let i=0;i<groups.length;i++) {
        const group=groups[i]; status.textContent=`استخراج المجموعة ${i+1} من ${groups.length} مع الحفاظ على ترتيب الاختيارات…`;
        const body={profile:group.profile,type:group.type,format,category:'',query:'',limit:group.type==='series'?3000:maxLinks,ids:group.ids,maxShows:group.ids.length,season:group.type==='series'?'':'',includeEntries:true};
        const r=await request('/api/playlist-export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
        received.push({profile:group.profile,type:group.type,entries:r.entries||[]});
        truncated ||= !!r.truncated;
      }
      if(truncated && ordered.some(row=>row.type==='series'))throw new Error('عدد الحلقات أكبر من حد التجهيز الآمن. اختر مسلسلات أقل في كل قائمة.');
      const resolvedKeys=new Set(received.flatMap(group=>(group.entries||[]).map(entry=>selectionKey(group.profile,group.type,entry.parentId))));
      const missing=ordered.filter(row=>!resolvedKeys.has(row.key));
      if(missing.length)throw new Error(`تعذر استخراج ${missing.length} عنصر مختار (${missing.slice(0,3).map(x=>x.name).join('، ')}). لم يُحفظ الملف حتى لا تُفقد عناصر من قائمتك.`);
      entries=customizeOrderedEntries(ordered,received);
      if(!entries.length)throw new Error('تعذر تجهيز روابط العناصر التي اخترتها');
    } else {
      // Unselected export keeps the original full-search workflow.
      const results=[];
      for (let i=0;i<sources.length;i++) {
        status.textContent=`استخراج المصدر ${i+1} من ${sources.length}…`;
        const body={profile:sources[i],type,category:sources.length===1?category:'',query,format,limit:maxLinks,maxShows:Number($('#extractShows').value),season,includeEntries:true};
        results.push(await request('/api/playlist-export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}));
      }
      entries=results.flatMap(r=>r.entries||[]);
      truncated=results.some(r=>r.truncated);
    }
    if(entries.length>maxLinks){
      if(ordered.length)throw new Error(`اختياراتك تضم ${entries.length} رابطًا، والحد الحالي ${maxLinks}. ارفع الحد قبل التصدير حتى لا تفقد أي حلقة.`);
      entries=entries.slice(0,maxLinks);truncated=true;
    }
    if(asDownload){
      if(truncated)throw new Error('تجاوزت الاختيارات حد الروابط. ارفع الحد أو حدّد دفعة أصغر.');
      const videos=entries.filter(row=>row.type!=='live');
      if(!videos.length)throw new Error('اختر أفلامًا أو حلقات للتنزيل.');
      const msg=await enqueueStudioList({text:playlistText(videos,'m3u')});
      status.textContent=msg||'تم إلغاء اختيار المجلد';if(msg)toast(msg);return;
    }
    const contents=playlistText(entries,format);
    saveTextFile(contents,`Infinity-Ordered-${Date.now()}.${format}`,format==='m3u'?'audio/x-mpegurl':'text/plain');
    status.textContent=`تم حفظ ${entries.length} رابطًا بنفس ترتيب القائمة${truncated?' (تم تطبيق الحد الأقصى للروابط)':''}.`;
    toast(`تم تصدير ${entries.length} رابطًا بالترتيب`);
  }catch(err){status.textContent=err.message;toast(err.message,true);}
}
let downloadPaintTimer;
window.novaDesktop?.onDownloadUpdate?.(data=>{
  if(data.removed)localDownloads.delete(data.id);else localDownloads.set(data.id,data);
  if(app.view==='downloads'&&!downloadPaintTimer)downloadPaintTimer=setTimeout(()=>{
    downloadPaintTimer=null;if(app.view==='downloads')renderDownloads();
  },220);
});
let playbackRequest = 0;
let playerReturnTarget=null, returnCard=null, noticeTimer, headerTimer;
function episodeTitle(p){
  if(p.type!=='series' || !p.playingEpisode)return p.item.name;
  const ep=p.playingEpisode;
  return [p.item.name,ep.season?'الموسم '+ep.season:'',ep.episode_num||ep.episode?'الحلقة '+(ep.episode_num||ep.episode):ep.title].filter(Boolean).join(' · ');
}
function restoreLibraryFocus(){
  const card=returnCard&&document.querySelector('.media-card[data-type="'+CSS.escape(returnCard.type)+'"][data-id="'+CSS.escape(returnCard.id)+'"]');
  const hero=app.view==='home'&&app.featured&&returnCard?.type===app.featured.type&&returnCard.id===String(app.featured.item.id)?document.querySelector('[data-action="featured-play"]'):null;
  const tile=returnCard&&document.querySelector('.resume-tile[data-type="'+CSS.escape(returnCard.type)+'"][data-id="'+CSS.escape(returnCard.id)+'"]');
  const target=playerReturnTarget?.isConnected&&playerReturnTarget.getClientRects().length?playerReturnTarget:hero||tile||card||document.querySelector('.nav-item.active');
  if(target && target!==document.body)target.focus({preventScroll:true});
  playerReturnTarget=null;returnCard=null;
}
function revealWatchHeader(){
  $('#playerModal').classList.add('watch-header-visible');clearTimeout(headerTimer);
  headerTimer=setTimeout(()=>$('#playerModal').classList.remove('watch-header-visible'),2300);
}
function recordStall(p,waiting){
  if(!p)return;
  if(waiting){
    if(p.firstPlaybackMs!=null && p.stallAt==null){p.stallAt=performance.now();p.stallCount++;}
  }else if(p.stallAt!=null){p.stallMs+=performance.now()-p.stallAt;p.stallAt=null;}
}
function playbackStarted(p){
  if(p && p.firstPlaybackMs==null)p.firstPlaybackMs=Math.max(0,performance.now()-p.startedAt);
  recordStall(p,false);
}
function clearPlaybackNotice(){
  clearTimeout(noticeTimer);
  $('#playbackNotice').hidden=true;
  $('#playerModal').classList.remove('has-watch-notice');
}
function showPlaybackNotice(message,recover=false){
  if(!app.currentPlayback)return;
  clearTimeout(noticeTimer);
  $('#noticeMessage').textContent=message;$('#playerState').textContent=message;
  $('#noticeRetry').hidden=!recover;$('#noticeSources').hidden=!recover;
  $('#playbackNotice').hidden=false;$('#playerModal').classList.add('has-watch-notice');

}
function syncChannelQuality(p){
  const choices=$('#channelVariant'),multiple=p?.variants?.length>1;
  choices.parentElement.hidden=!multiple;
  $('#qualitySelect').parentElement.hidden=!!multiple&&!(app.hls?.levels?.length>1);
  choices.replaceChildren();
  if(!multiple)return;
  choices.add(new Option(followText('تلقائي','Auto'),'auto'));
  for(const row of p.variants)choices.add(new Option(row.label,String(row.item.id)));
  choices.value=p.manualRate||(!p.rateOptIn&&(!app.playbackAutoFallback||settings.hlsQuality!=='auto'))?p.id:'auto';
  $('#channelRate').textContent=followText('الحالي · ','Current · ')+(p.variants.find(x=>String(x.item.id)===p.id)?.label||'');
}
async function loadChannelQuality(p){
  syncChannelQuality(null);
  if(p.type!=='live'||!liveLabel(p.item.name))return;
  try{
    const [list,categories]=await Promise.all([getCatalog('live','',p.profile),getCategories('live',p.profile).catch(()=>[])]);
    if(app.currentPlayback!==p)return;
    p.variants=channelOptions(list,p.id,categories);
    if(!$('#video').paused)armDecoderStart(p);
    syncChannelQuality(p);updateQuickControls();
  }catch{/* Playback does not depend on the optional channel list. */}
}
async function changeRate(p,row,manual){
  if(!row||app.currentPlayback!==p||p.casting||p.changingRate||p.playbackId!==playbackRequest)return;
  const item=row.item,id=String(item.id);
  if(id===p.id){p.manualRate=manual;syncChannelQuality(p);updateQuickControls();return;}
  p.changingRate=true;
  try{
    const queue=app.playerQueue.map(r=>r.queueKey===p.queueKey?{...r,item,id,ext:item.extension||'m3u8'}:r);
    await play(item,'live',id,item.extension||'m3u8',{profile:p.profile,queue,queueKey:p.queueKey,manualRate:manual,rateOptIn:!manual&&p.rateOptIn});
    const next=app.currentPlayback;
    if(!manual&&next?.id===id&&next.profile===p.profile){
      next.rateReason=p.network.ratio;
      toast(followText('تم خفض معدل البث بسبب بطء التحميل · ','Slow stream, switched to ')+row.label);
    }
  }finally{p.changingRate=false;}
}
$('#channelVariant').addEventListener('change',ev=>{
  const p=app.currentPlayback;
  if(!p?.variants)return;
  if(ev.target.value==='auto'){
    p.manualRate=false;
    p.rateOptIn=true;
    syncChannelQuality(p);updateQuickControls();return;
  }
  void changeRate(p,p.variants.find(x=>String(x.item.id)===ev.target.value),true);
});
function armDecoderStart(p){
  if(p?.type!=='live'||!p.compatActive||p.firstPlaybackMs!=null||p.casting||p.reopening||p.manualRate)return;
  p.stallAt??=performance.now();
  clearTimeout(p.rateTimer);
  p.rateTimer=setTimeout(()=>checkLiveBuffer(p),Math.max(0,8050-(performance.now()-p.stallAt)));
}
async function checkLiveBuffer(p){
  if(app.currentPlayback!==p||p.casting||p.reopening||p.stallAt==null||p.liveFailed)return;
  if(app.hls)return assessChannel(p);
  if(!p.compatActive||!p.liveKey||p.qualityPending||p.manualRate||$('#video').paused)return;
  if(!p.variants?.length||!lowerChannel(p.variants,p.id))return;
  const key=p.liveKey,stall=p.stallAt;
  p.qualityPending=true;
  try{
    const sample=await request('/api/live/'+key+'/timing');
    if(app.currentPlayback!==p||p.liveKey!==key||p.stallAt!==stall||p.casting||p.reopening)return;
    p.network={slow:sample.slow,ratio:sample.ratio};
    assessChannel(p);
  }catch{/* A missed timing sample must never interrupt playback. */}
  finally{
    p.qualityPending=false;
    if(app.currentPlayback===p&&p.liveKey===key&&p.stallAt===stall&&!p.changingRate&&!p.liveFailed&&!p.casting&&!p.reopening&&!p.manualRate){
      clearTimeout(p.rateTimer);
      p.rateTimer=setTimeout(()=>checkLiveBuffer(p),1000);
    }
  }
}
function assessChannel(p){
  const v=$('#video');
  if(!p?.network||app.currentPlayback!==p||(!app.hls&&!p.compatActive)||p.liveFailed||p.changingRate||p.stallAt==null)return;
  if(!downgradeAllowed(p.network,{enabled:p.rateOptIn||app.playbackAutoFallback,manual:p.manualRate||(!p.rateOptIn&&settings.hlsQuality!=='auto'),
    played:p.firstPlaybackMs!=null,decoderStart:p.compatActive&&v.readyState<3,paused:v.paused,casting:p.casting,reopening:p.reopening,
    singleLevel:app.hls?app.hls.levels?.length===1:p.compatActive,waitingMs:performance.now()-p.stallAt,buffer:currentBuffer(v.buffered,v.currentTime)}))return;
  const lower=lowerChannel(p.variants||[],p.id);
  if(lower)void changeRate(p,lower,false);
  else $('#playerState').textContent=followText('تحميل المقاطع أبطأ من التشغيل','Segments loading slower than playback');
}
function updateQuickControls(){
  if(!artPlayer)return;
  document.querySelectorAll('.art-control-azure-back button,.art-control-azure-forward button').forEach(btn=>btn.disabled=!cinemaSeekable());
  const next=document.querySelector('.art-control-azure-next button'),quality=document.querySelector('.art-control-azure-quality button');
  if(next)next.disabled=!nextQueueRow();
  const previous=document.querySelector('.art-control-azure-previous button');if(previous)previous.disabled=queueCursor()<=0;
  if(quality){
    const hls=app.hls,level=hls?.levels?.[hls.currentLevel],height=level?.height||$('#video').videoHeight;
    const multiple=app.currentPlayback?.variants?.length>1;
    const mode=label((multiple?$('#channelVariant').value==='auto':hls?.autoLevelEnabled)?'تلقائي':'الجودة');
    quality.textContent=height?mode+' · '+height+'p':mode;
    quality.disabled=false;quality.title=label('الصورة والجودة');quality.setAttribute('aria-label',quality.title);
    const control=quality.closest('.art-control');if(control)control.hidden=!(hls?.levels?.length>1||app.currentPlayback?.variants?.length>1);
  }
}
$('#playerModal').addEventListener('pointermove',revealWatchHeader,{passive:true});
$('#playerModal').addEventListener('focusin',revealWatchHeader);
$('#video').addEventListener('play',()=>{
  const p=app.currentPlayback;
  armDecoderStart(p);
  if(p?.finished&&!app.nativeActive&&!app.nativeSwitchPending&&$('#video').currentTime<cinemaDuration()-2){
    p.finished=false;p.dismissNextUp=false;clearPlaybackNotice();updateNextUp();
  }
});
$('#playerModal').addEventListener('keydown',event=>{
  if(event.key!=='Tab')return;
  const focusable=[...$('#playerModal').querySelectorAll('button:not(:disabled),select:not(:disabled),input:not(:disabled),[tabindex="0"]')].filter(el=>!el.closest('[hidden],.hidden') && el.getClientRects().length && getComputedStyle(el).visibility!=='hidden');
  if(!focusable.length)return;
  const first=focusable[0],last=focusable[focusable.length-1],active=document.activeElement;
  if(event.shiftKey && (active===first || active===$('#playerModal'))){event.preventDefault();last.focus();}
  else if(!event.shiftKey && active===last){event.preventDefault();first.focus();}
});
$('#watchBack').addEventListener('click',closePlayer);

$('#noticeRetry').addEventListener('click',()=>{
  const p=app.currentPlayback;if(p)play(p.item,p.type,p.id,p.ext,{resumeAt:cinemaPosition(),episodeEntries:p.episodeEntries,queue:app.playerQueue,queueKey:p.queueKey,profile:p.profile});
});
$('#noticeSources').addEventListener('click',()=>cinemaOpenAdvancedAt('#novaPlaybackSources'));

async function play(item, type, id = item.id, ext = item.extension, options = {}) {
  stopStory();stopClip();
  const requestId=++playbackRequest;
  $('#watchNextUp').hidden=true;
  if(!app.currentPlayback){
    playerReturnTarget=document.activeElement;
    returnCard={type,id:String(item.id)};
  }
  saveCurrentPlaybackProgress(); // persist the previous film/episode before switching
  const episodeEntries = type === 'series' ? (options.episodeEntries || (app.currentInfo?.episodes ? flattenEpisodes(app.currentInfo.episodes) : (app.currentPlayback?.item?.id === item.id ? app.currentPlayback.episodeEntries || [] : []))) : [];
  closeChoiceMenus();closeDetails(true);
  const episodeIndex = episodeEntries.findIndex(ep => String(ep.id) === String(id));
  const nextEpisode = episodeIndex >= 0 ? episodeEntries[episodeIndex + 1] : null;
  const playingEpisode=episodeEntries.find(ep=>String(ep.id)===String(id));
  window.dispatchEvent(new CustomEvent('azure:play',{detail:{type,id:String(id),name:item.name||'',profile:options.profile||(item.offline?'offline':app.activeProfile),catchup:options.catchup||null}}));
  const selected = { startedAt:performance.now(), stallCount:0, stallMs:0, playbackId:requestId, item, type, profile:options.profile||(item.offline?'offline':app.activeProfile), id: String(id), ext: ext || (type === 'live' ? 'm3u8' : 'mp4'), nextEpisode, episodeEntries, playingEpisode, resumeAt: Number(options.resumeAt)||0, explicitResume:!!options.explicitResume, resumeApplied:false, playbackReady:false, nativeResumeApplied:false };
  selected.explicitQueue=Array.isArray(options.queue);
  // Catch-up plays a recorded programme like a film (seekable), but is never saved as one.
  selected.catchup=options.catchup||null;
  selected.sharedKey=await sharedWatchKey(item,type,playingEpisode);
  if(requestId!==playbackRequest||(selected.profile!=='offline'&&selected.profile!==app.activeProfile))return;
  const originalSource={...externalIds(item),profile:selected.profile,profileName:profile()?.name||app.activeProfile,id:String(item.id),type,name:item.name,year:item.year||'',extension:selected.ext,logo:item.logo||''};
  if(selected.catchup){app.playbackSources=[originalSource];app.playbackSourceFailed=new Set();}
  else if(!app.playbackSources.some(row=>sourceKey(row)===sourceKey(originalSource))) {
    app.playbackSources=matchingSources([],originalSource);app.playbackSourceFailed=new Set();
  }
  playerIssueEvents=[];
  clearLocalSubtitle();
  clearPlaybackNotice();
  queueView.reset();
  $('#azureQueueSearch').value='';
  // What follows a film on the television plays there too.
  const carry=app.currentPlayback?.casting&&!options.here?app.currentPlayback.tvDevice||'':'';
  if(tvBox?.on)tvBox.close();
  if(app.currentPlayback?.casting&&!carry)await request('/api/tv/session',{method:'DELETE'}).catch(()=>{});
  if(requestId!==playbackRequest)return;
  if(carry){selected.casting=true;selected.tvDevice=carry;selected.pauseWhenReady=true;}
  const prior=releaseLive(app.currentPlayback);
  app.currentPlayback=selected;
  selected.manualRate=!!options.manualRate;
  selected.rateOptIn=!!options.rateOptIn;
  void loadChannelQuality(selected);
  if(!Array.isArray(options.queue)||!options.queueKey){queueEdited=false;nextDetached=null;checkedQueueKeys.clear();}
  app.playerQueue=assignQueue(Array.isArray(options.queue)?options.queue:queueFromCatalog(type,item,id,episodeEntries,(app.view===type?app.items:(app.homeLists[type]||[]))).map(row=>({...row,profile:selected.profile,episodeEntries})));
  selected.queueKey=options.queueKey||app.playerQueue.find(row=>String(row.id)===String(id)&&row.profile===selected.profile&&row.type===type)?.queueKey;
  app.cinemaTab='queue';
  $('#cinemaQueue').classList.remove('hidden');
  setAzureDrawer(azureSidebarPinned,'queue');
  $('#playerModal').classList.remove('azure-controls-visible');
  $('#cinemaSeek').value='0'; $('#cinemaSeek').disabled=true;$('#cinemaSeek').style.setProperty('--played','0%');
  $('#cinemaMediaType').textContent=options.catchup?'CATCH-UP':type==='live'?'LIVE TV':type==='series'?'SERIES':'MOVIE';
  $('#cinemaEngineBadge').textContent='ArtPlayer';
  $('#cinemaAutoNext').checked=!!settings.autoNext;
  app.nativeSwitchPending = false;
  app.nativeActive = false;
  app.nativeState = null;
  $('#playerModal').classList.remove('nova-native-active','nova-embedded-active');
  const video = $('#video');
  if(artPlayer&&artLanguage!==settings.language){
    artPlayer.destroy(false);$('#azureMediaController').replaceChildren(video);artPlayer=null;
    $('#playerModal').classList.remove('azure-art-ready');
  }
  if (!artPlayer) {
    try {
      artPlayer = mountArtPlayer(video, {
        previous:()=>playCinemaQueueOffset(-1),next: () => playCinemaQueueOffset(1), queue: () => showNovaSidebar('queue'),
        sources: () => {openChoiceMenu('sourceChoices');}, back:()=>seekInVideo(-10), forward:()=>seekInVideo(10), fullscreen: toggleCinemaFullscreen, pip:togglePip, cast:()=>openTelevisions(),
        captions: () => cinemaOpenAdvancedAt('#novaCaptionSelect'), quality: () => cinemaOpenAdvancedAt('#qualitySelect'),
        volume: setCinemaVolume, mute: toggleCinemaMute
      }, settings.language);
      artLanguage=settings.language;
      artPlayer.on('ready',updateQuickControls);
    } catch (error) { toast('ArtPlayer: '+error.message,true); }
  }
  $('#playerModal').classList.toggle('azure-live-player',type==='live');
  // Sleep belongs to the viewing session and continues across episodes.
  $('#playerStats').classList.add('hidden');
  $('#qualitySelect').classList.add('hidden');
  $('#qualitySelect').innerHTML = '<option value="-1">الجودة التلقائية</option>';
  $('#novaAudioSelect').innerHTML='<option value="">افتراضي</option>';
  $('#novaCaptionSelect').innerHTML='<option value="off">بدون ترجمة</option>';
  $('#novaFitSelect').value=settings.playerFit;
  $('#video').style.objectFit='contain';
  let url=selected.catchup?makeUrl('/api/catchup/play',{profile:selected.profile,id:selected.catchup.channel,start:selected.catchup.start,duration:selected.catchup.duration}):selected.profile==='offline'?'/api/offline/'+encodeURIComponent(id):playUrl(type,id,selected.ext);
  $('#playerModal').classList.remove('hidden','cinema-playing');syncWindowFocus();
  document.body.classList.toggle('no-scroll',$('.app-shell').inert);
  updateCinemaUI();
  renderPlaybackSources();
  $('#nowPlaying').textContent = item.name;
  $('#azureFooterTitle').textContent = item.name;
  const title=episodeTitle(selected);
  $('#playerTitle').textContent=title;
  $('#nowPlaying').textContent=title;
  $('#azureFooterTitle').textContent=title;
  const episode=selected.playingEpisode;
  $('#watchTitle').textContent=episode?.title||item.name;
  video.dispatchEvent(new CustomEvent('azure-party-art',{detail:settings.images?safeImage(item.logo):''}));
  $('#watchContext').textContent=type==='series'&&episode?[item.name,episode.season?label('الموسم')+' '+number(episode.season):'',episode.episode_num?label('الحلقة')+' '+number(episode.episode_num):''].filter(Boolean).join(' · '):type==='live'?'':label(type==='series'?'مسلسل':'فيلم');
  if(selected.catchup)$('#watchContext').textContent=[selected.catchup.channelName,selected.catchup.when].filter(Boolean).join(' · ');
  $('#watchLive').hidden=type!=='live';
  $('#watchProgram').textContent=type==='live'?(item.currentProgram?.title||item.now_playing||''):'';
  revealWatchHeader();
  updateQuickControls();
  if(!document.querySelector('#playerModal').contains(document.activeElement))$('#playerModal').focus({preventScroll:true});
  $('#playerState').textContent = 'جاري الاتصال بمصدر البث…';
  $('#nextEpisodeBtn').classList.toggle('hidden', !nextEpisode);
  $('#prevChannelBtn').classList.toggle('hidden', type !== 'live');
  $('#nextChannelBtn').classList.toggle('hidden', type !== 'live');
  const dl = $('#downloadBtn');
  if (type === 'live'||selected.profile==='offline'||selected.catchup) dl.classList.add('hidden');
  else { dl.classList.toggle('hidden', !isDirectDownloadExtension(selected.ext) && !/^m3u8?$/i.test(selected.ext)); dl.href = '#'; }
  $('#playerLoading').classList.remove('hidden');
  $('#playerLoading').querySelector('p').textContent = 'جاري تهيئة المشغل…';
  if (app.hls) { app.hls.destroy(); app.hls = null; }
  video.pause(); video.removeAttribute('src'); video.load();
  video.autoplay=settings.autoplay && !selected.pauseWhenReady;
  video.volume = settings.volume / 100;
  video.playbackRate = settings.speed;
  $('#speedSelect').value = String(settings.speed);
  $('#volumeSlider').value = String(settings.volume);
  $('#volumeText').textContent = settings.volume + '%';
  if(selected.profile!=='offline'&&!selected.catchup)remember(type,item);
  const liveRequest=signal=>request('/api/live/open',{signal,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile:selected.profile,id:selected.id,ext:selected.ext,compatible:selected.compatActive||/h[ ._-]?265|hevc|x265|10[ -]?bit/i.test(item.name||'')})});
  async function connect(){
    if(type!=='live'){attach(url,/^m3u8?$/i.test(selected.ext));return;}
    if(app.currentPlayback!==selected||selected.casting)return;
    selected.liveTicket?.abort();
    const ticket=selected.liveTicket=new AbortController();
    const stale=()=>app.currentPlayback!==selected||selected.casting||selected.liveTicket!==ticket;
    let live;
    try{live=await liveRequest(ticket.signal);}catch(error){if(stale())return;throw error;}
    if(stale()){request('/api/live/'+live.key,{method:'DELETE'}).catch(()=>{});return;}
    selected.liveKey=live.key;selected.compatActive=live.format==='converted';
    attach(live.url,live.format==='hls');
  }
  selected.connectLive=connect;
  if(prior)await prior;
  if(requestId!==playbackRequest||app.currentPlayback!==selected)return;
  if(carry)void carryOn(selected);
  try{await connect();}catch(error){if(app.currentPlayback===selected&&!selected.casting){if(type==='live')recoverLive(selected,error.message,error.status);else handlePlaybackSourceFailure(selected,error.message);}}
  function attach(url,isHls){
  if(type==='live')selected.network={};
  let networkRetries = 0;
  let mediaRetries = 0;
  const decodeLive=()=>{if(type!=='live'||!selected.liveKey||selected.compatActive||app.currentPlayback!==selected)return false;
    selected.compatActive=true;selected.network={};clearTimeout(selected.codecTimer);const h=app.hls;app.hls=null;h?.destroy();
    video.src='/api/live/'+selected.liveKey+'/stream.mp4';video.load();if(settings.autoplay&&!selected.pauseWhenReady)video.play().catch(()=>{});
    $('#playerLoading').classList.remove('hidden');$('#playerState').textContent=label('تهيئة توافق الفيديو');updateQuickControls();return true;
  };
  if (isHls && window.Hls?.isSupported()) {
    const hls = new Hls({ enableWorker: true, lowLatencyMode: type==='live'?false:settings.lowLatency, ...(type==='live'?{liveSyncDurationCount:4,liveMaxLatencyDurationCount:12,maxLiveSyncPlaybackRate:1}:{}), backBufferLength: settings.buffer === 'fast' ? 15 : 45, maxBufferLength: type==='live'?50:settings.buffer === 'fast' ? 12 : settings.buffer === 'stable' ? 55 : 25, capLevelToPlayerSize: true });
    app.hls = hls;
    hls.loadSource(url);
    hls.attachMedia(video);
    hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, (_event,data) => {
      if(app.hls!==hls)return;
      const select=$('#novaAudioSelect');
      const tracks=data?.audioTracks||hls.audioTracks||[];
      select.innerHTML=tracks.length?tracks.map((t,i)=>`<option value="${i}" ${hls.audioTrack===i?'selected':''}>${e(t.name||t.lang||`مسار ${i+1}`)}</option>`).join(''):'<option value="">افتراضي</option>';
    });
    hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, (_event,data) => {
      if(app.hls!==hls)return;
      const tracks=data?.subtitleTracks||hls.subtitleTracks||[];
      refreshCaptions(tracks);
    });
    hls.on(Hls.Events.LEVEL_SWITCHED,()=>{if(app.hls===hls)updateQuickControls();});
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      if(app.hls!==hls||app.currentPlayback!==selected)return;
      if(type==='live'&&settings.autoplay&&!selected.pauseWhenReady){clearTimeout(selected.codecTimer);selected.codecTimer=setTimeout(()=>{if(app.currentPlayback===selected&&app.hls===hls&&!video.videoWidth&&video.readyState<3)decodeLive();},12000);}
      const qualities = $('#qualitySelect');
      const levels = hls.levels || [];
      if (levels.length > 1) {
        qualities.innerHTML = '<option value="-1">الجودة التلقائية</option>' + levels.map((level, i) => {
          const label = level.height ? `${level.height}p` : (level.bitrate ? `${Math.round(level.bitrate / 1000)} kbps` : `المستوى ${i + 1}`);
          return `<option value="${i}">${label}</option>`;
        }).join('');
        qualities.classList.remove('hidden');
        const preferred=chooseHlsLevel(levels,settings.hlsQuality);
        if(preferred>=0) {hls.currentLevel=preferred;qualities.value=String(preferred);}
      } else qualities.classList.add('hidden');
      if(type==='live')syncChannelQuality(selected);
      updateQuickControls();
      $('#playerState').textContent = 'تم تحميل البث';
      $('#cinemaEngineBadge').textContent='HLS';
      if (settings.autoplay && !selected.pauseWhenReady) video.play().catch(() => { if(app.currentPlayback!==selected||app.hls!==hls)return; $('#playerState').textContent = 'اضغط تشغيل لبدء الفيديو'; });
      else { $('#playerLoading').classList.add('hidden'); $('#playerState').textContent = 'جاهز — اضغط تشغيل'; }
    });
    let goodFragments=0;
    hls.on(Hls.Events.FRAG_BUFFERED,(_,data)=>{
      if(app.hls!==hls||app.currentPlayback!==selected)return;
      if(++goodFragments>=3){networkRetries=0;mediaRetries=0;}
      if(type!=='live')return;
      const state=selected.network;
      fragmentSample(state,data?.frag);
      const depth=hls.levels?.[hls.currentLevel]?.details?.fragments?.length||0;
      if(state.reserve&&depth>=6){
        hls.config.liveSyncDurationCount=Math.min(6,depth-1);
        hls.config.maxBufferLength=65;
      }else{
        hls.config.liveSyncDurationCount=4;
        hls.config.maxBufferLength=50;
      }
      assessChannel(selected);
    });
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (!data?.fatal || app.currentPlayback!==selected || app.hls!==hls) return;
      goodFragments=0;
      recordPlayerIssue(data.type === Hls.ErrorTypes.NETWORK_ERROR?'hls-network':'hls-media',data.details);
      $('#playerState').textContent = 'مشكلة في تحميل البث';
      $('#playerLoading').classList.add('hidden');
      const isNetwork=data.type===Hls.ErrorTypes.NETWORK_ERROR;
      const attempt=isNetwork?++networkRetries:++mediaRetries;
      const status=Number(data.response?.code||data.networkDetails?.status)||0;
      if(type==='live'&&(!isNetwork||data.details==='manifestIncompatibleCodecsError')&&decodeLive())return;
      if(type==='live'&&isNetwork){recoverLive(selected,status?'HTTP '+status:label('انقطع نقل الفيديو'),status);return;}
      const delay=[401,403,404,410].includes(status)?null:retryDelay(attempt,isNetwork?'network':'media');
      if(delay!==null) {
        $('#playerState').textContent = isNetwork?`انقطاع في الاتصال — المحاولة ${attempt}/3`:'جاري إصلاح ترميز الفيديو…';
        showPlaybackNotice(selected.seekRequest?label('جاري الانتقال…'):$('#playerState').textContent,false);
        setTimeout(()=>{
          if(app.hls!==hls || app.currentPlayback!==selected)return;
          recordPlayerIssue('recovery',isNetwork?'network':'media');
          if(isNetwork){
            if(/^manifest/i.test(data.details||''))hls.loadSource(url);
            hls.startLoad(type==='live'?-1:(selected.seekRequest?.target??selected.recoverTarget??video.currentTime??selected.resumeAt??0));
          }else hls.recoverMediaError();
        },delay);
      } else {
        hls.destroy();app.hls=null;
        handlePlaybackSourceFailure(selected,status?('HTTP '+status+' · '+label(status===403||status===401?'المصدر رفض الوصول':status===404||status===410?'الفيديو غير موجود':'تعذّر تحميل البث')):label('تعذّر تحميل البث'));
      }
    });
  } else {
    $('#cinemaEngineBadge').textContent='HTML5';
    video.src = url;
    if (settings.autoplay && !selected.pauseWhenReady) video.play().catch(() => { if(app.currentPlayback!==selected||selected.casting||selected.reopening)return; $('#playerState').textContent = 'اضغط تشغيل أو جرّب صيغة متوافقة مع متصفحك'; });
    else { $('#playerLoading').classList.add('hidden'); $('#playerState').textContent = 'جاهز — اضغط تشغيل'; }
    if (isHls && !video.canPlayType('application/vnd.apple.mpegurl')) {
      $('#playerState').textContent = 'تعذر تحميل مكوّن HLS المرفق بالمشغّل';
      toast('مكتبة HLS لم تُحمّل؛ أعد بناء المشروع بحزمة hls.js.', true);
    }
  }
  }
}

// NOVA Cinema Pro: transport, temporary ordered playing queue, and URL-free bookmarks.
const cinemaMarksKey='nova.player.marks.v1';
let cinemaMarks=loadLocal(cinemaMarksKey,{});
let cinemaScrubbing=false;
let cinemaNativePreviousVolume=85;
let cinemaHintTimer=null;
function cinemaOpen(){return !$('#playerModal').classList.contains('hidden')&&!!app.currentPlayback;}
const onTv=()=>Boolean(app.currentPlayback?.casting&&tvBox?.on);
function cinemaPosition(){if(onTv())return tvBox.place();return app.nativeActive?Number(app.nativeState?.position)||0:Number($('#video').currentTime)||0;}
function cinemaDuration(){if(onTv()&&tvBox.now?.duration)return tvBox.now.duration;return app.nativeActive?Number(app.nativeState?.duration):Number($('#video').duration);}
function cinemaSeekable(){return cinemaOpen()&&app.currentPlayback?.type!=='live'&&Number.isFinite(cinemaDuration())&&cinemaDuration()>0;}
function cinemaPlaying(){if(onTv())return Boolean(tvBox.now)&&tvBox.now.phase!=='paused';return app.nativeActive ? !app.nativeState?.paused : !$('#video').paused;}
function cinemaUiHint(message){const el=$('#cinemaSeekHint');el.textContent=message;el.classList.remove('hidden');clearTimeout(cinemaHintTimer);cinemaHintTimer=setTimeout(()=>el.classList.add('hidden'),1100);}
function transportIcon(id,symbol,text){
  const button=$('#'+id);
  if(button.dataset.symbol===symbol&&button.dataset.language===settings.language)return;
  button.dataset.symbol=symbol;button.dataset.language=settings.language;
  button.innerHTML=icon(symbol);button.setAttribute('aria-label',label(text));button.title=label(text);
}
function nextQueueRow(){
  const index=queueCursor();return index<0?app.playerQueue.find(row=>row.queueKey===nextDetached):app.playerQueue[index+1];
}
function updateNextUp(){
  const panel=$('#watchNextUp'),p=app.currentPlayback;
  const next=p&&p.type==='series'?nextQueueRow():null;
  const mode=p?nextUpState({type:p.type,next,dismissed:p.dismissNextUp,duration:cinemaDuration(),position:cinemaPosition(),finished:p.finished,autoNext:settings.autoNext}):'';
  const visible=Boolean(mode);
  if(panel.hidden===visible){panel.hidden=!visible;}
  if(!visible)return;
  const message=label(mode==='automatic'?'التشغيل تلقائيًا عند نهاية الحلقة':mode==='ended'?'انتهت الحلقة':'الحلقة التالية');
  if($('#nextUpLabel').textContent!==message)$('#nextUpLabel').textContent=message;
  if($('#nextUpTitle').textContent!==next.label)$('#nextUpTitle').textContent=next.label;
  $('#nextUpDismiss').setAttribute('aria-label',label(mode==='automatic'?'إلغاء التشغيل التلقائي لهذه الحلقة':'إخفاء التالي'));
  $('#nextUpDismiss').title=$('#nextUpDismiss').getAttribute('aria-label');
}
$('#nextUpPlay').addEventListener('click',()=>playCinemaQueueOffset(1));
$('#nextUpDismiss').addEventListener('click',()=>{
  if(app.currentPlayback){app.currentPlayback.dismissNextUp=true;updateNextUp();$('#playerModal').focus({preventScroll:true});}
});
function updateCinemaUI(){
  if(!cinemaOpen())return;
  $('#playerModal').classList.toggle('cinema-playing',cinemaPlaying());
  updateNextUp();
  if(artPlayer && !app.nativeActive)return;
  const v=$('#video'),native=app.nativeActive;
  const dur=cinemaDuration(),pos=cinemaPosition(),seekable=cinemaSeekable();
  $('#cinemaElapsed').textContent=prettyTime(pos);
  $('#cinemaDuration').textContent=seekable?prettyTime(dur):'--:--';
  $('#cinemaLiveBadge').classList.toggle('hidden',app.currentPlayback.type!=='live');
  const seek=$('#cinemaSeek');seek.disabled=!seekable;
  if(!cinemaScrubbing){seek.value=String(seekSliderValue(pos,dur));seek.style.setProperty('--played',`${Number(seek.value)/10}%`);}
  const buffered=native?(Number.isFinite(app.nativeState?.buffer)&&dur>0?(pos+app.nativeState.buffer)/dur:0):bufferFraction(v.buffered,pos,dur);
  $('#cinemaBufferTrack').style.width=`${Math.round(buffered*100)}%`;
  transportIcon('cinemaPlay',cinemaPlaying()?'pause':'play',cinemaPlaying()?'إيقاف مؤقت':'تشغيل الآن');
  $('#cinemaCenterPlay').textContent=cinemaPlaying()?'Ⅱ':'▶';
  const muted=native?(Number(app.nativeState?.volume)||0)===0:(v.muted||v.volume===0);
  transportIcon('cinemaMute',muted?'muted':'volume2',muted?'إلغاء كتم الصوت':'كتم الصوت');
  const vol=Math.round(native?(Number(app.nativeState?.volume)||0):v.volume*100);
  $('#cinemaVolume').value=String(vol);
  $('#cinemaSpeed').value=String(native?(Number(app.nativeState?.speed)||1):v.playbackRate||1);
  const qi=queueCursor();
  $('#cinemaPrev').disabled=qi<=0;
  $('#cinemaNext').disabled=!nextQueueRow();
  for(const id of ['cinemaBack30','cinemaBack10','cinemaNext10','cinemaNext30'])$('#'+id).disabled=!seekable;
}
function toggleCinemaPlay(){
  if(!cinemaOpen())return;
  if(app.currentPlayback.casting){if(onTv())void tvBox.act(cinemaPlaying()?'pause':'play');return;}

  const v=$('#video');if(v.paused)v.play().catch(()=>toast('تعذر بدء التشغيل؛ جرّب تغيير محرك الفيديو',true));else v.pause();
  updateCinemaUI();
}
function seekCinemaTo(target){
  if(!cinemaSeekable())return;
  const time=Math.max(0,Math.min(cinemaDuration(),Number(target)));
  if(!Number.isFinite(time))return;
  if(app.currentPlayback?.casting){if(onTv())void tvBox.act('seek',time);return;}
  const v=$('#video'),p=app.currentPlayback;
  try{if(p)p.seekRequest={target:time,paused:v.paused};v.currentTime=time;}catch{if(p)delete p.seekRequest;}
  cinemaUiHint(`انتقال إلى ${prettyTime(time)}`);updateCinemaUI();
}
function playCinemaQueueIndex(i){
  const row=app.playerQueue[i];if(!row)return false;
  playRow(row,app.playerQueue).catch(err=>toast(err.message,true));return true;
}
function playCinemaQueueOffset(step){
  if(!cinemaOpen())return false;
  const current=queueCursor(),idx=current<0?(step===1?app.playerQueue.findIndex(r=>r.queueKey===nextDetached):-1):current+step;
  return idx<0?false:playCinemaQueueIndex(idx);
}
function cinemaBookmarkKey(){const p=app.currentPlayback;return `${app.activeProfile}:${p.type}:${p.id}`;}
function cinemaBookmarks(){return normalizedBookmarks(cinemaMarks[cinemaBookmarkKey()]||[]);}
function saveCinemaBookmark(){
  if(!cinemaSeekable())return toast('حفظ العلامات متاح للأفلام والحلقات القابلة للتقديم فقط',true);
  const key=cinemaBookmarkKey(),at=cinemaPosition();
  const rows=cinemaBookmarks();
  if(rows.some(row=>Math.abs(row.position-at)<2))return toast('هناك علامة محفوظة عند هذا الوقت بالفعل');
  cinemaMarks[key]=normalizedBookmarks([...rows,{position:at,label:`علامة • ${prettyTime(at)}`}]);
  saveLocal(cinemaMarksKey,cinemaMarks);toast('تم حفظ علامة للمشاهدة');
  if(app.cinemaTab==='marks')renderCinemaQueue();
}
let cursorList, cursorId, cursorIndex=-1;
function queueCursor(){
  const id=app.currentPlayback?.queueKey??app.currentPlayback?.id;
  if(cursorList!==app.playerQueue || id!==cursorId){
    cursorList=app.playerQueue;cursorId=id;cursorIndex=cursorList.findIndex(row=>(row.queueKey??row.id)===id);
  }
  return cursorIndex;
}
const checkedQueueKeys = new Set();
let draggedQueueKey = null;
function queueRow(row,index,query,length,current){
  const active=(row.queueKey??row.id)===current;
  const detail=row.type==='series'&&row.season?'الموسم '+row.season+' · الحلقة '+row.episode:row.type==='live'?'قناة مباشرة':row.type==='series'?'حلقة':'فيلم';
  return `<div class="cinema-queue-row editable-queue-row ${active?'current':''}" data-queue-key="${e(row.queueKey)}"><input type="checkbox" data-queue-check aria-label="${e(label('تحديد')+' · '+row.label)}" ${checkedQueueKeys.has(row.queueKey)?'checked':''}><button type="button" class="cinema-queue-item" data-cinema-play="${index}" ${active?'aria-current="true"':''}><span class="cinema-queue-number">${active?'▶':index+1}</span><span><strong dir="auto">${e(row.label)}</strong><small>${e(detail)}</small></span></button><button type="button" class="queue-grip" data-queue-grip draggable="true" aria-label="${e(label('ترتيب'))}" title="${e(label('ترتيب'))}">⠿</button><button type="button" class="cinema-queue-move" data-cinema-remove="${index}" aria-label="${e(label('حذف من القائمة'))}">×</button></div>`;
}
const queueView=createQueueView($('#cinemaQueueList'),queueRow);
function renderCinemaQueue(){
  updateCheckedQueue();
  updateQuickControls();
  if($('#cinemaQueue').classList.contains('hidden'))return;
  const query=($('#azureQueueSearch')?.value||'').trim().toLocaleLowerCase();
  const box=$('#cinemaQueueList');if(!box||!app.currentPlayback)return;
  const marks=app.cinemaTab==='marks';
  $('#queueTools').hidden=marks;$('#addWatchMark').hidden=!marks;$('#addWatchMark').disabled=!cinemaSeekable();
  $('#azureQueueSearch').closest('label').hidden=marks;
  document.querySelectorAll('[data-cinema-tab]').forEach(b=>b.classList.toggle('active',b.dataset.cinemaTab===app.cinemaTab));
  if(marks){
    queueView.reset();
    const rows=cinemaBookmarks();
    box.innerHTML=rows.length?rows.map((r,i)=>`<div class="cinema-queue-row"><button class="cinema-queue-item" data-mark-go="${i}"><span class="cinema-queue-number">●</span><span><strong>${e(r.label)}</strong><small dir="ltr">${prettyTime(r.position)}</small></span></button><button class="cinema-queue-move" data-mark-delete="${i}" title="حذف العلامة">✕</button></div>`).join(''):'<p class="text-muted">لا توجد علامات محفوظة لهذا الفيديو.</p>';
  }else {
    queueView.show(app.playerQueue,query,app.currentPlayback.queueKey??app.currentPlayback.id);
  }
  $('#cinemaQueueCount').textContent=marks?`${cinemaBookmarks().length} علامة`:`${app.playerQueue.length} عنصر`;
  updateCinemaUI();updateQuickControls();
}
// Azure 5.5: the playlist is a non-obscuring hover drawer. Only its pin persists.
let azureSidebarPinned=loadLocal('azure.player.sidebarPinned.v1',false)===true;
let azureSidebarSection='queue';
let drawerOpener=null;
function closeChoiceMenus(){for(const el of document.querySelectorAll('.player-choices:popover-open'))el.hidePopover();}
function openChoiceMenu(id,anchor){
 const el=document.getElementById(id);if(!el)return;
 if(el.matches(':popover-open')){el.hidePopover();return;}
 closeChoiceMenus();const r=(anchor||document.querySelector('.art-controls-right')||$('#watchBack')).getBoundingClientRect();
 el.showPopover();const w=el.offsetWidth,h=el.offsetHeight;el.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';
 el.style.top=Math.max(8,Math.min(innerHeight-h-12,r.top-h-8))+'px';el.querySelector('label:not([hidden]) select:not(.hidden),button,select:not(.hidden)')?.focus({preventScroll:true});
}
function updateAzurePin(){
  const button=$('#azureSidebarPin');
  button.setAttribute('aria-pressed',String(azureSidebarPinned));
  button.setAttribute('title',azureSidebarPinned?'إلغاء تثبيت القائمة':'تثبيت القائمة');
  $('#azurePinLabel').textContent=azureSidebarPinned?'مثبّتة':'تثبيت';
}
function closeWatchDrawer(){
  setAzureDrawer(false);const focus=drawerOpener?.isConnected&&drawerOpener.getClientRects().length?drawerOpener:$('#playerModal');
  focus.focus({preventScroll:true});drawerOpener=null;
}
function setAzureDrawer(open,section='queue'){
  clearTimeout(drawerHide);
  const modal=$('#playerModal'),side='queue';if(open&&section==='advanced')return openChoiceMenu('sourceChoices');
  if(open&&modal.classList.contains('nova-sidebar-collapsed'))drawerOpener=document.activeElement;
  azureSidebarSection=side;
  $('#novaPlayerSidebar').inert=!open;
  if(!open || side!=='queue')queueView.reset();
  if((!open||side!=='advanced')&&!settings.stats)$('#playerStats').classList.add('hidden');
  modal.classList.toggle('nova-sidebar-collapsed',!open);
  $('#cinemaQueue').classList.toggle('hidden',!open||side!=='queue');

  $('#cinemaQueueToggle').setAttribute('aria-expanded',String(open&&side==='queue'));
  $('#novaSidebarQueue').classList.toggle('active',side==='queue');
  $('#novaSidebarQueue').setAttribute('aria-selected',String(open&&side==='queue'));
  $('#azureSideHandle').setAttribute('aria-expanded',String(open));
  $('#azureSideHandle span').textContent=open?'القائمة':'قائمة التشغيل';
  if(open&&side==='queue')renderCinemaQueue();

}
function showNovaSidebar(name,forceOpen=false){
  const side=name==='advanced'?'advanced':'queue';
  const open=!$('#playerModal').classList.contains('nova-sidebar-collapsed');
  setAzureDrawer(forceOpen||!open||side!==azureSidebarSection,side);
}
function cinemaPanel(name){showNovaSidebar(name);}
$('#azureQueueSearch').addEventListener('input',()=>{if(app.cinemaTab==='queue')renderCinemaQueue();});
$('#azureSideHandle').addEventListener('click',()=>showNovaSidebar('queue'));
$('#azureSidebarPin').addEventListener('click',()=>{
  azureSidebarPinned=!azureSidebarPinned;
  saveLocal('azure.player.sidebarPinned.v1',azureSidebarPinned);
  updateAzurePin();
  if(azureSidebarPinned)setAzureDrawer(true,azureSidebarSection);
  else setAzureDrawer(false,azureSidebarSection);
});
let drawerHide=0,drawerKeyboard=false;
const drawer=$('#novaPlayerSidebar');
drawer.addEventListener('keydown',()=>{drawerKeyboard=true;clearTimeout(drawerHide);});
drawer.addEventListener('pointerdown',()=>{drawerKeyboard=false;});
drawer.addEventListener('pointerenter',()=>clearTimeout(drawerHide));
drawer.addEventListener('pointerleave',ev=>{
  if(ev.pointerType==='touch'||azureSidebarPinned||drawerKeyboard&&drawer.contains(document.activeElement))return;
  clearTimeout(drawerHide);drawerHide=setTimeout(()=>{if(!azureSidebarPinned&&!drawer.matches(':hover')&&!drawer.querySelector('[draggable=true]:active'))setAzureDrawer(false);},650);
});
$('#novaSidebarQueue').addEventListener('click',()=>setAzureDrawer(true,'queue'));
$('#novaSidebarCollapse').addEventListener('click',closeWatchDrawer);
updateAzurePin();
function handleCinemaKey(ev){
  if(miniMode&&!ev.target.closest?.('#playerModal'))return;
  if(!cinemaOpen()||ev.altKey||ev.ctrlKey||ev.metaKey||['INPUT','SELECT','TEXTAREA','BUTTON'].includes(ev.target?.tagName)||ev.target?.isContentEditable)return false;
  const key=ev.key.toLowerCase();let handled=true;
  if(ev.code==='Space'||key==='k'){toggleCinemaPlay();}
  else if(key==='j')seekInVideo(-10);
  else if(key==='l')seekInVideo(10);
  else if(ev.key==='ArrowLeft')seekInVideo(-settings.seekStep);
  else if(ev.key==='ArrowRight')seekInVideo(settings.seekStep);
  else if(ev.key==='ArrowUp'){adjustCinemaVolume(5);}
  else if(ev.key==='ArrowDown'){adjustCinemaVolume(-5);}
  else if(key==='m')toggleCinemaMute();
  else if(key==='f')toggleCinemaFullscreen();
  else if(key==='q')cinemaPanel('queue');
  else if(key==='b')saveCinemaBookmark();
  else if(key==='p'&&!app.nativeActive)togglePip();
  else if(key==='home')seekCinemaTo(0);
  else if(key==='end')seekCinemaTo(cinemaDuration());
  else if(/^\d$/.test(key))seekCinemaTo(cinemaDuration()*Number(key)/10);
  else if(ev.key==='PageUp')playCinemaQueueOffset(-1);
  else if(ev.key==='PageDown')playCinemaQueueOffset(1);
  else handled=false;
  if(handled){ev.preventDefault();return true;}return false;
}
// Bottom transport is intentionally invisible away from its hover zone.
let azureControlsHideTimer;
function azureControlsShow(){
  if($('#playerModal').classList.contains('hidden'))return;
  clearTimeout(azureControlsHideTimer);
  $('#playerModal').classList.add('azure-controls-visible');
}
function azureControlsHideSoon(){
  clearTimeout(azureControlsHideTimer);
  azureControlsHideTimer=setTimeout(()=>{
    const bar=$('#cinemaTransport'),hotspot=$('#azureBottomHotspot');
    if(!bar.matches(':hover')&&!hotspot.matches(':hover')&&!bar.contains(document.activeElement)){
      $('#playerModal').classList.remove('azure-controls-visible');
    }
  },170);
}
$('#azureBottomHotspot').addEventListener('pointerenter',azureControlsShow);
$('#azureBottomHotspot').addEventListener('pointerleave',azureControlsHideSoon);
$('#cinemaTransport').addEventListener('pointerenter',azureControlsShow);
$('#cinemaTransport').addEventListener('pointerleave',azureControlsHideSoon);
$('#cinemaTransport').addEventListener('focusin',azureControlsShow);
$('#cinemaTransport').addEventListener('focusout',azureControlsHideSoon);
$('#video').addEventListener('pointermove',event=>{
  // Bottom-edge pointer reveals transport without covering the rest of the picture.
  const bounds=$('.nova-player-main').getBoundingClientRect();
  if(bounds.bottom-event.clientY<72)azureControlsShow();
  else azureControlsHideSoon();
},{passive:true});

let novaFullscreenActive=false;
let novaElectronFullscreenActive=false;
function refreshCinemaFullscreenButton(){
  const active=novaFullscreenActive||Boolean(document.fullscreenElement);
  const webButton=document.querySelector('.art-control-azure-fullscreen button');
  if(webButton){webButton.setAttribute('aria-label',label(active?'الخروج من ملء الشاشة':'ملء الشاشة'));webButton.setAttribute('aria-pressed',String(active));}
  ['fullscreenBtn','cinemaFullscreen'].forEach(id=>{const b=$('#'+id);if(b){b.setAttribute('aria-label',active?'الخروج من ملء الشاشة':'ملء الشاشة');b.setAttribute('aria-pressed',String(active));b.title=active?'الخروج من ملء الشاشة (F)':'ملء الشاشة (F)';}});
  $('#novaFullscreenLabel').textContent=active?'الخروج من ملء الشاشة':'ملء الشاشة';
}
async function exitCinemaFullscreen(){
  if(window.novaDesktop?.windowFullscreen){
    const result=await window.novaDesktop.windowFullscreen(false);
    novaElectronFullscreenActive=Boolean(result?.fullscreen);novaFullscreenActive=novaElectronFullscreenActive;
  }
  if(document.fullscreenElement)await document.exitFullscreen?.();
  novaFullscreenActive=false;refreshCinemaFullscreenButton();

}
async function toggleCinemaFullscreen(){
  const active=novaFullscreenActive||Boolean(document.fullscreenElement);
  if(active){await exitCinemaFullscreen().catch(()=>toast('تعذر الخروج من ملء الشاشة',true));return;}
  if(window.novaDesktop?.windowFullscreen){
    try{const result=await window.novaDesktop.windowFullscreen(true);novaElectronFullscreenActive=Boolean(result?.fullscreen);novaFullscreenActive=novaElectronFullscreenActive;refreshCinemaFullscreenButton();if(novaFullscreenActive)return;}catch(err){console.warn('Native fullscreen unavailable:',String(err.message||err));}
  }
  try{await $('#playerModal').requestFullscreen();novaFullscreenActive=true;refreshCinemaFullscreenButton();}
  catch{toast('تعذر تفعيل ملء الشاشة؛ جرّب زر F11 في Windows',true);}
}
window.novaDesktop?.onFullscreenChange?.(active=>{novaElectronFullscreenActive=Boolean(active);novaFullscreenActive=novaElectronFullscreenActive||Boolean(document.fullscreenElement);refreshCinemaFullscreenButton();});
document.addEventListener('fullscreenchange',()=>{novaFullscreenActive=Boolean(document.fullscreenElement)||novaElectronFullscreenActive;refreshCinemaFullscreenButton();});
function adjustCinemaVolume(delta){
  const v=app.nativeActive?(Number(app.nativeState?.volume)||0):Math.round($('#video').volume*100);
  setCinemaVolume(Math.max(0,Math.min(100,v+delta)));
}
function setCinemaVolume(value){
  const volume=Math.max(0,Math.min(100,Number(value)));
  if(onTv()){void tvBox.act('volume',Math.round(volume));return;}
  $('#cinemaVolume').value=String(volume);
  $('#volumeSlider').value=String(volume);$('#volumeText').textContent=volume+'%';
  settings.volume=volume;saveLocal('nova.studio.settings',settings);
  if(app.nativeActive)nativeAction('volume',volume);
  else{$('#video').volume=volume/100;if(volume>0)$('#video').muted=false;}
  updateCinemaUI();
}
function toggleCinemaMute(){
  if(onTv()){void tvBox.act('mute',!tvBox.now?.muted);return;}
  if(app.nativeActive){
    const current=Number(app.nativeState?.volume)||0;
    if(current>0)cinemaNativePreviousVolume=current;
    nativeAction('volume',current>0?0:cinemaNativePreviousVolume);
  }else $('#video').muted=!$('#video').muted;
  updateCinemaUI();
}
$('#cinemaPlay').addEventListener('click',toggleCinemaPlay);
$('#cinemaCenterPlay').addEventListener('click',toggleCinemaPlay);
$('#video').addEventListener('click',()=>{if(!artPlayer)toggleCinemaPlay();});
$('#cinemaBack30').addEventListener('click',()=>seekInVideo(-30));
$('#cinemaBack10').addEventListener('click',()=>seekInVideo(-10));
$('#cinemaNext10').addEventListener('click',()=>seekInVideo(10));
$('#cinemaNext30').addEventListener('click',()=>seekInVideo(30));
$('#cinemaPrev').addEventListener('click',()=>playCinemaQueueOffset(-1));
$('#cinemaNext').addEventListener('click',()=>playCinemaQueueOffset(1));
$('#cinemaQueueToggle').addEventListener('click',()=>cinemaPanel('queue'));
$('#cinemaQueueClose').addEventListener('click',()=>cinemaPanel('queue'));
$('#cinemaBookmark').addEventListener('click',saveCinemaBookmark);
$('#addWatchMark').addEventListener('click',saveCinemaBookmark);
function cinemaOpenAdvancedAt(target){
  const controls={'#qualitySelect':['qualityChoices','.art-control-azure-quality'],'#novaPlaybackSources':['sourceChoices','#noticeSources']};
  const [menu,anchor]=controls[target]||['trackChoices','.art-control-azure-captions'];openChoiceMenu(menu,document.querySelector(anchor));
}
$('#cinemaCaptions').addEventListener('click',()=>cinemaOpenAdvancedAt(app.nativeActive?'#nativeSubtitle':'#novaCaptionSelect'));
$('#cinemaQuality').addEventListener('click',()=>{cinemaOpenAdvancedAt('#qualitySelect');});
$('#cinemaSources').addEventListener('click',()=>cinemaOpenAdvancedAt('#novaPlaybackSources'));

$('#cinemaMute').addEventListener('click',toggleCinemaMute);
$('#cinemaVolume').addEventListener('input',ev=>setCinemaVolume(ev.target.value));
$('#cinemaSpeed').addEventListener('change',ev=>{
  const val=Number(ev.target.value);if(!Number.isFinite(val)||val<.5||val>2)return;
  settings.speed=val;saveLocal('nova.studio.settings',settings);$('#speedSelect').value=String(val);
  if(app.nativeActive)nativeAction('speed',val);else $('#video').playbackRate=val;
});
$('#cinemaFullscreen').addEventListener('click',toggleCinemaFullscreen);
$('#cinemaAutoNext').addEventListener('change',ev=>{settings.autoNext=ev.target.checked;persistSettings();});
$('#cinemaQueue').addEventListener('click',ev=>{
  const tab=ev.target.closest('[data-cinema-tab]');if(tab){app.cinemaTab=tab.dataset.cinemaTab;renderCinemaQueue();return;}
  const playItem=ev.target.closest('[data-cinema-play]');if(playItem){playCinemaQueueIndex(Number(playItem.dataset.cinemaPlay));return;}
  const move=ev.target.closest('[data-cinema-move]');if(move){const i=Number(move.dataset.cinemaMove),to=i+Number(move.dataset.direction);app.playerQueue=shiftQueue(app.playerQueue,i,to);renderCinemaQueue();return;}
  const markGo=ev.target.closest('[data-mark-go]');if(markGo){const r=cinemaBookmarks()[Number(markGo.dataset.markGo)];if(r)seekCinemaTo(r.position);return;}
  const markDel=ev.target.closest('[data-mark-delete]');if(markDel){const key=cinemaBookmarkKey(),i=Number(markDel.dataset.markDelete);const rows=cinemaBookmarks();if(i>=0&&i<rows.length){rows.splice(i,1);cinemaMarks[key]=rows;saveLocal(cinemaMarksKey,cinemaMarks);renderCinemaQueue();}}
});
const cinemaSeek=$('#cinemaSeek');
cinemaSeek.addEventListener('input',ev=>{cinemaScrubbing=true;const target=seekTarget(ev.target.value,cinemaDuration());if(target===null)return;cinemaSeek.style.setProperty('--played',`${Number(ev.target.value)/10}%`);$('#cinemaElapsed').textContent=prettyTime(target);});
cinemaSeek.addEventListener('change',ev=>{const target=seekTarget(ev.target.value,cinemaDuration());cinemaScrubbing=false;if(target!==null)seekCinemaTo(target);updateCinemaUI();});
cinemaSeek.addEventListener('pointerup',()=>{if(cinemaScrubbing){cinemaScrubbing=false;const target=seekTarget(cinemaSeek.value,cinemaDuration());if(target!==null)seekCinemaTo(target);}});
cinemaSeek.addEventListener('pointermove',ev=>{if(cinemaSeek.disabled)return;const rect=cinemaSeek.getBoundingClientRect();const fraction=Math.min(1,Math.max(0,(ev.clientX-rect.left)/rect.width));$('#cinemaSeekTooltip').textContent=prettyTime(cinemaDuration()*fraction);$('#cinemaSeekTooltip').style.setProperty('--seek-hover',`${fraction*100}%`);$('#cinemaSeekTooltip').classList.remove('hidden');});
cinemaSeek.addEventListener('pointerleave',()=>$('#cinemaSeekTooltip').classList.add('hidden'));
['timeupdate','durationchange','loadedmetadata','play','pause','volumechange','ratechange','progress','ended','seeked'].forEach(event=>$('#video').addEventListener(event,updateCinemaUI));

function saveSeriesPlaybackState(p,position,duration,{completed=false}={}){
  if(!p||p.type!=='series'||!p.item||!Number.isFinite(position)||position<0||!Number.isFinite(duration)||duration<1)return;
  const ep=p.playingEpisode;
  if(!ep)return;
  const key=`${p.profile||app.activeProfile}:${p.item.id}`;
  const previous=app.seriesProgress[key]&&typeof app.seriesProgress[key]==='object'?app.seriesProgress[key]:{};
  const episodes={...(previous.episodes&&typeof previous.episodes==='object'?previous.episodes:{})};
  const visual=progressVisual({position:completed?duration:position,duration});
  const safePosition=visual.complete?duration:Math.min(position,duration);
  const episodeId=String(p.id);
  episodes[episodeId]={position:safePosition,duration,completed:visual.complete,season:String(ep.season||ep.season_number||''),episode:String(ep.episode||ep.episode_num||''),title:String(ep.title||'').slice(0,140),updated:Date.now()};
  const next=p.nextEpisode;
  app.seriesProgress[key]={
    ...previous,
    art:historyArt(ep.info||{})||historyArt(ep),
    upcoming:visual.complete && next ? {
      title:String(next.title||''),season:next.season,episode:next.episode_num||next.episode,
      art:historyArt(next.info||{})||historyArt(next),upNext:true,position:0,duration:0
    } : null,
    episodeId,
    ext:p.ext,
    season:String(ep.season||ep.season_number||''),
    episode:String(ep.episode||ep.episode_num||''),
    title:String(ep.title||'').slice(0,140),
    position:safePosition,
    duration,
    completed:visual.complete,
    totalEpisodes:Math.max(Number(previous.totalEpisodes)||0,Array.isArray(p.episodeEntries)?p.episodeEntries.length:0,Object.keys(episodes).length),
    episodes,
    updated:Date.now()
  };
}
function resumeIdentity(item,type){
  const ids=externalIds(item||{});
  return ids.imdb||ids.tmdb?JSON.stringify([type,ids.imdb,ids.tmdb]):workIdentity(item,type);
}
async function sharedWatchKey(item,type,ep){
  let identity=resumeIdentity(item,type);
  if(!identity||type==='live')return '';
  if(type==='series'){
    if(!ep?.season||!ep.episode_num)return '';
    identity+='|'+String(ep.season)+'|'+String(ep.episode_num);
  }
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity));
  return 'work:'+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
function currentResumeTarget(p,duration){
  if(!p||(!settings.resume&&!p.explicitResume)||p.type==='live'||p.catchup)return 0;
  if(Number.isFinite(p.recoverTarget))return p.recoverTarget;
  const local=watchKey(p.profile||app.activeProfile,p.type,p.id);
  const shared=p.sharedKey&&app.progressMeta[p.sharedKey];
  const key=shared&&(shared.updated||0)>=(app.progressMeta[local]?.updated||0)?p.sharedKey:local;
  return resumeTarget(app.progress[key],p.resumeAt,duration);
}
function saveCurrentPlaybackProgress(){
  const p=app.currentPlayback;
  if(!p||p.type==='live'||p.catchup||!(p.playbackReady||p.casting)||p.finished)return false;
  if(p.casting&&!(onTv()&&tvBox.now?.position>0))return false;
  const position=p.casting?tvBox.place():app.nativeActive?Number(app.nativeState?.position):Number($('#video').currentTime);
  const duration=p.casting?cinemaDuration():app.nativeActive?Number(app.nativeState?.duration):Number($('#video').duration);
  const pendingNative=app.nativeActive && Number(p.nativeResumePending)>5;
  if(pendingNative && position<Number(p.nativeResumePending)-3)return false;
  if(!mayCheckpoint({position,duration,target:currentResumeTarget(p,duration),resumeApplied:app.nativeActive?p.nativeResumeApplied&&!pendingNative:p.resumeApplied,ended:!app.nativeActive&&$('#video').ended}))return false;
  const key=watchKey(p.profile||app.activeProfile,p.type,p.id);
  if(p.lastCheckpoint===position && p.lastCheckpointDuration===duration)return true;
  p.lastCheckpoint=position;p.lastCheckpointDuration=duration;
  const visual=progressVisual({position,duration});
  const storedPosition=visual.complete?duration:position;
  app.progress[key]=visual.complete?0:position;
  app.progressMeta[key]={position:storedPosition,duration,updated:Date.now(),completed:visual.complete};
  if(p.sharedKey){app.progress[p.sharedKey]=app.progress[key];app.progressMeta[p.sharedKey]={...app.progressMeta[key]};}
  saveSeriesPlaybackState(p,storedPosition,duration,{completed:visual.complete});
  persistPlaybackProgress(checkpointChanges(p));
  return true;
}
function releaseLive(p){
  if(!p)return;
  clearTimeout(p.rateTimer);
  p.liveTicket?.abort();p.liveTicket=null;p.stallPosition=null;
  if(p.casting)p.reopening=false;
  clearTimeout(p.codecTimer);clearTimeout(p.reconnectTimer);clearTimeout(p.stallTimer);clearTimeout(p.stableTimer);
  if(p.liveKey){const key=p.liveKey;p.liveKey='';return request('/api/live/'+key,{method:'DELETE'}).catch(()=>{});}
}
async function recoverLive(p,message,status=0){
  if(p?.casting)return;
  if(app.currentPlayback!==p||p.reopening||p.liveFailed)return;
  clearTimeout(p.stallTimer);
  if(status===401||status===403||(p.liveAttempts||0)>=3){
    p.liveFailed=true;$('#playerLoading').classList.add('hidden');await handlePlaybackSourceFailure(p,message);return;
  }
  p.reopening=true;p.liveAttempts=(p.liveAttempts||0)+1;p.stableFrom=0;
  const video=$('#video'),notice=label('إعادة الاتصال')+' '+p.liveAttempts+'/3';
  showPlaybackNotice(notice,false);$('#playerState').textContent=notice;
  const prev=app.hls;app.hls=null;prev?.destroy();video.pause();video.removeAttribute('src');video.load();
  await releaseLive(p);
  if(app.currentPlayback!==p||p.casting||!p.reopening)return;
  p.reconnectTimer=setTimeout(async()=>{
    if(app.currentPlayback!==p||p.casting||!p.reopening)return;
    p.reopening=false;
    try{await p.connectLive();}catch(error){if(app.currentPlayback===p)recoverLive(p,error.message,error.status);}
  },1000*2**(p.liveAttempts-1));
}
function monitorLive(){
  const p=app.currentPlayback,v=$('#video');
  if(p?.type!=='live'||p.casting||p.reopening||p.liveFailed||v.paused)return;
  if(!p.stableFrom)p.stableFrom=performance.now();
  if(performance.now()-p.stableFrom>35000)p.liveAttempts=0;
  const position=v.currentTime;
  if(p.stallPosition!=null&&Math.abs(position-p.stallPosition)<.1)return;
  p.stallPosition=position;
  clearTimeout(p.stallTimer);
  p.stallTimer=setTimeout(()=>{p.stallPosition=null;if(app.currentPlayback===p&&!v.paused&&Math.abs(v.currentTime-position)<.1)recoverLive(p,label('انقطع نقل الفيديو'));},16000);
}
for(const ev of ['playing','timeupdate','waiting','stalled'])$('#video').addEventListener(ev,monitorLive);

function closePlayer() {
  saveCurrentPlaybackProgress();
  if(app.currentPlayback?.casting)request('/api/tv/session',{method:'DELETE'}).catch(()=>{});
  closeChoiceMenus();
  releaseLive(app.currentPlayback);
  if(miniMode)miniState(false,true);
  ++playbackRequest;
  const video = $('#video');
  if(tvBox?.on)tvBox.close();
  video.pause();
  clearTimeout(app.sleepTimer); app.sleepTimer = null;
  clearLocalSubtitle();clearPlaybackNotice();queueView.reset();
  $('#sleepSelect').value='0';
  if (app.hls) { app.hls.destroy(); app.hls = null; }
  video.removeAttribute('src'); video.load();
  app.currentPlayback = null;
  app.playbackSourceFailed=new Set();app.sourceFailurePending=false;
  app.nativeActive=false;app.nativeState=null;app.nativeSwitchPending=false;
  $('#playerModal').classList.remove('nova-native-active','nova-embedded-active');
  window.novaDesktop?.stopMpv?.().catch(()=>{});
  $('#qualitySelect').classList.add('hidden');
  $('#playerModal').classList.remove('nova-theater-active','nova-sidebar-collapsed');
  if(novaFullscreenActive) exitCinemaFullscreen().catch(()=>{});
  $('#playerModal').classList.add('hidden');syncWindowFocus();
  $('#cinemaQueue').classList.add('hidden');
  $('#playerLoading').classList.add('hidden');
  if ($('#detailsModal').classList.contains('hidden')) document.body.classList.remove('no-scroll');
  // Refresh visible cards immediately so the poster progress reflects the
  // point saved when the player was closed, without requiring navigation.
  if(app.view==='home')renderHome();
  else if(['favorites','recent'].includes(app.view))showCollection();
  else if(['movie','series'].includes(app.view))renderCatalog();
  restoreLibraryFocus();
}
function endDate(p){const {date}=subscriptionChrome(p);return date?new Intl.DateTimeFormat(settings.language||'ar',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z')):label(p?.unlimited?'بدون تاريخ انتهاء':'تاريخ الانتهاء غير متاح');}
function showExpiry(){
  const select=$('#profileSelect'),p=app.profiles.find(x=>x.id===select.value);
  const card=select.closest('.azure-subscription-card'),out=$('#activeExpiry'),state=$('#activeSubscriptionState'),remaining=$('#activeRemaining');
  const info=subscriptionChrome(p),lang=settings.language||'ar';
  const words={
    ar:{active:'نشط',soon:'ينتهي قريبًا',expired:'منتهي',inactive:'غير نشط',unknown:'غير مؤكد',dated:'',unlimited:'',end:'الانتهاء: ',day:'نهاري',night:'ليلي',today:'ينتهي اليوم'},
    en:{active:'Active',soon:'Expiring',expired:'Expired',inactive:'Inactive',unknown:'Unverified',dated:'',unlimited:'',end:'Expires: ',day:'Day',night:'Night',today:'Expires today'},
    fr:{active:'Actif',soon:'Expire bientôt',expired:'Expiré',inactive:'Inactif',unknown:'Non vérifié',dated:'',unlimited:'',end:'Expire : ',day:'Jour',night:'Nuit',today:'Expire aujourd’hui'},
    it:{active:'Attivo',soon:'In scadenza',expired:'Scaduto',inactive:'Inattivo',unknown:'Non verificato',dated:'',unlimited:'',end:'Scade: ',day:'Giorno',night:'Notte',today:'Scade oggi'},
    es:{active:'Activo',soon:'Por vencer',expired:'Vencido',inactive:'Inactivo',unknown:'Sin verificar',dated:'',unlimited:'',end:'Vence: ',day:'Día',night:'Noche',today:'Vence hoy'}
  }[lang];
  card.dataset.state=info.state;
  select.title=p?.name||t('chooseSubscription');
  out.hidden=!p;
  out.textContent=p?endDate(p):'';
  out.title=(p&&info.date?words.end:'')+out.textContent;
  out.setAttribute('aria-label',out.title);
  state.textContent=words[info.state]||'';state.hidden=!state.textContent;
  remaining.hidden=info.days===null;
  remaining.textContent=info.days===null?'':info.days===0?words.today:new Intl.RelativeTimeFormat(lang,{numeric:'always'}).format(info.days,'day');
  remaining.title=remaining.textContent;
  out.title=[out.title,remaining.textContent].filter(Boolean).join(' · ');
}
function renderProfiles(){
 const act=(p,a,l)=>`<button type="button" class="btn btn-ghost" data-action="${a}" data-id="${e(p.id)}">${e(label(l))}</button>`;
 $('#profileList').innerHTML=app.profiles.map(p=>`<article class="existing-profile account-summary"><header><strong dir="auto">${e(p.name)}</strong> <span>${e(p.kind.toUpperCase())}</span></header><small dir="ltr">${e(p.host)}</small><dl><div><dt>${e(label('تاريخ الانتهاء'))}</dt><dd>${e(endDate(p))}</dd></div>${p.status?'<div><dt>'+e(label('الحالة'))+'</dt><dd>'+e(p.status)+'</dd></div>':''}${p.max!=null?'<div><dt>'+e(label('الاتصالات المستخدمة'))+'</dt><dd>'+e(p.active??'—')+' / '+e(p.max)+'</dd></div>':''}${p.created?'<div><dt>'+e(label('بدء الاشتراك'))+'</dt><dd>'+e(p.created)+'</dd></div>':''}</dl>${p.notes?'<p>'+e(p.notes)+'</p>':''}${p.failed?'<small>'+e(label('تعذر تحديث بيانات المزود'))+'</small>':''}<footer>${p.id!==app.activeProfile?act(p,'activate-account','تفعيل'):''}${p.kind==='xtream'?act(p,'refresh-account','تحديث بيانات المزود'):''}${act(p,'edit-profile','تعديل')}${act(p,'delete-profile','حذف الاشتراك')}</footer></article>`).join('')||label('لم تضف أي اشتراك بعد.');
}
function profileFormMode(id=''){
  const p=app.profiles.find(x=>x.id===id),form=$('#profileForm');
  form.reset();$('#profileExpiry').value=p?.renewalDate||'';$('#profileNotes').value=p?.notes||'';$('#profileRemind').checked=p?.reminder!==false;$('#profileEpg').value=p?.epgUrl||'';form.dataset.editId=p?.id||'';
  $$('.segment-switch [data-kind]').forEach(b=>b.disabled=false);
  document.querySelector('.segment-switch [data-kind="'+(p?.kind||'xtream')+'"]').click();
  $('#profileEditCancel').classList.toggle('hidden',!p);
  $('#profileUrl').required=!p;
  if(p){
    $('#profileName').value=p.name;$('#profileUrl').placeholder='اتركه فارغًا للاحتفاظ بالرابط الحالي';
    $('#profileUser').required=$('#profilePassword').required=false;
    $('#profileUser').placeholder=$('#profilePassword').placeholder='اتركه فارغًا للاحتفاظ بالقيمة الحالية';
    $$('.segment-switch [data-kind]').forEach(b=>b.disabled=true);$('#profileName').focus();
  } else {$('#profileUser').placeholder=$('#profilePassword').placeholder='';}
}
let profileReturnTo=null;
function syncWindowFocus(){
  $('.app-shell').inert=['#profileModal','#detailsModal'].some(selector=>!$(selector).classList.contains('hidden'))||(!document.body.classList.contains('mini-playback')&&!$('#playerModal').classList.contains('hidden'));
}
window.novaDesktop?.openSubscriptions?.(()=>openProfiles());
function openProfiles(){
  const focus=document.activeElement;
  profileReturnTo=focus;
  profileFormMode();renderProfiles();$('#profileModal').classList.remove('hidden');syncWindowFocus();document.body.classList.add('no-scroll');
  $('#profileName').focus({preventScroll:true});
}
function closeProfiles(){
  $('#profileModal').classList.add('hidden');syncWindowFocus();
  if($('#playerModal').classList.contains('hidden')&&$('#detailsModal').classList.contains('hidden')){
    document.body.classList.remove('no-scroll');if(profileReturnTo?.isConnected)profileReturnTo.focus({preventScroll:true});
  }
  profileReturnTo=null;
}
for(const modal of [$('#profileModal'),$('#detailsModal')]){
  modal.addEventListener('keydown',ev=>{
    if(ev.key!=='Tab')return;
    const items=[...modal.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),summary,a[href]')].filter(el=>el.getClientRects().length&&!el.closest('[hidden],.hidden')&&(!el.closest('details:not([open])')||el.tagName==='SUMMARY'));
    if(!items.length)return;
    const first=items[0],last=items.at(-1);
    if(ev.shiftKey&&document.activeElement===first){ev.preventDefault();last.focus();}
    else if(!ev.shiftKey&&document.activeElement===last){ev.preventDefault();first.focus();}
  });
}
async function refreshProfiles() {
  setTimeout(()=>request('/api/search/story-index',{method:'POST'}).catch(()=>{}),1200);
  app.profiles = await request('/api/profiles');
  for(const id of [...unified.selectedProfiles])if(!app.profiles.some(p=>p.id===id))unified.selectedProfiles.delete(id);
  if (!app.profiles.some(p => p.id === app.activeProfile)) app.activeProfile = app.profiles[0]?.id || '';
  localStorage.setItem('nova.activeProfile', app.activeProfile);
  $('#profileSelect').innerHTML = app.profiles.length ? app.profiles.map(p => `<option value="${e(p.id)}" ${p.id === app.activeProfile ? 'selected' : ''}>${e(p.name)}</option>`).join('') : '<option value="">اختر اشتراكًا</option>';
  showExpiry();const stamp=app.profiles.map(x=>x.id).join();request('/api/subscriptions/refresh',{method:'POST',body:'{}'}).then(rows=>{if(stamp!==app.profiles.map(x=>x.id).join())return;app.profiles=rows;showExpiry();if(!$('#profileModal').classList.contains('hidden'))renderProfiles();window.novaDesktop?.checkRenewals?.();}).catch(()=>{});
  if (!$('#profileModal').classList.contains('hidden')) renderProfiles();
  applySettings();
}
async function createProfile(ev) {
  ev.preventDefault();
  const button = $('#profileForm button[type="submit"]'); button.disabled = true;
  try {
    const data = { kind: $('#profileKind').value, name: $('#profileName').value, url: $('#profileUrl').value, username: $('#profileUser').value, password: $('#profilePassword').value,renewalDate:$('#profileExpiry').value,notes:$('#profileNotes').value,reminder:$('#profileRemind').checked,...($('#profileKind').value==='m3u'?{epgUrl:$('#profileEpg').value.trim()}:{}) };
    const editId=$('#profileForm').dataset.editId;
    const created = await request(editId?'/api/profiles/'+encodeURIComponent(editId):'/api/profiles', { method: editId?'PUT':'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    if(editId)await clearCachedCatalog();
    app.activeProfile = created.id;
    resetCatalogMemory();
    await refreshProfiles();
    $('#profileForm').reset();
    closeProfiles();
    toast('تم حفظ الاشتراك بنجاح. جارِ تحميل القوائم.');
    setView('home');
  } catch (err) { toast(err.message, true); }
  finally { button.disabled = false; }
}
async function deleteProfile(id) {
  if (settings.confirmDelete && !confirm('هل تريد حذف هذا الاشتراك من الجهاز؟')) return;
  try {
    await request(`/api/profiles/${encodeURIComponent(id)}`, { method: 'DELETE' });
    resetCatalogMemory();
    await refreshProfiles();
    renderProfiles();
    setView('home');
    toast('تم حذف الاشتراك');
  } catch (err) { toast(err.message, true); }
}
let searchDelay,globalDelay,queueDelay;

$('#searchInput').addEventListener('input',()=>{if(smart.isOpen())return;clearTimeout(globalDelay);searchAbort?.abort();globalRevision++;globalChoices=[];if(!$('#searchInput').value.trim())return hideGlobalResults();$('#globalResults').hidden=true;globalDelay=setTimeout(showGlobalResults,180);});
document.addEventListener('input',ev=>{
  if(ev.target.id==='catalogSidebarSearch'){app.search=ev.target.value.trim();clearTimeout(searchDelay);searchDelay=setTimeout(()=>loadCatalog(app.view,app.category),180);}
  if(ev.target.id==='unifiedQuery'){
    app.search=ev.target.value;clearTimeout(searchDelay);libraryAbort?.abort();unified.seq++;
    searchDelay=setTimeout(()=>searchUnifiedLibrary(),250);
  }
  if(ev.target.id==='libRating')ev.target.nextElementSibling.textContent=Number(ev.target.value)?'★ '+ev.target.value:followText('أي تقييم','Any');
  if(ev.target.id==='downloadFilterText'){downloadQuery=ev.target.value;renderDownloads();$('#downloadFilterText')?.focus();}
});
$('#profileSelect').addEventListener('change', ev => {showExpiry();
  app.activeProfile = ev.target.value;
  localStorage.setItem('nova.activeProfile', app.activeProfile);
  app.search = ''; $('#searchInput').value = '';
  setView('home');
});
$('#profileForm').addEventListener('submit', createProfile);
$('#addBtn').addEventListener('click', openProfiles);
$('#manageBtn').addEventListener('click', openProfiles);
$('#closeProfiles').addEventListener('click', closeProfiles);
$('#closeDetails').addEventListener('click', closeDetails);
$('#closePlayer').addEventListener('click', closePlayer);
// 4.9: alternate sources are catalog metadata only, never raw stream URLs.
function activePlaybackSource(){
  const p=app.currentPlayback;
  return p?sourceKey({profile:app.activeProfile,type:p.type,id:p.item.id}):'';
}
async function measureSources(selected,policy='fast',switchNow=false){
  if(!selected||app.currentPlayback!==selected)return null;
  const current=activePlaybackSource(),episode=selected.playingEpisode;
  const candidates=app.playbackSources.filter(row=>(sourceKey(row)===current||!row.tentative)&&(switchNow||!app.playbackSourceFailed.has(sourceKey(row))));
  if(!candidates.length)return null;
  const safeCandidates=candidates.filter(row=>selected.type!=='live'||row.profile!==selected.profile||Number(app.profiles.find(p=>p.id===row.profile)?.max)>1);
  if(!safeCandidates.length){
    renderPlaybackSources('تم تجنب فتح اتصال قياس إضافي أثناء البث. يمكنك اختيار الجودة من المشغل.');
    return null;
  }
  const best=await measureCandidates(safeCandidates,{request,episode,policy,manual:switchNow,active:()=>app.currentPlayback===selected});
  if(app.currentPlayback!==selected)return null;
  renderPlaybackSources(best?'اكتمل قياس زمن وصول أول بيانات الفيديو.':'لم يستجب مصدر مطابق للقياس.');
  if(switchNow&&best&&sourceKey(best)!==current)await choosePlaybackSource(app.playbackSources.indexOf(best));
  return best||null;
}
function renderPlaybackSources(message=''){
  const host=$('#novaPlaybackSources');if(!host)return;host.hidden=app.currentPlayback?.profile==='offline';if(host.hidden)return;
  const selected=activePlaybackSource(),rows=app.playbackSources;
  host.innerHTML=`<div class="nova-source-header"><strong>مصادر تشغيل بديلة</strong><div><button type="button" class="btn btn-ghost" data-action="source-refresh" ${app.playbackSourceLookupPending?'disabled':''}>${app.playbackSourceLookupPending?'جار الفحص…':'بحث عن المصادر'}</button><button type="button" class="btn btn-ghost" data-action="source-measure" data-policy="fast">اختيار أسرع استجابة</button><button type="button" class="btn btn-ghost" data-action="source-measure" data-policy="quality">اختيار أعلى دقة</button><label class="nova-source-auto"><input type="checkbox" data-action="source-auto" ${app.playbackAutoFallback?'checked':''}> التحويل التلقائي للمصادر المؤكدة</label></div></div>
  <p class="nova-source-hint">${e(message||'بدّل المصدر من داخل المشغل. المصادر غير المؤكدة تحتاج اختيارك يدويًا؛ لا نخلط أرقام حلقات المسلسلات بين الاشتراكات.')}</p>
  <div class="nova-source-chips">${rows.map((row,i)=>`<button type="button" class="nova-source-chip ${sourceKey(row)===selected?'selected':''}" data-action="source-select" data-source-index="${i}" ${sourceKey(row)===selected?'disabled':''} title="${e(row.profileName)}">${e(row.profileName)}${row.probe?.ok?' · '+row.probe.ms+' ms'+(row.probe.height?' · '+row.probe.height+'p':''):''}${row.tentative?' · تطابق محتمل':''}${sourceKey(row)===selected?' · الحالي':''}</button>`).join('')||'<span>لا تتوفر مصادر أخرى بعد.</span>'}</div>`;
}
async function refreshPlaybackSources(selected=app.currentPlayback){
  if(!selected||app.playbackSourceLookupPending)return false;
  const target={...externalIds(selected.item),profile:selected.profile||app.activeProfile,profileName:profile()?.name||app.activeProfile,
    type:selected.type,id:selected.item.id,name:selected.item.name,year:selected.item.year||'',extension:selected.ext,logo:selected.item.logo||''};
  app.playbackSourceLookupPending=true;renderPlaybackSources();
  let feedback='';
  try {
    const result=await request(makeUrl('/api/library/works',{...externalIds(target),exact:target.name,type:target.type,limit:96}));
    if(app.currentPlayback!==selected)return false;
    const choices=matchingSources((result.groups||[]).flatMap(g=>g.sources),target);
    // Keep any already loaded matching sources when search is temporarily incomplete.
    app.playbackSources=matchingSources([...app.playbackSources,...choices],target);
    feedback=result.sources?.some(row=>row.error)?'بعض الاشتراكات لم تستجب؛ النتائج الأخرى متاحة.':'المصادر المطابقة للاسم والنوع والسنة المعروفة.';
    return true;
  }catch(err){feedback='تعذر البحث: '+String(err.message||err);return false;}
  finally{app.playbackSourceLookupPending=false;if(app.currentPlayback===selected)renderPlaybackSources(feedback);}
}
async function choosePlaybackSource(index,{automatic=false}={}){
  const current=app.currentPlayback,source=app.playbackSources[index];
  if(!current||!source||sourceKey(source)===activePlaybackSource())return false;
  if(source.type!==current.type||!app.profiles.some(p=>p.id===source.profile))return false;
  if(automatic && source.tentative)return false;
  if(!automatic&&source.tentative&&!confirm('تطابق اسم المحتوى غير مؤكد بسبب غياب سنة الإنتاج. هل تريد تجربة هذا المصدر؟'))return false;
  let mediaId=source.id,mediaExt=source.extension||(current.type==='live'?'m3u8':'mp4');
  let newEpisodes=null;
  if(current.type==='series'){
    const selectedEpisode=current.episodeEntries?.find(x=>String(x.id)===String(current.id));
    if(!selectedEpisode){toast('لم يتم تحديد الحلقة الحالية؛ افتح المسلسل من المكتبة لاختيارها.',true);return false;}
    try {
      const info=await request(makeUrl('/api/info',{profile:source.profile,type:'series',id:source.id}));
      if(app.currentPlayback!==current)return false;
      newEpisodes=flattenEpisodes(info.episodes);
      const match=findMatchingEpisode(current.episodeEntries,current.id,newEpisodes);
      if(!match){toast('المصدر البديل لا يحتوي على نفس الموسم ورقم الحلقة. لم يتم تغيير التشغيل.',true);return false;}
      mediaId=String(match.id);mediaExt=match.container_extension||'mp4';
    }catch(err){toast('تعذر التحقق من الحلقة لدى المصدر البديل: '+err.message,true);return false;}
  }
  if(app.currentPlayback!==current)return false;
  const resumeAt=current.type==='live'?0:cinemaPosition()||current.resumeAt||0;
  // Change provider only after a successful episode mapping.
  app.playbackSourceFailed.add(activePlaybackSource());
  saveCurrentPlaybackProgress();
  app.activeProfile=source.profile;
  localStorage.setItem('nova.activeProfile',source.profile);
  $('#profileSelect').value=source.profile;
  const item={...externalIds(source),id:source.id,name:source.name,year:source.year,logo:source.logo,extension:source.extension};
  const candidates=app.playbackSources;
  const updatedQueue=app.playerQueue.map(row=>row.queueKey===current.queueKey?{...row,item,id:String(mediaId),ext:mediaExt,profile:source.profile,episodeEntries:newEpisodes||[]}:row);
  await play(item,source.type,mediaId,mediaExt,{resumeAt,episodeEntries:newEpisodes,profile:source.profile,queue:updatedQueue,queueKey:current.queueKey});
  if(app.currentPlayback?.item.id===source.id){
    app.playbackSources=candidates;
    if(newEpisodes?.length){
      app.currentPlayback.episodeEntries=newEpisodes;
      app.currentPlayback.playingEpisode=newEpisodes.find(ep=>String(ep.id)===String(mediaId));
      renderCinemaQueue();
      const ix=newEpisodes.findIndex(x=>String(x.id)===String(mediaId));
      app.currentPlayback.nextEpisode=newEpisodes[ix+1]||null;
      $('#nextEpisodeBtn').classList.toggle('hidden',!app.currentPlayback.nextEpisode);
    }
    renderPlaybackSources(automatic?'المصدر السابق توقف؛ تمت تجربة مصدر مؤكد بديل.':'تم اختيار مصدر التشغيل الجديد.');
  }
  return true;
}
async function handlePlaybackSourceFailure(selected,detail=''){
  if(selected?.casting)return;
  if(selected===app.currentPlayback)showPlaybackNotice(detail||(selected?.profile==='offline'?'تعذرت قراءة الملف المحلي':'المصدر لم يُكمل طلب التشغيل'),true);
  if(selected?.profile==='offline')return;
  if(!selected||app.currentPlayback!==selected)return;
  $('#playerState').textContent='فشل تشغيل المصدر الحالي';
  if(!app.playbackAutoFallback||app.sourceFailurePending){renderPlaybackSources('جرّب مصدرًا آخر أو اختر «بحث عن المصادر».');return;}
  app.sourceFailurePending=true;
  try {
    const current=activePlaybackSource();app.playbackSourceFailed.add(current);
    if(app.playbackSources.length<2) await refreshPlaybackSources(selected);
    if(app.currentPlayback!==selected)return;
    const next=await measureSources(selected,'fast') || nextVerifiedSource(app.playbackSources,current,app.playbackSourceFailed);
    if(app.currentPlayback!==selected)return;
    if(!next){renderPlaybackSources('لا توجد مصادر بديلة مؤكدة. يمكنك اختيار مصدر محتمل يدويًا.');return;}
    const index=app.playbackSources.findIndex(row=>sourceKey(row)===sourceKey(next));
    await choosePlaybackSource(index,{automatic:true});
  }finally{app.sourceFailurePending=false;}
}
document.addEventListener('click',ev=>{
  const node=ev.target.closest('#novaPlaybackSources [data-action]');if(!node)return;
  if(node.dataset.action==='source-refresh')refreshPlaybackSources();
  if(node.dataset.action==='source-measure'){const selected=app.currentPlayback;(async()=>{if(app.playbackSources.length<2)await refreshPlaybackSources(selected);await measureSources(selected,node.dataset.policy,true);})().catch(err=>toast(err.message,true));}
  if(node.dataset.action==='source-select')choosePlaybackSource(Number(node.dataset.sourceIndex));
});
document.addEventListener('change',ev=>{
  if(ev.target.matches('#novaPlaybackSources [data-action="source-auto"]')){
    app.playbackAutoFallback=ev.target.checked;
    saveLocal('nova.player.autoFallback',app.playbackAutoFallback);
    if(app.currentPlayback?.type==='live'){app.currentPlayback.rateOptIn=false;syncChannelQuality(app.currentPlayback);}
  }
});
$('#novaAudioSelect').addEventListener('change',ev=>{
  if(app.hls && ev.target.value!=='') app.hls.audioTrack=Number(ev.target.value);
});
$('#novaCaptionSelect').addEventListener('change',ev=>applyCaptionChoice(ev.target.value));
$('#novaFitSelect').addEventListener('change',async ev=>{
  const fit=ev.target.value;
  if(!['contain','cover','fill'].includes(fit))return;
  if(app.nativeActive && !await nativeAction('fit',fit)){ev.target.value=settings.playerFit;return;}
  settings.playerFit=fit;$('#video').style.objectFit=fit;persistSettings();
});
function seekInVideo(seconds) {
  if(onTv()){seekCinemaTo(cinemaPosition()+seconds);return;}
  if(app.nativeActive){nativeAction('seek',seconds);return;}
  const v=$('#video');if(!Number.isFinite(v.duration)||v.duration<=0)return;
  seekCinemaTo(v.currentTime+seconds);
}
$('#novaBack30').addEventListener('click',()=>seekInVideo(-30));
$('#novaNext30').addEventListener('click',()=>seekInVideo(30));
$('#novaBack10').addEventListener('click',()=>seekInVideo(-10));
$('#novaNext10').addEventListener('click',()=>seekInVideo(10));
$('#novaTheater').addEventListener('click',()=>{
  const state=$('#playerModal').classList.toggle('nova-theater-active');
  $('#novaTheater').textContent=state?'الوضع العادي':'وضع السينما';

});
$('#qualitySelect').addEventListener('change', ev => {
  if (app.hls) {app.hls.currentLevel=Number(ev.target.value);updateQuickControls();}
});
$('#downloadBtn').addEventListener('click', async ev => { ev.preventDefault(); const p = app.currentPlayback; if (p) try { await downloadOne(p.type, p.id, p.ext, p.item.name, p.item); } catch (err) { toast(err.message, true); } });
function switchChannel(delta) {
  const p = app.currentPlayback;
  if (!p || p.type !== 'live') return;
  const list = app.view === 'live' ? applySearch(app.items) : (app.homeLists.live || []);
  if (!list.length) return toast('لا توجد قائمة قنوات للتنقل بينها', true);
  const i = list.findIndex(x => String(x.id) === p.id);
  if (i < 0) return toast('القناة الحالية غير موجودة في القائمة', true);
  const next = list[(i + delta + list.length) % list.length];
  play(next, 'live', next.id, next.extension);
}
$('#prevChannelBtn').addEventListener('click', () => switchChannel(-1));
$('#nextChannelBtn').addEventListener('click', () => switchChannel(1));
$('#nextEpisodeBtn').addEventListener('click', () => { const p = app.currentPlayback; if (p?.nextEpisode) play(p.item, 'series', p.nextEpisode.id, p.nextEpisode.container_extension || 'mp4'); });
$('#retryBtn').addEventListener('click', () => {
  if (app.currentPlayback) play(app.currentPlayback.item, app.currentPlayback.type, app.currentPlayback.id, app.currentPlayback.ext);
});
$('#fullscreenBtn').addEventListener('click',toggleCinemaFullscreen);
$('#mobileMenu').addEventListener('click', () => $('#sidebar').classList.toggle('show'));
function restoreAzurePlaybackPosition(){
  const p=app.currentPlayback,video=$('#video');
  if(!p||p.type==='live'||!p.playbackReady||p.resumeApplied||(!settings.resume&&!p.explicitResume))return;
  const target=currentResumeTarget(p,video.duration);
  if(!target){if(Number.isFinite(video.duration)&&video.duration>0)p.resumeApplied=true;return;}
  try{
    // Try again when HLS reports canplay/seekable. Failed seeks must NOT erase
    // the saved point with an initial timeupdate at zero seconds.
    if(video.seekable?.length){
      let found=false;
      for(let i=0;i<video.seekable.length;i++){
        if(target>=video.seekable.start(i)&&target<=video.seekable.end(i)){found=true;break;}
      }
      if(!found)return;
    }
    video.currentTime=target;
    if(Math.abs(video.currentTime-target)<3){p.resumeApplied=true;p.resumeAt=0;}
  }catch{ /* Retry after canplay or the next seekable range update. */ }
}
const seekVideo=$('#video');
seekVideo.addEventListener('seeking',()=>{const p=app.currentPlayback;if(p?.type!=='live'&&p?.resumeApplied&&Number.isFinite(seekVideo.currentTime))p.seekRequest={target:seekVideo.currentTime,paused:!p.playIntent&&seekVideo.paused};});
for(const event of ['canplay','seeked','playing'])seekVideo.addEventListener(event,()=>{const p=app.currentPlayback;if(p?.seekRequest&&!seekVideo.seeking&&seekVideo.readyState>=2&&Math.abs(seekVideo.currentTime-p.seekRequest.target)<2){delete p.seekRequest;delete p.recoverTarget;}});
for(const event of ['play','pause'])seekVideo.addEventListener(event,()=>{const p=app.currentPlayback;if(p&&p.playbackReady&&!seekVideo.error&&!p.reloadPending)p.playIntent=event==='play';});
$('#video').addEventListener('loadedmetadata',()=>{if(app.currentPlayback&&!app.nativeActive)app.currentPlayback.playbackReady=true;restoreAzurePlaybackPosition();});
for(const event of ['durationchange','canplay','playing','progress'])$('#video').addEventListener(event,restoreAzurePlaybackPosition);
for(const event of ['pause','seeked'])$('#video').addEventListener(event,()=>{if(!app.nativeActive)saveCurrentPlaybackProgress();});
window.addEventListener('pagehide',saveCurrentPlaybackProgress);
window.addEventListener('beforeunload',saveCurrentPlaybackProgress);
let lastSavedProgress = 0;
$('#video').addEventListener('timeupdate', () => {
  const p = app.currentPlayback;
  const video = $('#video');
  if (!p || p.type === 'live' || !Number.isFinite(video.currentTime) || Date.now() - lastSavedProgress < 15000) return;
  lastSavedProgress = Date.now();
  if(!app.nativeActive)saveCurrentPlaybackProgress();
  if (!$('#playerStats').classList.contains('hidden')) updateStats();
});
function updatePlayerHealth(){
  const v=$('#video'),bar=$('#novaBufferFill'),label=$('#novaBufferLabel');if(!bar||!label)return;
  const ahead=app.nativeActive?app.nativeState?.buffer:currentBuffer(v.buffered,v.currentTime);
  const width=Math.min(100,Math.max(0,Math.round((ahead||0)*25)/10))+'%';
  if(bar.style.width!==width)bar.style.width=width;
  const health=`المخزون: ${Number.isFinite(ahead)?Math.round(ahead)+'ث':'غير متاح'} · ${prettyTime(cinemaPosition())} / ${prettyTime(cinemaDuration())}`;
  if(label.textContent!==health)label.textContent=health;
}
$('#video').addEventListener('pause',()=>{
  const p=app.currentPlayback;
  if(p?.type==='live'&&$('#video').paused){
    clearTimeout(p.stallTimer);clearTimeout(p.rateTimer);
    p.stallPosition=null;
    p.stableFrom=0;
  }
  if(!app.nativeActive)recordStall(p,false);
});
$('#video').addEventListener('progress',updatePlayerHealth);
$('#video').addEventListener('timeupdate',updatePlayerHealth);
$('#video').addEventListener('playing', () => {
  if(app.nativeActive || !app.currentPlayback)return;
  const playing=app.currentPlayback;clearTimeout(playing.rateTimer);
  if(playing.firstPlaybackMs==null)playing.stallAt=null;clearTimeout(playing.stableTimer);playing.stableTimer=setTimeout(()=>{if(app.currentPlayback===playing&&!seekVideo.paused&&seekVideo.readyState>=3)playing.webRetries=0;},10000);
  playbackStarted(app.currentPlayback);app.currentPlayback.wasPlaying=true;
  $('#playerLoading').classList.add('hidden');$('#playerState').textContent='يعمل الآن';
  clearPlaybackNotice();updatePlayerHealth();updateQuickControls();
});
$('#video').addEventListener('waiting', () => {
  if(app.nativeActive || !app.currentPlayback || !$('#video').currentSrc)return;
  const current=app.currentPlayback;
  if(!$('#video').seeking){recordStall(current,true);armDecoderStart(current);}
  if(current.type==='live'&&current.firstPlaybackMs!=null&&current.stallAt!=null){
    clearTimeout(current.rateTimer);
    current.rateTimer=setTimeout(()=>checkLiveBuffer(current),Math.max(0,1550-(performance.now()-current.stallAt)));
  }
  $('#playerState').textContent='جاري التخزين المؤقت…';recordPlayerIssue('stall');
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#playerLoading').classList.remove('hidden'),700);
});
$('#video').addEventListener('error', () => {
  if($('#playerModal').classList.contains('hidden')||app.nativeActive||app.nativeSwitchPending||!app.currentPlayback)return;
  const v=$('#video'),p=app.currentPlayback,code=v.error?.code||0;
  if(!code||code===1||!v.currentSrc||app.hls)return;
  if(p.type==='live'){recoverLive(p,label('انقطع نقل الفيديو'));return;}
  if((code===2||(code===3&&p.seekRequest))&&p.type!=='live'){
    const delay=retryDelay(p.webRetries=(p.webRetries||0)+1,'network');
    if(delay!==null){p.recoverTarget=p.seekRequest?.target??p.recoverTarget??v.currentTime??p.resumeAt;p.resumeAt=p.recoverTarget;p.resumeApplied=false;p.explicitResume=true;p.reloadPending=true;
      const wasPlaying=p.seekRequest?!p.seekRequest.paused:(p.playIntent??!v.paused);p.seekRequest={target:p.recoverTarget,paused:!wasPlaying};
      v.autoplay=wasPlaying;
      showPlaybackNotice(label('إعادة الاتصال')+' '+p.webRetries+'/3',false);
      setTimeout(()=>{if(app.currentPlayback!==p||app.nativeActive)return;v.load();p.reloadPending=false;if(wasPlaying)v.play().catch(()=>{});},delay);return;}
  }
  recordPlayerIssue('video',`code${code}`);
  showPlaybackNotice('تعذر تشغيل هذا المصدر',true);
  $('#playerLoading').classList.add('hidden');
  $('#playerState').textContent='تعذر تشغيل صيغة المصدر';
  handlePlaybackSourceFailure(p,label(code===2?'انقطع نقل الفيديو':code===3?'تعذّر فك ترميز الفيديو':'صيغة الفيديو غير مدعومة'));
});
$('#profileModal').addEventListener('click', ev => { if (ev.target === $('#profileModal')) closeProfiles(); });
$('#detailsModal').addEventListener('click', ev => { if (ev.target === $('#detailsModal')) closeDetails(); });

document.addEventListener('keydown', ev => {
  if(ev.defaultPrevented||$('#libraryPicker').open)return;
  if (ev.key === 'Escape') {
    if(miniMode&&!ev.target.closest('#playerModal'))return;
    if(miniMode){ev.preventDefault();miniState(false);return;}if(performance.now()<pipReturnGuard)return;
    if (!$('#playerModal').classList.contains('hidden')) {
      if(!$('#cinemaQueue').classList.contains('hidden')){closeWatchDrawer();return;}
      if(novaFullscreenActive||document.fullscreenElement){exitCinemaFullscreen().catch(()=>{});return;}
      closePlayer();return;
    }
    if (!$('#detailsModal').classList.contains('hidden')) {if(!film.stepBack())closeDetails();} else if (!$('#profileModal').classList.contains('hidden')) closeProfiles(); else $('#sidebar').classList.remove('show');return;
  }
  if (!$('#playerModal').classList.contains('hidden') && handleCinemaKey(ev)) return;
  if (!$('#playerModal').classList.contains('hidden') && !['INPUT','SELECT','TEXTAREA','BUTTON'].includes(ev.target.tagName)) {
    if(app.nativeActive){
      if(ev.code==='Space'){ev.preventDefault();nativeAction('toggle');}
      else if(ev.key==='ArrowRight')nativeAction('seek',settings.seekStep);
      else if(ev.key==='ArrowLeft')nativeAction('seek',-settings.seekStep);
      return;
    }
    const v = $('#video');
    if (ev.code === 'Space') { ev.preventDefault(); v.paused ? v.play() : v.pause(); }
    else if (ev.key.toLowerCase() === 'm') v.muted = !v.muted;
    else if (ev.key.toLowerCase() === 'f') toggleCinemaFullscreen().catch(() => {});
    else if (ev.key.toLowerCase() === 'p') togglePip();
    else if (ev.key === 'PageUp') { ev.preventDefault(); switchChannel(-1); }
    else if (ev.key === 'PageDown') { ev.preventDefault(); switchChannel(1); }
    else if (ev.key === 'ArrowRight' && Number.isFinite(v.duration)) seekCinemaTo(v.currentTime+settings.seekStep);
    else if (ev.key === 'ArrowLeft' && Number.isFinite(v.duration)) seekCinemaTo(v.currentTime-settings.seekStep);
  }
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); $('#searchInput').focus(); }
});
$$('.segment-switch button').forEach(btn => btn.addEventListener('click', () => {
  $$('.segment-switch button').forEach(b => b.classList.toggle('active', b === btn));
  const kind = btn.dataset.kind;
  $('#profileKind').value = kind;
  $('#xtreamFields').classList.toggle('hidden', kind === 'm3u');
  $('#m3uGuideField').classList.toggle('hidden', kind !== 'm3u');
  $('#providerUrlLabel').textContent = kind === 'm3u' ? 'رابط قائمة M3U الكامل' : 'رابط السيرفر';
  $('#profileUrl').placeholder = kind === 'm3u' ? 'https://example.com/playlist.m3u?token=...' : 'http://example.com:8080';
  $('#profileUser').required = $('#profilePassword').required = kind === 'xtream';
}));
$('#profileUser').required = $('#profilePassword').required = true;
document.addEventListener('error',ev=>{
  const image=ev.target;if(image?.tagName!=='IMG')return;
  const hero=!image.closest('.up-next')&&image.closest('.library-feature');
  if(hero){hero.classList.remove('has-cover');hero.classList.add('no-cover');hero.querySelectorAll('.feature-atmosphere,.feature-image').forEach(el=>el.remove());return;}
  if(image.closest('.dl-poster'))brokenArt.add(image.src);
  if(image.closest('.nova-cinema-poster')){image.parentElement.innerHTML=icon(app.currentDetail?.type==='series'?'series':'film');return;}
  image.remove();
},true);
document.addEventListener('input',ev=>{
});
document.addEventListener('change', ev => {
  if (ev.target.matches('[data-extract-item]')) {
    const key=ev.target.dataset.extractItem;
    if(ev.target.checked) {
      const candidate=extractCandidateLookup.get(key);
      if(candidate) saveExtractQueue(addSelection(extractQueue,candidate));
    } else saveExtractQueue(removeSelection(extractQueue,key));
    return;
  }
  if (ev.target.matches('[data-extract-profile]')) {
    if(ev.target.checked)extractProfiles.add(ev.target.dataset.extractProfile);
    else extractProfiles.delete(ev.target.dataset.extractProfile);
    clearExtractResults();
    $('#playlistSelection')?.classList.add('hidden');
    updatePlaylistCategories();return;
  }
  if(ev.target.id==='episodeSeasonFilter' && episodeEditor){episodeEditor.season=ev.target.value;renderEpisodeEditor();return;}
  if(ev.target.matches('[data-episode-pick]') && episodeEditor){
    const id=ev.target.dataset.episodePick;
    if(ev.target.checked){if(!episodeEditor.order.includes(id))episodeEditor.order.push(id);}
    else episodeEditor.order=episodeEditor.order.filter(x=>x!==id);
    renderEpisodeEditor();return;
  }
  if(ev.target.id==='playlistProjectSelect'){
    activePlaylistProjectId=ev.target.value;
    localStorage.setItem('nova.playlist.activeProject',activePlaylistProjectId);
    const project=playlistProjects.find(p=>p.id===activePlaylistProjectId);
    $('#playlistProjectName').value=project?.name||'';
    return;
  }
  if (ev.target.id === 'extractSort') {
    if(ev.target.value!=='manual'){const mode=ev.target.value;saveExtractQueue(sortSelection(extractQueue,mode));ev.target.value=mode;}
    return;
  }
  if (ev.target.id === 'extractType') {clearExtractResults();$('#playlistSelection')?.classList.add('hidden');updatePlaylistCategories();return;}
  if (ev.target.id === 'seasonSelect') { const season=String(ev.target.value);if(season.startsWith('related:')){const next=(app.relatedSeries||[]).find(row=>String(row.id)===season.slice(8));if(next)showDetails(next,'series');return;}app.activeSeason=season;app.currentDetail.episodeQuery='';app.currentDetail.episodeLimit=40;renderDetails(); }
  if (ev.target.id === 'downloadSpeed' || ev.target.id === 'downloadRetries') {
    const options={concurrent:downloadConcurrent,speedKBps:ev.target.id==='downloadSpeed'?Number(ev.target.value):downloadSpeed,maxRetries:ev.target.id==='downloadRetries'?Number(ev.target.value):downloadRetries};
    window.novaDesktop?.downloadsSettings(options).then(out=>{downloadConcurrent=out.concurrent;downloadSpeed=out.speedKBps;downloadRetries=out.maxRetries;renderDownloads();toast('تم حفظ إعدادات التنزيلات');}).catch(error=>toast(error.message,true));return;
  }
  if (ev.target.id === 'downloadConcurrency') { if(window.novaDesktop?.downloadsSettings) window.novaDesktop.downloadsSettings({concurrent:Number(ev.target.value),speedKBps:downloadSpeed,maxRetries:downloadRetries}).then(out=>{downloadConcurrent=out.concurrent;toast(`عدد التنزيلات المتزامنة: ${downloadConcurrent}`);renderDownloads();}).catch(error=>toast(error.message,true));return; }
  if (ev.target.id === 'sortQuick') { settings.sort = ev.target.value; persistSettings(); if(app.indexedPage)loadCatalog(app.view,app.category);else renderCatalog(); }
  if (ev.target.matches('[data-setting]')) {
    const k = ev.target.dataset.setting;
    if (!(k in DEFAULT_SETTINGS)) return;
    settings[k] = ev.target.type === 'checkbox' ? ev.target.checked :
      typeof DEFAULT_SETTINGS[k] === 'number' ? Number(ev.target.value) : ev.target.value;
    Object.assign(settings, normalizeSettings(settings));
    persistSettings(); renderSettings();
  }
});
document.addEventListener('change', ev=>{
  if(['libRating','libFrom','libTo'].includes(ev.target.id)){
    const next=readFilters({...unified.filters,rating:$('#libRating').value,from:$('#libFrom').value,to:$('#libTo').value});
    if(JSON.stringify(next)!==JSON.stringify(unified.filters)){unified.filters=next;searchUnifiedLibrary();}return;
  }
  if(ev.target.dataset.pick!==undefined){pickCard(Number(ev.target.dataset.pick),ev.target.checked);paintPicked();return;}
  if(ev.target.id==='unifiedCollapse'){unified.collapse=ev.target.checked;searchUnifiedLibrary();return;}
  const id=ev.target.dataset.unifiedProfile;
  if(id){if(ev.target.checked)unified.selectedProfiles.add(id);else unified.selectedProfiles.delete(id);searchUnifiedLibrary();}
});
document.addEventListener('click', async ev => {
  const node = ev.target.closest('[data-action]');
  if (node) {
    const { action, id, type } = node.dataset;
    if (action === 'profiles') return openProfiles();
    if(action.startsWith('lib-')){try{await libraryAction(action,node);}catch(err){toast(err.message,true);}return;}
    if(action==='library-reset'){
      unified.type='all';unified.collection='';unified.collapse=true;unified.filters=emptyFilters();
      unified.selectedProfiles=new Set(app.profiles.map(p=>p.id));app.search='';$('#searchInput').value='';
      return searchUnifiedLibrary();
    }
    if(action.startsWith('smart-'))return smartAction(action,node);

    if (action === 'unified-more') {await searchUnifiedLibrary(true);return;}
    if(action==='wrong-work'){matchWork();return;}
    if(action==='ratings-edit'||action==='ratings-cancel'){
      const editor=node.closest('[data-key-row]').querySelector('.key-editor');
      editor.hidden=action==='ratings-cancel';editor.querySelector('input').value='';
      if(!editor.hidden)editor.querySelector('input').focus();return;
    }
    if(action==='ratings-test')return testRatingKey(node);
    if(action==='ratings-remove'){
      const field=node.dataset.field;
      if(!['tmdbKey','omdbKey'].includes(field))return;
      const s=await request('/api/ratings/config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({remove:field})});
      updateRatingKeyRows(s,node.closest('[data-key-row]'));toast(label('تم حذف المفتاح المحدد'));return;
    }
    if(action==='cast-search'){const name=node.dataset.name;closeDetails(true);const field=$('#searchInput');field.value=name;field.focus();field.dispatchEvent(new Event('input',{bubbles:true}));return;}
    if(action==='family-source'){const row=app.currentDetail?.family?.[Number(node.dataset.work)];return openWorkSource(row);}
    if(action==='pick-manage')return manageTaste();
    if(action==='pick-hide'||action==='pick-restore'){
      const hidden=loadLocal(hiddenTaste(),[]),i=Number(node.dataset.index);
      if(action==='pick-hide'){
        const g=app.homeWorks[i];if(!g?.reason)return;
        hidden.push({key:pickKey(g),name:g.name});
      }else hidden.splice(i,1);
      try{localStorage.setItem(hiddenTaste(),JSON.stringify(hidden));}
      catch{return toast(followText('تعذر الحفظ','Could not save'),true);}
      $('#libraryPicker').close();renderHome();return;
    }
    if(action==='home-work'){const g=app.homeWorks?.[Number(node.dataset.work)];return openWorkSource(g?.sources[0],g);}
    if(action==='library-quality')return qualityCenter();
    if(action==='best-movie')return playBestMovie(node);
    if (action === 'unified-open') return openUnifiedResult(node.dataset.groupIndex,node.dataset.sourceIndex);
    if(action==='studio-import-open'){$('#studioImportStatus').textContent='';$('#studioImportDialog').showModal();return;}
    if(action==='studio-import-close'){$('#studioImportDialog').close();return;}
    if(action==='studio-download-selection'){await exportPlaylist(true);return;}
    if (action === 'download-refresh') { await refreshDownloads();return; }
    if (action === 'download-filter') { downloadFilter=node.dataset.filter||'all';renderDownloads();return; }
    if (action === 'download-bulk') {if(window.novaDesktop?.downloadsBulk){await window.novaDesktop.downloadsBulk(node.dataset.mode);await refreshDownloads();}return;}
    if (action === 'download-clear') {if(window.novaDesktop?.downloadsClear){await window.novaDesktop.downloadsClear();await refreshDownloads();toast('تم مسح المكتمل والملغي من السجل فقط');}return;}
    if(action==='home-work-play'){const g=app.homeWorks?.[Number(node.dataset.work)],row=g?.sources[0];if(!row||!app.profiles.some(p=>p.id===row.profile))return;selectSourceProfile(row.profile);showExpiry();app.playbackSources=matchingSources(g.sources,row);app.playbackSourceFailed=new Set();return playLibraryItem(row,g.type,true);}
    if(action==='card-play')return playLibraryItem(itemById(type,id),type,node.dataset.resume==='true');
    if (action === 'featured-open') {if(app.featured)return showDetails(app.featured.item,app.featured.type);return;}
    if (action === 'featured-play') {if(app.featured){const f=app.featured;return playLibraryItem(f.item,f.type,!!resumeRecord(f,app.progressMeta,app.seriesProgress));}return;}
    if (action === 'download-settings') {downloadOptionsOpen=!downloadOptionsOpen;renderDownloads();return;}
    if (action === 'download-expand') {const key=node.dataset.key;if(!openSeasons.delete(key))openSeasons.add(key);renderDownloads();document.querySelector('.dl-toggle[data-key="'+CSS.escape(key)+'"]')?.focus({preventScroll:true});return;}
    if (action === 'download-play') {try{await playDownload(node.dataset.downloadId);}catch(err){toast(err.message,true);}return;}
    if (action === 'download-tool') {
      if(downloadTool?.status==='checking')return;
      downloadTool={...downloadTool,status:'checking'};renderDownloads();
      try{downloadTool=await window.novaDesktop.ytdlp('check');}catch(err){downloadTool={...downloadTool,status:'error'};toast(err.message,true);}
      if(app.view==='downloads')renderDownloads();return;
    }
    if (action === 'download-control') {try {for(const id of node.dataset.downloadId.split(','))await window.novaDesktop.downloadAction(id,node.dataset.mode);await refreshDownloads();}catch(err){toast(err.message,true);}return;}
    if (action === 'download-show') {const t=localDownloads.get(node.dataset.downloadId);if(t?.filePath)await window.novaDesktop?.showDownload(t.filePath);return;}
    if (action === 'project-save'||action==='project-new'||action==='project-open'||action==='project-export'||action==='project-delete'||action==='project-import'){
      try{
        if(action==='project-save')savePlaylistProject();
        if(action==='project-new')savePlaylistProject(true);
        if(action==='project-open')openPlaylistProject();
        if(action==='project-export')downloadPlaylistProject();
        if(action==='project-import')$('#playlistProjectFile').click();
        if(action==='project-delete'){
          const project=playlistProjects.find(p=>p.id===activePlaylistProjectId);
          if(!project)throw new Error('اختار مشروعًا للحذف');
          if(confirm(`حذف مشروع «${project.name}» المحفوظ؟`)){
            writePlaylistProjects(removeProject(playlistProjects,project.id),'');
            $('#novaProjectStatus').textContent='تم حذف المشروع المحفوظ؛ القائمة الحالية لم تتغير.';
          }
        }
      }catch(err){toast(err.message,true);}
      return;
    }
    if (action === 'extract-select-all') {
      let rows=extractQueue;
      document.querySelectorAll('[data-extract-item]').forEach(n=>{const candidate=extractCandidateLookup.get(n.dataset.extractItem);if(candidate)rows=addSelection(rows,candidate);});
      saveExtractQueue(rows);return;
    }
    if (action === 'extract-clear-visible') {
      let rows=extractQueue;
      document.querySelectorAll('[data-extract-item]').forEach(n=>rows=removeSelection(rows,n.dataset.extractItem));
      saveExtractQueue(rows);return;
    }
    if (action === 'extract-clear-all') {if(extractQueue.length&&confirm('تفريغ كل العناصر المختارة من البلايليست؟'))saveExtractQueue([]);return;}
    if (action === 'extract-reset-order') {saveExtractQueue(sortSelection(extractQueue,'picked'));return;}
    if (action === 'extract-dedupe') {const unique=removeDuplicateNames(extractQueue);const removed=extractQueue.length-unique.length;saveExtractQueue(unique);toast(removed?`تم حذف ${removed} عنصر مكرر مع الاحتفاظ بالأول`:'لا توجد أسماء مكررة');return;}
    if (action === 'extract-episodes') {await openEpisodeEditor(node.dataset.key);return;}
    if (action === 'ep-cancel') {episodeEditor=null;renderEpisodeEditor();return;}
    if (action === 'ep-save') {if(!episodeEditor?.order.length)return toast('اختار حلقة واحدة على الأقل',true);
      const all=new Map(episodeEditor.all.map(x=>[x.id,x]));
      const order=episodeEditor.order.map(id=>all.get(id)).filter(Boolean);
      saveExtractQueue(setEpisodeOrder(extractQueue,episodeEditor.key,order));episodeEditor=null;renderEpisodeEditor();toast(`تم حفظ ترتيب ${order.length} حلقة`);return;}
    if (action === 'ep-reset') {if(episodeEditor){saveExtractQueue(setEpisodeOrder(extractQueue,episodeEditor.key,[],false));episodeEditor=null;renderEpisodeEditor();toast('تمت استعادة جميع حلقات المسلسل');}return;}
    if (['ep-all','ep-none','ep-season-all','ep-season-none','ep-up','ep-down'].includes(action)) {updateEpisodeDraft(action,node.dataset.id);return;}
    if (action === 'extract-edit') {extractEditKey=extractEditKey===node.dataset.key?'':node.dataset.key;renderExtractQueue();return;}
    if (action === 'extract-edit-cancel') {extractEditKey='';renderExtractQueue();return;}
    if (action === 'extract-edit-save') {
      const editor=[...document.querySelectorAll('[data-editor-key]')].find(x=>x.dataset.editorKey===node.dataset.key);
      if(!editor)return;
      saveExtractQueue(updateSelectionMetadata(extractQueue,node.dataset.key,{
        alias:editor.querySelector('.playlist-alias-input')?.value||'',
        group:editor.querySelector('.playlist-group-input')?.value||''
      }));extractEditKey='';renderExtractQueue();toast('تم حفظ الاسم والمجموعة في قائمة التصدير');return;
    }
    if (action === 'extract-up') {saveExtractQueue(shiftSelection(extractQueue,node.dataset.key,-1));return;}
    if (action === 'extract-down') {saveExtractQueue(shiftSelection(extractQueue,node.dataset.key,1));return;}
    if (action === 'extract-remove') {saveExtractQueue(removeSelection(extractQueue,node.dataset.key));return;}
    if (action === 'extract-more') {extractCandidateCount+=150;renderExtractCandidates();return;}
    if (action === 'playlist-preview') {await previewExtractCandidates();return;}
    if (action === 'playlist-export') {await exportPlaylist();return;}
    if (action === 'ratings-save'){
      const row=node.closest('[data-key-row]'), input=row.querySelector('input');
      if(!input.value.trim()){input.focus();return;}
      try{
        const status=await request('/api/ratings/config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({[row.dataset.keyRow]:input.value.trim()})});
        updateRatingKeyRows(status,row);toast(label('تم تحديث المفتاح'));
      }catch(error){toast(error.message,true);}return;
    }
    if (action === 'settings-reset') { if (confirm('إعادة ضبط إعدادات واجهة Infinity فقط؟')) { Object.assign(settings, DEFAULT_SETTINGS); persistSettings(); renderSettings(); toast('تمت استعادة الإعدادات'); } return; }
    if (action === 'history-clear') { if (confirm('هل تريد حذف سجل المشاهدة المحلي؟')) { app.recent = []; persistPlaybackProgress(); toast('تم حذف سجل المشاهدة'); renderSettings(); } return; }
    if (action === 'progress-clear') { if (confirm('هل تريد حذف مواضع استكمال المشاهدة؟')) { app.progress = {}; app.progressMeta = {}; app.seriesProgress={};persistPlaybackProgress(); toast('تم حذف نقاط الاستكمال'); } return; }
    if (action === 'cache-clear') { try { await request('/api/catalog/index/clear',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}); resetCatalogMemory(); await clearCachedCatalog(); toast('تم مسح ذاكرة المكتبة والفهرس المحلي'); } catch(err){toast('تعذر مسح الفهرس: '+err.message,true);} return; }
    if (action === 'settings-export') return exportSettings();
    if (action === 'settings-import') return $('#settingsImport').click();
    if (action === 'go') { if (!$('#detailsModal').classList.contains('hidden')) closeDetails(); return setView(node.dataset.view); }
    if (action === 'favorite') { ev.stopPropagation(); const item = itemById(type, id); if (item) toggleFavorite(type, item); return; }
    if(action==='follow-refresh')return checkFollows(true);
    if(action==='follow-open'){
      const r=watching(node.dataset.series);
      if(r)return showDetails({name:r.name,id:r.id,logo:r.logo},'series');
      return;
    }
    if(action==='follow-toggle'||action==='follow-auto'){
      const {item,type}=app.currentDetail||{};
      if(type!=='series')return;
      const r=watching(item.id);
      if(action==='follow-auto'){
        if(!r)return;
        saveFollow(app.activeProfile,item.id,{...r,auto:!r.auto});
        if(!r.auto)toast(followText('مجلد التنزيلات','Downloads')+' / Infinity Studio / Episodes');
      }else{
        saveFollow(app.activeProfile,item.id,r?null:{...reconcile(null,app.currentInfo.episodes).record,id:String(item.id),name:item.name,logo:item.logo,token:crypto.randomUUID(),auto:false});
      }
      renderDetails();return;
    }
    if (action === 'favorite-detail') { const { item, type } = app.currentDetail || {}; if (item) { toggleFavorite(type, item); renderDetails(); } return; }
    if (action === 'resume-series') {
      const {item,type}=app.currentDetail||{}; if(!item||type!=='series')return;
      const resume=app.seriesProgress[`${app.activeProfile}:${item.id}`];
      const epis=flattenEpisodes(app.currentInfo?.episodes||{});
      const ep=epis.find(x=>String(x.id)===String(resume?.episodeId));
      if(!ep)return toast('الحلقة المحفوظة غير متاحة في هذا الاشتراك',true);
      return play(item,'series',ep.id,ep.container_extension||resume.ext||'mp4',{resumeAt:resume.position,explicitResume:true});
    }
    if (action === 'play-detail') {
      const { item, type } = app.currentDetail || {};
      if (!item) return;
      if (type === 'series' && profile()?.kind === 'm3u') return playLibraryItem(item,type,node.dataset.resume==='true');
      if (type === 'series') {
        const episodes = app.currentInfo?.episodes || {};
        const season = app.activeSeason || Object.keys(episodes)[0];
        const first = episodes[season]?.[0];
        if (!first) return toast('الحلقات غير متاحة في بيانات مزود الخدمة', true);
        return play(item, 'series', first.id, first.container_extension || 'mp4');
      }
      const ext = app.currentInfo?.movie_data?.container_extension || item.extension;
      return play(item,type,item.id,ext,{resumeAt:node.dataset.resume==='true'?app.progressMeta[keyFor(type,item.id)]?.position:0,explicitResume:node.dataset.resume==='true'});
    }
    if (action === 'quick-playlist-all' || action === 'quick-playlist-season') {
      const clicked=node;
      clicked.disabled=true;
      try {await downloadQuickPlaylist(action==='quick-playlist-season'?'season':'all');}
      catch(err){toast(err.message,true);}
      finally {if(clicked.isConnected)clicked.disabled=false;}
      return;
    }
    if (action === 'story-more' || action === 'cast-all') {const d=app.currentDetail;if(d){if(action==='cast-all')d.castAll=true;else d.expanded=!d.expanded;renderDetails();if(action==='cast-all')$('#detailsContent .cast-chips')?.scrollIntoView({block:'center',behavior:stillScreen()?'instant':'smooth'});}return;}
    if (action === 'download-detail') { const d = app.currentDetail; if (d) try { await downloadOne(d.type, d.item.id, app.currentInfo?.movie_data?.container_extension || d.item.extension, d.item.name); } catch (err) { toast(err.message, true); } return; }
    if (action === 'download-episode') { try { await downloadOne('series', id, node.dataset.ext, node.dataset.name); } catch (err) { toast(err.message, true); } return; }
    if (action === 'download-season' || action === 'download-all') { try { await downloadSeason(action === 'download-all'); } catch (err) { toast(err.message, true); } return; }
    if(action==='episode-more'&&app.currentDetail){
      const start=app.currentDetail.episodeLimit;app.currentDetail.episodeLimit+=40;
      $('.episode-list').innerHTML=episodeListMarkup();
      $('.episode-list').querySelectorAll('[data-action="episode"]')[start]?.focus({preventScroll:true});return;
    }
    if (action === 'episode') { const { item } = app.currentDetail || {}; if (item) return play(item, 'series', id, node.dataset.ext); }
    if (action === 'related-series') { const next = (app.relatedSeries||[]).find(row => String(row.id) === String(id)); if (next) return showDetails(next, 'series'); }
    if(action==='category-slide'){slideCategories(Number(node.dataset.dir));return;}
    if(action==='category-more'){categoryLimit+=60;filterCategories();const items=$$('.catalog-pills [data-category]');items[Math.min(items.length-1,categoryLimit-59)]?.focus({preventScroll:true});return;}
    if (action === 'category') return loadCatalog(app.view, node.dataset.category);
    if (action === 'more') { if(app.indexedPage)return loadMoreIndexed(); app.limit += settings.pageSize; if (['favorites','recent'].includes(app.view)) showCollection(); else renderCatalog(); return; }
    if (action === 'refresh') { resetCatalogMemory(); await clearCachedCatalog(app.activeProfile); return loadCatalog(app.view,app.category,{refresh:true}); }
    if(action==='edit-profile'){profileFormMode(id);return;}
    if(action==='profile-edit-cancel'){profileFormMode();return;}
    if (action === 'delete-profile') return deleteProfile(id);
  }
  const nav = ev.target.closest('.nav-item[data-view]');
  if (nav) return setView(nav.dataset.view);
  const cardNode = ev.target.closest('.media-card');
  if (!cardNode) return;
  const type = cardNode.dataset.type;
  const item = itemById(type, cardNode.dataset.id);
  if (!item) return;
  if (type === 'live') play(item, type);
  else showDetails(item, type);
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Enter' && ev.target.classList.contains('media-card')) ev.target.click();

});

// NOVA Studio — configurable, offline-first user experience.
$('#interfaceLanguage').addEventListener('change',event=>{
  settings.language=event.target.value;
  persistSettings();
  setView(app.view);
});
$('#quickTheme').addEventListener('click',ev=>{const button=ev.target.closest('[data-theme-choice]');if(!button||button.dataset.themeChoice===settings.theme)return;settings.theme=button.dataset.themeChoice;persistSettings();if(app.view==='settings')renderSettings();});
function syncThemeSegments(){
  const words={ar:['نهاري','ليلي','فضائي','أيرون مان','ستارجيت','تبديل المظهر'],en:['Day','Night','Space','Iron Man','Stargate','Appearance'],fr:['Jour','Nuit','Espace','Iron Man','Stargate','Apparence'],it:['Giorno','Notte','Spazio','Iron Man','Stargate','Aspetto'],es:['Día','Noche','Espacio','Iron Man','Stargate','Apariencia']}[settings.language]||['Day','Night','Space','Iron Man','Stargate','Appearance'];
  $('#quickTheme').setAttribute('aria-label',words[5]);
  $$('#quickTheme [data-theme-choice]').forEach((button,i)=>{
    button.setAttribute('aria-pressed',String(button.dataset.themeChoice===settings.theme));
    button.setAttribute('aria-label',words[i]);button.title=words[i];button.querySelector('span').textContent=words[i];
  });
}
function persistSettings() { saveLocal('nova.studio.settings', settings); applySettings(); }
function tvLabel(){
  const words={
    ar:['وضع التلفزيون','الخروج من وضع التلفزيون'],en:['TV mode','Exit TV mode'],
    fr:['Mode TV','Quitter le mode TV'],es:['Modo TV','Salir del modo TV'],it:['Modalità TV','Esci dalla modalità TV']
  };
  return (words[settings.language]||words.en)[Number(settings.tvMode)];
}
function toggleTv(){
  settings.tvMode=!settings.tvMode;
  persistSettings();
  if(app.view==='settings')renderSettings();
  $('#tvModeButton').focus();
}
function tvNavigation(event){
  if(!settings.tvMode || event.ctrlKey || event.metaKey || event.altKey)return;
  if(!$('#playerModal').classList.contains('hidden') || document.querySelector('dialog[open]'))return;
  const current=document.activeElement;
  if(current.matches('input,textarea,select,[contenteditable=true]'))return;
  const modal=document.querySelector('#detailsModal:not(.hidden), #profileModal:not(.hidden)');
  if(['Escape','BrowserBack','Backspace'].includes(event.key)){
    if(modal || !$('#globalResults').hidden || document.querySelector(':popover-open'))return;
    event.preventDefault();event.stopImmediatePropagation();toggleTv();return;
  }
  if(event.key==='Enter' && current.matches('.media-card')){
    event.preventDefault();event.stopImmediatePropagation();current.click();return;
  }
  const axis={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
  if(!axis)return;
  const root=modal||document.querySelector('.app-shell');
  const origin=current.getBoundingClientRect();
  const [dx,dy]=axis;
  let best=null,lowest=Infinity;
  for(const el of root.querySelectorAll('button:enabled,a[href],input:enabled,select:enabled,[tabindex="0"]')){
    if(el===current || el.closest('[inert],[hidden],.hidden') || el.matches('.nova-home-shelf') || !el.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
    if(el.closest('.media-card') && !el.matches('.media-card'))continue;
    const rect=el.getBoundingClientRect();
    if(!rect.width || !rect.height)continue;
    if(!root.contains(current)){best=el;break;}
    const x=rect.left+rect.width/2-origin.left-origin.width/2;
    const y=rect.top+rect.height/2-origin.top-origin.height/2;
    const forward=x*dx+y*dy;
    if(forward<2)continue;
    const distance=forward+Math.abs(x*dy-y*dx)*3;
    if(distance<lowest){best=el;lowest=distance;}
  }
  if(best){
    event.preventDefault();event.stopImmediatePropagation();
    best.focus({preventScroll:true});
    best.scrollIntoView({block:'nearest',inline:'nearest'});
  }
}
document.addEventListener('keydown',tvNavigation,true);
function applySettings() {
  document.documentElement.dataset.tv=String(settings.tvMode);
  let tvButton=$('#tvModeButton');
  if(!tvButton){
    tvButton=document.createElement('button');
    tvButton.id='tvModeButton';
    tvButton.type='button';
    tvButton.className='btn btn-ghost';
    tvButton.onclick=toggleTv;
    $('#quickTheme').after(tvButton);
  }
  tvButton.title=tvLabel();
  tvButton.setAttribute('aria-label',tvLabel());
  tvButton.setAttribute('aria-pressed',String(settings.tvMode));
  tvButton.innerHTML=icon('tv')+(settings.tvMode?'<span>'+e(tvLabel())+'</span>':'');
  $('#interfaceLanguage').value=settings.language;
  // The space, workshop and temple themes are the night one in another light: everything made for the night holds there too.
  const world={space:'grid',stark:'stark',stargate:'gate'}[settings.theme];document.documentElement.dataset.theme = world?'midnight':settings.theme;
  if(world)document.documentElement.dataset.world=world;else delete document.documentElement.dataset.world;
  delete document.documentElement.dataset.accent;
  document.documentElement.dataset.density = settings.density;
  document.documentElement.dataset.poster = settings.posterSize;
  document.documentElement.dataset.homePreview = settings.cardPreview ? 'on' : 'off';
  document.documentElement.dataset.motion = settings.animations ? 'on' : 'off';
  document.documentElement.dataset.images=settings.images?'on':'off';
  $('#playerModal').dir=LANG_DIR[settings.language]||'rtl';
  $('.watch-header').dir=$('#playerModal').dir;
  document.documentElement.dataset.hero = (settings.showHero || !profile()) ? 'on' : 'off';
  document.documentElement.dataset.categories = settings.showCategories ? 'on' : 'off';
  document.documentElement.dataset.liveposters = settings.posterShape;
  document.documentElement.dataset.hints = settings.playerTips ? 'on' : 'off';
  document.documentElement.style.setProperty('--video-fit', settings.playerFit);
  if (window.novaDesktop?.setAlwaysOnTop) window.novaDesktop.setAlwaysOnTop(settings.alwaysOnTop).catch(() => {});
  document.documentElement.style.setProperty('--subtitle-scale', settings.subtitleSize + '%');
  applyLanguageChrome();
  syncThemeSegments();showExpiry();

}
const deleteConfirmation=['confirmDelete','التأكيد قبل حذف أي اشتراك','toggle',''];
const SETTINGS_GROUPS = [
  { title: 'المظهر وتجربة التصفح', icon: 'sparkles', description: 'تحكم في الألوان وحجم البوسترات وطريقة العرض.', fields: [
    ['theme','المظهر العام','select',[['midnight','Infinity Night — ليلي غامق'],['light','Infinity Day — نهاري فاتح'],['space','Infinity Grid — فضائي'],['stark','نظام جارفيس — أيرون مان'],['stargate','ستارجيت — المعبد المصري']]],
    ['language','لغة الواجهة','select',[['ar','العربية'],['en','English'],['fr','Français'],['it','Italiano'],['es','Español']]],
    ['density','كثافة العرض','select',[['comfortable','مريح'],['compact','مضغوط'],['spacious','واسع']]],
    ['posterSize','حجم البوسترات','select',[['small','صغير'],['medium','متوسط'],['large','كبير']]],
    ['images','تحميل صور البوسترات','toggle','تعطيلها يوفر بيانات ويسرّع تصفح القوائم الضخمة'],
    ['animations','الانتقالات والحركة','toggle','تقليلها قد يحسّن الأداء على الأجهزة القديمة'],
    ['showBadges','إظهار شارات LIVE / MOVIE','toggle',''],
    ['motionPreview','معاينة صامتة من مشهد داخل العمل','toggle','بتستخدم اتصال من اشتراكك، وبتقف لوحدها أثناء المشاهدة أو التنزيل'],
    ['personalPicks','ترشيحات من سجل المشاهدة والمفضلة','toggle',''],
    ['tvMode','وضع التلفزيون','toggle','التنقل بالأسهم والاختيار بزر Enter والخروج بزر Esc'],
    ['cardPreview','معاينة الكروت عند الوقوف عليها','toggle',''],
    ['showHero','إظهار بانر الترحيب الكبير','toggle',''],
    ['posterShape','شكل بوستر القنوات','select',[['portrait','طولي'],['square','مربع']]]
  ] },
  { title: 'المكتبة والأداء', icon: 'activity', description: 'التحكم في عدد النتائج والتخزين المؤقت والترتيب.', fields: [
    ['sort','الترتيب الافتراضي','select',[['default','ترتيب مزود الخدمة'],['name-asc','الاسم أ ← ي'],['name-desc','الاسم ي ← أ'],['newest','الأحدث أولًا'],['oldest','الأقدم أولًا'],['rating','الأعلى تقييمًا']]],
    ['pageSize','عدد العناصر في الصفحة','select',[[24,'24 — اقتصادي'],[36,'36 — سريع'],[60,'60 — متوازن'],[96,'96 — موسّع'],[120,'120 — أقصى عدد']]],
    ['catalogCacheMinutes','صلاحية بيانات المكتبة','select',[[1,'دقيقة'],[5,'5 دقائق'],[10,'10 دقائق'],[20,'20 دقيقة'],[30,'30 دقيقة']]],
    ['favoriteFirst','إظهار المفضلة أولًا في القوائم','toggle',''],
    ['showCategories','عرض شريط التصنيفات','toggle','']
  ] },
  { title: 'الفيديو والتشغيل', icon: 'play', description: 'خيارات حقيقية للتحكم في المشاهدة ومخزون الفيديو.', fields: [
    ['autoplay','بدء تشغيل الفيديو تلقائيًا','toggle',''],
    ['autoNext','تشغيل العنصر التالي تلقائيًا','toggle',''],
    ['resume','استكمال المشاهدة من آخر نقطة','toggle','للأفلام والحلقات المسجلة فقط'],
    ['speed','السرعة الافتراضية','select',[[0.5,'0.5×'],[0.75,'0.75×'],[1,'1×'],[1.25,'1.25×'],[1.5,'1.5×'],[1.75,'1.75×'],[2,'2×']]],
    ['volume','الصوت الافتراضي','select',[[0,'صامت'],[25,'25%'],[50,'50%'],[75,'75%'],[85,'85%'],[100,'100%']]],
    ['seekStep','مدة التقديم أو التأخير','select',[[5,'5 ثوانٍ'],[10,'10 ثوانٍ'],[15,'15 ثانية'],[30,'30 ثانية'],[60,'دقيقة']]],
    ['hlsQuality','الجودة الافتراضية للبث HLS','select',[['auto','تلقائي — تكيف مع سرعة الإنترنت'],['highest','أعلى جودة متاحة'],['lowest','توفير بيانات — أقل جودة'],['720','حتى 720p'],['1080','حتى 1080p']]],
    ['buffer','التخزين المؤقت HLS','select',[['fast','سريع — ذاكرة أقل'],['balanced','متوازن — موصى به'],['stable','ثابت — تخزين أكبر']]],
    ['stats','عرض معلومات البث عند التشغيل','toggle','الدقة ومعدل السرعة وحالة التخزين'],
    ['subtitleSize','حجم الترجمة','select',[[75,'75%'],[100,'100%'],[125,'125%'],[150,'150%'],[200,'200%']]],
    ['playerFit','ملاءمة الفيديو للشاشة','select',[['contain','كامل الإطار بدون قص'],['cover','ملء الإطار مع قص الأطراف'],['fill','تمديد الصورة']]],
    ['pauseOnBlur','إيقاف الفيديو عند تصغير النافذة','toggle',''],
    ['playerTips','إظهار تعليمات الاختصارات أسفل المشغل','toggle',''],
    ['alwaysOnTop','إبقاء نافذة Infinity فوق البرامج الأخرى','toggle','Windows EXE فقط']
  ] }
];
function sortOptions(selected) {
  return SETTINGS_GROUPS[1].fields[0][3].map(([v,label]) => `<option value="${e(v)}" ${v === selected ? 'selected' : ''}>${e(label)}</option>`).join('');
}
function updateRatingKeyRows(status,changed){
  for(const row of document.querySelectorAll('[data-key-row]')){
    const active=row.dataset.keyRow==='tmdbKey'?status.tmdbConfigured:status.omdbConfigured;
    row.querySelector('[data-key-status]').textContent=label(active?'مفعّل':'غير مفعّل');
    row.querySelector('[data-action="ratings-edit"]').textContent=label(active?'تعديل':'إضافة');
    row.querySelector('[data-action="ratings-remove"]').hidden=!active;
    row.querySelector('[data-action="ratings-test"]').hidden=!active;row.classList.toggle('is-on',Boolean(active));
    if(row===changed){row.querySelector('.key-editor').hidden=true;row.querySelector('input').value='';row.querySelector('.key-result').textContent='';}
  }
  if(changed)readKeyFacts();
}
/** The end of each key, how much of the library it serves, and use only where it is really known. */
async function readKeyFacts(){
  const d=await request('/api/ratings/keys').catch(()=>null);if(!d)return;
  for(const row of document.querySelectorAll('[data-key-row]')){
    const tmdb=row.dataset.keyRow==='tmdbKey',x=tmdb?d.tmdb:d.omdb,on=tmdb?d.tmdbConfigured:d.omdbConfigured;
    row.querySelector('[data-key-end]').textContent=x.end?'•••• '+x.end:on?'••••':'—';
    row.querySelector('[data-key-coverage]').textContent=d.total?number(Math.floor(x.coverage*100))+'%':'—';
    row.querySelector('[data-key-usage]').textContent=label(tmdb?'الخدمة مش بتعلن رصيد متبقي':'{n} طلب. الخدمة مش بتعلن المتبقي.').replace('{n}',number(x.today||0));
  }
}
async function testRatingKey(node){
  const row=node.closest('[data-key-row]'),out=row.querySelector('.key-result');node.disabled=true;out.className='key-result';out.textContent=label('بيختبر المفتاح…');
  const said={invalid:'المفتاح غلط أو اتلغى.',limit:'المفتاح سليم بس حصته خلصت دلوقتي.',offline:'مفيش اتصال بالخدمة. جرّب تاني.',service:'الخدمة ردّت بخطأ. جرّب بعدين.',missing:'مفيش مفتاح محفوظ.'};
  try{const r=await request('/api/ratings/test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({service:row.dataset.keyRow==='tmdbKey'?'tmdb':'omdb'})});out.classList.add(r.ok?'is-good':'is-bad');out.textContent=label(r.ok?'المفتاح شغال.':said[r.reason]||said.service);}
  catch(err){out.classList.add('is-bad');out.textContent=err.message;}
  finally{node.disabled=false;readKeyFacts();}
}
function renderSettings() {
  const field = ([key,title,kind,opts]) => `<label class="setting-row"><span class="setting-copy"><strong>${e(label(title))}</strong>${kind === 'toggle' && opts ? `<small>${e(label(opts))}</small>` : ''}</span>${kind === 'toggle' ?
    `<input class="studio-switch" type="checkbox" data-setting="${key}" ${settings[key] ? 'checked' : ''}>` :
    `<select class="studio-select" data-setting="${key}">${opts.map(([v,text]) => `<option value="${e(v)}" ${String(settings[key]) === String(v) ? 'selected' : ''}>${e(label(text))}</option>`).join('')}</select>`}</label>`;
  $('#mainView').innerHTML = `<div class="studio-heading"><div><h1>مركز التحكم</h1><p>خصص المظهر، والمكتبة، وتجربة المشاهدة. الإعدادات محفوظة على الجهاز.</p></div><div class="settings-mark">${icon('sliders')}</div></div>
    <nav class="settings-jump" aria-label="أقسام مركز التحكم"></nav><div class="studio-groups">${SETTINGS_GROUPS.map(g => `<section class="studio-section"><div class="studio-section-head"><span class="studio-section-icon">${icon(g.icon)}</span><div><h2>${e(g.title)}</h2><p>${e(g.description)}</p></div></div><div class="settings-fields">${g.fields.map(field).join('')}</div></section>`).join('')}
    <section class="studio-section"><div class="studio-section-head"><span class="studio-section-icon">${icon('shield')}</span><div><h2>البيانات والخصوصية</h2><p>إدارة الإعدادات وبيانات المشاهدة المحلية — بدون تصدير كلمات مرور الاشتراكات.</p></div></div>${field(deleteConfirmation)}<div class="studio-tools">
      <button class="btn btn-secondary" data-action="settings-export">${icon('download')} تصدير الإعدادات</button><button class="btn btn-ghost" data-action="settings-import">استيراد الإعدادات</button><input type="file" id="settingsImport" accept="application/json,.json" class="hidden">
      <button class="btn btn-ghost" data-action="cache-clear">${icon('refresh')} مسح ذاكرة القوائم</button><button class="btn btn-ghost" data-action="history-clear">حذف سجل المشاهدة</button><button class="btn btn-ghost" data-action="progress-clear">مسح نقاط الاستكمال</button><button class="btn btn-ghost" data-action="settings-reset">استعادة الإعدادات</button></div></section>
    ${backups.section()}
    <section class="studio-section"><h2>ترتيب الرئيسية</h2><div id="homeLayout"></div></section>
    ${sports.section()}
    ${assistant.section()}
    <section class="studio-section" id="azureRatingsSettings"><div class="studio-section-head"><span class="studio-section-icon">★</span><div><h2>مدير مفاتيح التقييمات</h2><p>تظهر النبذة والتقييمات المتاحة تلقائيًا. إضافة مفاتيح TMDb وOMDb تتيح مصادر إضافية.</p></div></div><p id="coverageState" role="status"></p><button class="btn btn-secondary" data-action="ratings-coverage">تحديث حالة فحص المكتبة</button><button class="btn btn-secondary" data-action="ratings-bulk">تنزيل تقييمات IMDb للاستخدام الشخصي</button><div class="azure-ratings-form">${[['TMDb','tmdbKey','azureTmdbToken','https://www.themoviedb.org/settings/api','القصة والممثلين والتقييم والبوستر'],['OMDb','omdbKey','azureOmdbKey','https://www.omdbapi.com/apikey.aspx','تقييمات IMDb وRotten Tomatoes وMetacritic']].map(([name,key,id,link,about])=>`<div class="rating-key-row" data-key-row="${key}"><header><strong>${name}</strong><span data-key-status></span></header><p>${e(label(about))}</p><dl><div><dt>${e(label('المفتاح'))}</dt><dd data-key-end dir="ltr">—</dd></div><div><dt>${e(label(key==='tmdbKey'?'عناوين اتعرّف عليها':'عناوين ليها رقم IMDb'))}</dt><dd data-key-coverage>—</dd></div><div><dt>${e(label(key==='tmdbKey'?'الاستهلاك':'استهلاك اليوم من التطبيق'))}</dt><dd data-key-usage>—</dd></div></dl><p class="key-result" role="status"></p><div class="key-actions"><button class="btn btn-secondary" data-action="ratings-test" hidden>${e(label('اختبار المفتاح'))}</button><button class="btn btn-secondary" data-action="ratings-edit" data-field="${key}">إضافة أو تعديل</button><button class="btn btn-ghost" data-action="ratings-remove" data-field="${key}" hidden>حذف</button><a href="${link}" target="_blank" rel="noreferrer">${e(label('هات مفتاح'))}</a></div><div class="key-editor" hidden><label>${name}<input type="password" dir="ltr" autocomplete="new-password" id="${id}"></label><button class="btn btn-primary" data-action="ratings-save" data-field="${key}">حفظ</button><button class="btn btn-ghost" data-action="ratings-cancel">إلغاء</button></div></div>`).join('')}<span id="azureRatingsStatus" role="status"></span></div></section>
    <section class="studio-section" id="azureIndexing"><div class="studio-section-head"><span class="studio-section-icon">${icon('search')}</span><div><h2>${e(label('فهرسة المكتبة'))}</h2><p>${e(label('بتجيب القصة والممثلين والتقييم لكل عنوان في اشتراكاتك.'))}</p></div></div></section>
    <section class="studio-section azure-update-section" id="azureUpdates"><div class="studio-section-head"><span class="studio-section-icon">${icon('refresh')}</span><div><h2>التحديثات</h2><p>التطبيق بيتأكد إن كل نسخة جديدة موقّعة من صاحب التطبيق قبل ما يثبّتها.</p></div></div></section>
    <section class="studio-section"><div class="studio-section-head"><span class="studio-section-icon">${icon('keyboard')}</span><div><h2>اختصارات الكيبورد</h2></div></div><div class="shortcut-grid">${[['Ctrl + K','البحث'],['Ctrl + Space',smartText('كلّم المساعد','Talk to the assistant')],['Space','تشغيل / إيقاف'],['← / →','تقديم / تأخير'],['M','كتم الصوت'],['F','ملء الشاشة'],['P','صورة داخل صورة'],['Esc','إغلاق المشغل'],['PgUp / PgDn','القناة السابقة / التالية']].map(([k,v]) => `<div><kbd dir="ltr">${e(k)}</kbd><span>${e(v)}</span></div>`).join('')}</div></section></div>`;
  configureHome();assistant.mount();backups.mount();sports.mount($('#azureSports'));
  const nav=$('.settings-jump');
  for(const [i,section] of [...document.querySelectorAll('.studio-groups > section')].entries()){
    section.id ||= 'control-section-'+i;
    const button=document.createElement('button');
    button.type='button';button.textContent=section.querySelector('h2').textContent;
    button.onclick=()=>{section.scrollIntoView({block:'start'});section.querySelector('input,select,button')?.focus({preventScroll:true});};
    nav.append(button);
  }
  $('#settingsImport')?.addEventListener('change', importSettings);
  const coverage=()=>request('/api/ratings/coverage').then(x=>{const target=$('#coverageState');if(target)target.textContent=label('عناوين المكتبة')+' '+number(x.total)+' · '+label('تم فحص')+' '+number(x.checked)+' · '+label('بتقييم منشور')+' '+number(x.rated);});coverage().catch(()=>{});
  request('/api/ratings/config').then(s=>updateRatingKeyRows(s)).catch(()=>{});readKeyFacts();
}
function exportSettings() {
  saveTextFile(JSON.stringify({ application: 'Infinity Studio', version: 1, settings }, null, 2),
    'Infinity-Studio-Preferences.json','application/json');
  toast('تم تصدير التفضيلات بدون بيانات الاشتراكات');
}
async function importSettings(ev) {
  const file = ev.target.files?.[0];
  if (!file) return;
  if (file.size > 30000) return toast('ملف الإعدادات كبير جدًا', true);
  try {
    const parsed = JSON.parse(await file.text());
    if (!['Infinity Studio', 'Azure IPTV Studio', 'NOVA Studio'].includes(parsed.application) || parsed.version !== 1 || !parsed.settings) throw new Error('تنسيق الإعدادات غير معتمد');
    Object.assign(settings, normalizeSettings(parsed.settings));
    persistSettings(); renderSettings(); toast('تم استيراد الإعدادات بنجاح');
  } catch (err) { toast(err.message || 'ملف غير صالح', true); }
}
let miniMode=false,pipReturnGuard=0;
function miniState(on,closing=false){
  const modal=$('#playerModal');if(on&&!cinemaOpen())return;
  miniMode=Boolean(on);document.body.classList.toggle('mini-playback',miniMode);
  modal.setAttribute('aria-modal',String(!miniMode));modal.setAttribute('role',miniMode?'region':'dialog');
  if(on){
    if(!$('#detailsModal').classList.contains('hidden'))closeDetails();
    setAzureDrawer(false);
    for(const panel of modal.querySelectorAll(':popover-open'))panel.hidePopover();
    $('#restoreMini').focus({preventScroll:true});
  }else if(!closing&&cinemaOpen()){
    pipReturnGuard=performance.now()+600;modal.focus({preventScroll:true});revealWatchHeader();
  }
  syncWindowFocus();document.body.classList.toggle('no-scroll',$('.app-shell').inert);
}
$('#restoreMini').addEventListener('click',()=>miniState(false));
$('#miniClose').addEventListener('click',()=>closePlayer());
$('#miniPause').addEventListener('click',()=>toggleCinemaPlay());
for(const event of ['play','pause','playing','ended'])$('#video').addEventListener(event,()=>{
  $('#playerModal').classList.toggle('cinema-playing',cinemaPlaying());
  $('#miniPause').textContent=$('#video').paused?'▶':'❚❚';$('#miniPause').ariaLabel=label($('#video').paused?'تشغيل':'إيقاف مؤقت');
});
async function togglePip(){
  if(!cinemaOpen())return;
  if(!miniMode&&(document.fullscreenElement||novaFullscreenActive))await exitCinemaFullscreen().catch(()=>{});
  miniState(!miniMode);
}
let localCaption=null;
let captionChoice='off';
function clearLocalSubtitle(){
  const video=$('#video');
  for(const track of video.querySelectorAll('track[data-nova-local]')){if(track.track)track.track.mode='disabled';track.remove();}
  if(app.subtitleBlob)URL.revokeObjectURL(app.subtitleBlob);
  app.subtitleBlob=null;localCaption=null;captionChoice='off';localWords='';
}
function refreshCaptions(tracks=app.hls?.subtitleTracks||[]){
  const select=$('#novaCaptionSelect');
  const video=$('#video');
  const options=[['off','بدون ترجمة']];
  if(localCaption)options.push(['local',localCaption.label]);
  if(app.hls){
    tracks.forEach((track,index)=>options.push(['hls-'+index,track.name||track.lang||'مسار '+(index+1)]));
  }else{
    Array.from(video.textTracks||[]).forEach((track,index)=>{
      if(track!==localCaption?.track && ['captions','subtitles'].includes(track.kind))options.push(['track-'+index,track.label||track.language||'مسار '+(index+1)]);
    });
  }
  select.replaceChildren(...options.map(([id,label])=>new Option(label,id)));
  if(!options.some(([id])=>id===captionChoice))captionChoice='off';
  select.value=captionChoice;
}
function applyCaptionChoice(value){
  captionChoice=value;
  const video=$('#video');
  if(app.hls){
    const index=value.startsWith('hls-')?Number(value.slice(4)):-1;
    app.hls.subtitleTrack=index;
    app.hls.subtitleDisplay=index>=0;
  }else{
    Array.from(video.textTracks||[]).forEach((track,index)=>{
      if(track!==localCaption?.track && ['captions','subtitles'].includes(track.kind))track.mode=value==='track-'+index?'showing':'disabled';
    });
  }
  if(localCaption?.track)localCaption.track.mode=value==='local'?'showing':'disabled';
  $('#novaCaptionSelect').value=value;
}
async function selectSubtitle() {
  const selected=app.currentPlayback;
  if(!selected)return;
  if(window.novaDesktop?.chooseSubtitle){
    const result=await window.novaDesktop.chooseSubtitle(app.nativeActive?selected.playbackId:null);
    if(!result || selected!==app.currentPlayback)return;
    if(result.native){if(app.nativeActive)toast('تم تشغيل الترجمة: '+result.name);return;}
    if(!app.nativeActive)loadSubtitle(result.name,result.text);
    return;
  }
  const input=document.createElement('input');
  input.type='file';input.accept='.srt,.vtt,text/vtt';
  input.addEventListener('change',async()=>{
    const file=input.files?.[0];if(!file)return;
    if(file.size>2_000_000)return toast('الحد الأقصى لحجم ملف الترجمة 2MB',true);
    try{const text=await file.text();if(app.currentPlayback===selected)loadSubtitle(file.name,text);}
    catch{toast('تعذر قراءة ملف الترجمة',true);}
  });
  input.click();
}
let localWords='';
function loadSubtitle(name,text){
  if(!/\.(?:srt|vtt)$/i.test(name) || !String(text||'').trim())return toast('اختر ملف SRT أو VTT صالحًا',true);
  clearLocalSubtitle();
  const track=document.createElement('track');
  track.kind='subtitles';track.label=name;track.srclang='und';track.dataset.novaLocal='1';
  const lang=name.match(/[._-](ar|en|fr|es|it|de|tr|ur|hi|ja|ko|zh)(?=[._-](?:srt|vtt)$)/i);
  if(lang)track.srclang=lang[1].toLowerCase();
  localWords=srtToVtt(text);
  app.subtitleBlob=URL.createObjectURL(new Blob([localWords],{type:'text/vtt'}));
  localCaption=track;
  track.addEventListener('load',()=>{
    if(localCaption!==track)return;
    if(!track.track?.cues?.length){clearLocalSubtitle();refreshCaptions();toast('الملف لا يحتوي على سطور ترجمة قابلة للعرض',true);return;}
    track.track.mode=captionChoice==='local'?'showing':'disabled';
    toast('تم تحميل الترجمة: '+name);
  },{once:true});
  track.addEventListener('error',()=>{if(localCaption===track){clearLocalSubtitle();refreshCaptions();toast('تعذر قراءة ملف الترجمة',true);}},{once:true});
  track.src=app.subtitleBlob;
  $('#video').appendChild(track);refreshCaptions();applyCaptionChoice('local');
}
$('#video').textTracks?.addEventListener?.('addtrack',()=>{if(!app.hls)refreshCaptions();});
function playbackMetrics(){
  const v=$('#video'),native=app.nativeActive?app.nativeState:null;
  if(app.nativeActive)return {engine:'MPV',width:native?.width,height:native?.height,buffer:native?.buffer,dropped:native?.dropped,speed:native?.speed,position:native?.position,duration:native?.duration};
  return {engine:app.hls?'HLS.js':'HTML5',width:v.videoWidth,height:v.videoHeight,buffer:currentBuffer(v.buffered,v.currentTime),dropped:v.getVideoPlaybackQuality?.().droppedVideoFrames,speed:v.playbackRate,position:v.currentTime,duration:v.duration};
}
function recordPlayerIssue(kind,details='') {
  playerIssueEvents.push(diagnosticEvent(kind,details));
  if(playerIssueEvents.length>20)playerIssueEvents=playerIssueEvents.slice(-20);
}
function playerDiagnosticText() {
  const m=playbackMetrics();
  const p=app.currentPlayback;
  const timing=p?`\nPlayback start (ms): ${p.firstPlaybackMs==null?'unavailable':Math.round(p.firstPlaybackMs)}\nBuffering events: ${p.stallCount}\nBuffering time (ms): ${Math.round(p.stallMs+(p.stallAt==null?0:performance.now()-p.stallAt))}`:'';
  const liveInfo=p?.network?.ratio?'\nLast segment load / duration: '+p.network.ratio.toFixed(2)+'x · slow segments: '+p.network.slow+(app.hls?' · target buffer: '+app.hls.config.maxBufferLength+'s':' · FFmpeg'):'';
  return buildDiagnosticReport({...m,resolution:m.width&&m.height?`${m.width}x${m.height}`:'',events:playerIssueEvents})+timing+liveInfo+(p?.rateReason?'\nPrevious rate reduced at '+p.rateReason.toFixed(2)+'x':'');
}
$('#copyPlayerDiagnostic').addEventListener('click', async()=>{
  try {await navigator.clipboard.writeText(playerDiagnosticText());toast('تم نسخ تقرير التشخيص بدون روابط البث أو بيانات الاشتراك');}
  catch {toast('تعذر النسخ؛ اسمح بالوصول إلى الحافظة من إعدادات التطبيق',true);}
});
function updateStats() {
  const m=playbackMetrics(),number=(value,suffix='')=>Number.isFinite(value)?Math.round(value)+suffix:'غير متاح';
  const quality=m.width&&m.height?`${m.width} × ${m.height}`:'غير متاح';
  $('#playerStats').textContent=`${m.engine}  ·  ${quality}  ·  المخزون ${number(m.buffer,' ث')}  ·  السرعة ${m.speed??'—'}×  ·  الإطارات المفقودة ${number(m.dropped)}  ·  ${prettyTime(m.position)} / ${prettyTime(m.duration)}`;
}
$('#speedSelect').addEventListener('change', ev => { const n=Number(ev.target.value);if(app.nativeActive)nativeAction('speed',n);else $('#video').playbackRate=n; settings.speed=n;$('#cinemaSpeed').value=String(n);persistSettings(); });
$('#volumeSlider').addEventListener('input', ev => setCinemaVolume(ev.target.value));
$('#pipBtn').addEventListener('click', togglePip);
$('#subtitleBtn').addEventListener('click', () => selectSubtitle().catch(err => toast(err.message, true)));
$('#statsBtn').addEventListener('click', () => { $('#playerStats').classList.toggle('hidden'); updateStats(); });
async function pauseActivePlayer(){
  if(!app.currentPlayback)return false;
  if(app.currentPlayback.casting)return false;
  if(app.nativeActive)return nativeAction('pause');
  const selected=app.currentPlayback;
  if(app.nativeSwitchPending || !selected.playbackReady){
    selected.pauseWhenReady=true;
    $('#video').autoplay=false;
    if(app.nativeSwitchPending)return false;
  }
  $('#video').pause();
  return true;
}
$('#sleepSelect').addEventListener('change',ev=>{
  clearTimeout(app.sleepTimer);app.sleepTimer=null;
  const mins=Number(ev.target.value);
  if(!mins)return;
  app.sleepTimer=setTimeout(async()=>{
    app.sleepTimer=null;$('#sleepSelect').value='0';
    if(app.currentPlayback && app.nativeSwitchPending)app.currentPlayback.sleepPending=true;
    if(await pauseActivePlayer())toast('انتهى مؤقت النوم وتم إيقاف المشاهدة');
  },mins*60000);
  toast('مؤقت النوم: '+mins+' دقيقة');
});
function finishPlayback(p,knownDuration){
  if(!p || p!==app.currentPlayback || p.finished)return;
  recordStall(p,false);p.finished=true;
  if(p.type!=='live'){
    const key=watchKey(p.profile||app.activeProfile,p.type,p.id);
    const duration=Number(knownDuration)||p.lastNativeDuration||Number(app.progressMeta[key]?.duration)||0;
    app.progress[key]=0;
    if(duration>0){
      app.progressMeta[key]={position:duration,duration,updated:Date.now(),completed:true};
      if(p.sharedKey){app.progress[p.sharedKey]=0;app.progressMeta[p.sharedKey]={...app.progressMeta[key]};}
      if(p.type==='series')saveSeriesPlaybackState(p,duration,duration,{completed:true});
    }
    persistPlaybackProgress(checkpointChanges(p));
  }
  clearPlaybackNotice();
  if(settings.autoNext && !p.dismissNextUp && playCinemaQueueOffset(1))return;
  if(settings.autoNext && !queueEdited && !p.explicitQueue && !p.dismissNextUp && p.nextEpisode){play(p.item,'series',p.nextEpisode.id,p.nextEpisode.container_extension||'mp4',{episodeEntries:p.episodeEntries});return;}
  updateNextUp();if($('#watchNextUp').hidden)showPlaybackNotice('انتهى التشغيل',false);
}
$('#video').addEventListener('ended',()=>{
  if(app.nativeActive||app.nativeSwitchPending||!app.currentPlayback)return;
  const p=app.currentPlayback,v=$('#video');
  if(p.type==='live'){recoverLive(p,label('انقطع نقل الفيديو'));return;}
  if((Number.isFinite(v.duration)&&v.duration-v.currentTime>Math.max(3,v.duration*0.015))){
    handlePlaybackSourceFailure(p,label('انقطع نقل الفيديو'));return;
  }
  finishPlayback(p,v.duration);
});
$('#video').addEventListener('playing', () => { if (settings.stats) { $('#playerStats').classList.remove('hidden'); updateStats(); } });
document.addEventListener('visibilitychange', () => { if(document.hidden)saveCurrentPlaybackProgress(); if(document.hidden && !miniMode && !document.pictureInPictureElement && settings.pauseOnBlur && cinemaOpen())pauseActivePlayer(); });
$('#video').addEventListener('dblclick',()=>{if(!artPlayer)toggleCinemaFullscreen();});
let libraryMode='online', offlineRows=[], offlineQuery='', globalRevision=0, globalChoices=[], globalCursor=-1;
let pickerChoices=[], pickerGeneration=0, detailTarget=null, queueSequence=0, queueEdited=false, nextDetached=null;
const sections=[
 ['home','الرئيسية'],['unified','المكتبة الموحدة'],['offline','المكتبة الأوفلاين'],['live','القنوات المباشرة'],['movie','الأفلام'],['series','المسلسلات'],['favorites','المفضلة'],['recent','شوهد مؤخرًا'],['downloads','التنزيلات'],['playlist','استوديو البلايليست'],['settings','مركز التحكم'],['accounts','الاشتراكات']
];
function libraryTabs(){
 return `<div class="library-tabs"><button type="button" data-action="library-mode" data-mode="online" aria-pressed="${libraryMode==='online'}">${e(t('navUnified'))}</button><button type="button" data-action="library-mode" data-mode="offline" aria-pressed="${libraryMode==='offline'}">${e(label('على الجهاز وGoogle Drive'))}</button></div>`;
}
const offlineUI=offlineBrowser({request,escape:e,label,icon,showPicker,closePicker:()=>$('#libraryPicker').close(),notify:toast,reload:openOffline});
$('#libraryPicker').addEventListener('close',offlineUI.closed);
function offlineItems(){return offlineRows.filter(row=>offlineUI.matches(row)&&(!offlineQuery||normalizeSearchText(row.name).includes(normalizeSearchText(offlineQuery))));}
let offlineLimit=80;
function paintOffline(){
 if(app.view!=='unified'||libraryMode!=='offline')return;
 const host=$('#offlineRows');if(!host)return;host.parentElement.querySelector('[data-action=offline-more]')?.remove();
 const rows=offlineItems();host.innerHTML=offlineUI.folderCards(offlineRows,offlineQuery)+rows.slice(0,offlineLimit).map(offlineUI.card).join('')||`<p class="empty-note">${e(label('لا توجد فيديوهات في هذا العرض'))}</p>`;
 offlineUI.selection(rows.map(r=>r.id));
 if(rows.length>offlineLimit)host.insertAdjacentHTML('afterend',`<button class="btn btn-secondary" data-action="offline-more">${e(label('عرض المزيد'))}</button>`);
}
async function openOffline(){
 libraryMode='offline';offlineLimit=80;const visit=app.requestNo;
 try{const [rows]=await Promise.all([request('/api/offline'),offlineUI.load()]);if(visit!==app.requestNo||libraryMode!=='offline'||app.view!=='unified')return;
 offlineRows=rows;$('#mainView').innerHTML=libraryTabs()+`<section class="offline-section"><h1>${e(label('المكتبة الأوفلاين'))}</h1>${offlineUI.toolbar()}<div id="offlineSelection" class="offline-selection"></div><div id="offlineRows" class="offline-grid"></div></section>`;
 $('#offlineQuery').value=offlineQuery;paintOffline();}catch(err){toast(err.message,true);}
}
document.addEventListener('click',ev=>{const button=ev.target.closest('[data-offline]');if(button)offlineUI.click(button.dataset.offline,button,offlineRows).catch(err=>{if($('#libraryPicker').open){const msg=document.createElement('p');msg.setAttribute('role','alert');msg.textContent=err.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '');$('#pickerBody').prepend(msg);}else toast(err.message,true);});});
document.addEventListener('change',ev=>{if(['offlineFolder','offlineKind'].includes(ev.target.id)){offlineUI.setFilter(ev.target);offlineLimit=80;paintOffline();}});
function offlineQueueRow(r){return {profile:'offline',type:'movie',id:r.id,ext:r.extension,item:{...r,offline:true},label:r.name};}
function assignQueue(rows){return rows.map(r=>r.queueKey?r:{...r,queueKey:'q'+(++queueSequence),profile:r.profile||app.activeProfile});}
let searchAbort;
function hideGlobalResults(){
 clearTimeout(globalDelay);
 searchAbort?.abort();globalRevision++;globalChoices=[];globalCursor=-1;
 $('#globalResults').hidden=true;$('#globalResults').setAttribute('aria-busy','false');$('#mainView').hidden=false;$('#searchInput').removeAttribute('aria-activedescendant');
}
function isEpisodeResult(row){
 const d=row.data;
 return row.kind==='episode'||d?.type==='episode'||d?.episode_num!=null||
   (['media','offline','download'].includes(row.kind)&&/(?:\bS\d{1,3}\s*E\d{1,4}\b|\b\d{1,2}x\d{2}\b|الحلق[ةه]\s*[:\-]?\s*[\d٠-٩]+)/i.test(row.name));
}
function cleanRows(rows){const seen=new Set();return rows.filter(r=>{if(seen.has(r.key))return false;seen.add(r.key);return true;});}
async function findEverything(query,update,{mediaOnly=false,signal,progress=()=>{}}={}){
 let sourceFailure=false;const original=query,plan=compileSearch(query),meaning=plan.meaning;if(meaning)query=canon(meaning,discoveryIntent(query).type);const terms=(meaning?.aliases||[query]).map(aliasKey),q=normalizeSearchText(query),named=name=>!q||(meaning?.mode==='title'?!!plan.match({name}):terms.some(a=>aliasKey(name).includes(a)));
 const basic=[];const add=(kind,name,data,key,category)=>{if(name&&named(name))basic.push({kind,name,data,key,category});};
 if(!mediaOnly){
  for(const [view,title] of sections)add('view',label(title),view,'v:'+view,'الأقسام');
  for(const [key,title] of [...SETTINGS_GROUPS.flatMap(x=>x.fields),deleteConfirmation])add('setting',label(title),key,'s:'+key,'مركز التحكم');
  for(const p of app.profiles)add('account',p.name,p.id,'a:'+p.id,'الاشتراكات');
  for(const p of playlistProjects)add('project',p.name,p.id,'p:'+p.id,'استوديو البلايليست');
 }
 for(const r of [...Object.values(app.favorites||{}),...(Array.isArray(app.recent)?app.recent:[])]){
  if(!r?.item)continue;const item={...r.item,profile:r.profile||app.activeProfile,type:r.type};
  add('media',item.name,item,['m',item.profile,item.type,item.id].join(':'),app.favorites[keyFor(r.type,item.id)]?'المفضلة':'شوهد مؤخرًا');
 }
 const addMedia=(item,type,profile)=>{if(item)item=corrected(item,type,profile);if(item&&named(item.name))add('media',item.name,{...item,type,profile},['m',profile,type,item.id].join(':'),typeLabel(type));};
 if(q){
   const lists=['live','movie','series'].map(type=>[type,app.homeLists[type]||[]]);
   if(['live','movie','series'].includes(app.view))lists.push([app.view,app.items]);
   for(const [type,items] of lists){
     for(let i=0;i<items.length;i++){
       if(i && i%256===0)await new Promise(resolve=>setTimeout(resolve,0));
       if(signal?.aborted)return false;
       addMedia(items[i],type,app.activeProfile);
     }
   }
 }
 const intent=plan.intent;let personOnly=plan.actor;
 const shortName=!mediaOnly&&!intent.actor&&!intent.recommend&&intent.type==='all'&&/^[\p{L}]+(?: [\p{L}]+){1,2}$/u.test(intent.text);
 let resolvingPerson=shortName&&!meaning;
 const groups={local:[],catalog:[],downloads:[],people:[],named:[],stories:[],plots:[],web:[]},covered=new Set();
 const emit=()=>{const people=[...groups.people,...groups.stories,...groups.catalog,...groups.web].filter(r=>r.data?.matchedCast),all=(personOnly?people:[...basic,...groups.stories,...groups.local,...groups.downloads,...groups.catalog,...groups.named,...groups.people,...groups.plots,...groups.web].filter(r=>!resolvingPerson||r.data?.matchedCast||normalizeSearchText(r.name)===q)).filter(r=>r.group||!covered.has(r.key));
   const rows=cleanRows(all.filter(r=>r.kind!=='media'||plan.accepts(r.data,r.data.type)));
   update(rows.filter(r=>!isEpisodeResult(r)));
 };
 emit();
 const ops=[request('/api/offline').then(rows=>{groups.local=rows.filter(r=>named(r.name)).map(r=>({kind:'offline',name:r.name,data:r,key:'o:'+r.id,category:'المكتبة الأوفلاين'}));emit();})];
 if(!mediaOnly&&window.novaDesktop?.downloadsList)ops.push(window.novaDesktop.downloadsList().then(rows=>{groups.downloads=rows.filter(r=>named(r.name)).map(r=>({kind:'download',name:r.name,data:r,key:'d:'+r.id,category:'التنزيلات'}));emit();}));
 if(!mediaOnly&&intent.text.length>=2){
  ops.push(request(makeUrl('/api/search/discover',{q:original,lang:settings.language}),{signal}).then(found=>{
    if(signal?.aborted)return;resolvingPerson=false;personOnly ||= found.actor;if(found.identity)terms.splice(0,terms.length,...found.identity.aliases.map(aliasKey));
    groups.web=found.rows.filter(r=>!r.remote).map(r=>({kind:r.remote?'web':'media',name:r.name,data:r,key:r.remote?'web:'+r.type+':'+normalizeSearchText(r.name)+':'+r.year:['m',r.profile,r.type,r.id].join(':'),category:r.remote?'اقتراح من الإنترنت':'متاح في مكتبتك',snippet:r.matchedCast||detailSnippets.get(JSON.stringify([r.profile,r.type,String(r.id),settings.language]))||''}));

    emit();
  }).catch(()=>{resolvingPerson=false;if(!signal?.aborted)emit();}));
 }
 if(!mediaOnly&&intent.text.length>=2&&app.profiles.length){
   ops.push((async()=>{
     for(let attempt=0;attempt<18&&!signal?.aborted;attempt++){
       const found=await request(makeUrl('/api/search/story',{q:original}),{signal});if(signal?.aborted)return;
       personOnly ||= found.actor;const place=found.word&&!found.actor?'plots':'stories';groups[place]=found.rows.map(r=>({kind:'media',name:r.name,data:r,key:['m',r.profile,r.type,r.id].join(':'),category:r.matchedCast?'الممثلون':found.recommend?'ترشيح حسب القصة':'مطابقة للوصف',snippet:r.matchedCast||detailSnippets.get(JSON.stringify([r.profile,r.type,String(r.id),settings.language]))||''}));
       progress(found);emit();if(!found.pending||found.modelAvailable===false||(!intent.descriptive&&!intent.actor)||groups[place].length>=6)break;
       await new Promise(resolve=>setTimeout(resolve,1100));
     }
   })().catch(()=>{if(!signal?.aborted)sourceFailure=true;}));
 }
 // Everybody's titles at once, whichever way the name is spelled, and titles known by another name.
 if(intent.text.length>=2&&app.profiles.length)ops.push(request(makeUrl('/api/search/names',{q:original}),{signal}).then(found=>{
   if(signal?.aborted)return;const card=(g,category)=>{const s=g.sources[0],type=g.type;for(const x of g.sources)covered.add(['m',x.profile,type,x.id].join(':'));return {kind:'media',name:plainTitle(g.name||s.name),group:g,data:{...s,type,matchedCast:g.facts?.actor||'',year:s.year||g.facts?.year||''},snippet:g.facts?.actor||'',key:['m',s.profile,type,s.id].join(':'),category};};
   groups.people=found.people.map(g=>card(g,'الممثلون'));groups.named=found.titles.filter(g=>!g.sources.some(s=>covered.has(['m',s.profile,g.type,s.id].join(':')))).map(g=>card(g,typeLabel(g.type)));
   // A full name of two words or more is a person; one word may be a title too.
   if(found.known&&intent.text.includes(' ')){personOnly=true;resolvingPerson=false;}emit();
 }).catch(()=>{}));
 if(q&&app.profiles.length){
   const profiles=[...app.profiles].sort((a,b)=>Number(b.id===app.activeProfile)-Number(a.id===app.activeProfile));
   const types=[...new Set([app.view,'movie','series','live'])].filter(x=>['movie','series','live'].includes(x));
   const tasks=profiles.flatMap(p=>types.filter(t=>(intent.type==='all'||t===intent.type)&&(!plan.actor||t!=='live')).map(type=>({p,type})));let cursor=0;
   const worker=async()=>{while(cursor<tasks.length){if(signal?.aborted)return;const {p,type}=tasks[cursor++];
     try{const matches=await request(makeUrl('/api/search/media',{profile:p.id,type,q:original}),{signal});
       for(const item of matches){const r={...item,profile:p.id,type};groups.catalog.push({kind:'media',name:r.name,data:r,snippet:r.matchedCast||'',key:['m',r.profile,r.type,r.id].join(':'),category:typeLabel(type)});}emit();
     }catch(err){if(!signal?.aborted)sourceFailure=true;}
   }};
   for(let i=0;i<Math.min(6,tasks.length);i++)ops.push(worker());
 }

 await Promise.allSettled(ops);return sourceFailure;
}
function resultButtons(rows,attribute){
 if(attribute==='global-choice')return rows.slice(0,globalShown).map((r,i)=>{
   const poster=settings.images?safeImage(r.data?.logo||r.data?.cover):'';
   const glyph=r.kind==='view'?'menu':r.kind==='setting'?'sliders':r.data?.type==='live'?'tv':'film';
   return `<button type="button" id="global-choice-r-${i}" data-global-choice="${i}" class="discovery-card"><span class="discovery-art">${poster?`<img src="${e(poster)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:icon(glyph)}</span><span class="discovery-copy"><strong dir="auto">${e(r.name)}</strong><small>${e(label(r.category))}${r.data?.year?' · '+e(r.data.year):''}</small>${r.snippet?`<span class="discovery-snippet" dir="auto">${e(r.snippet)}</span>`:''}</span></button>`;
 }).join('');

 return rows.slice(0,100).map((r,i)=>`<button type="button" role="option" id="${attribute}-r-${i}" data-${attribute}="${i}"><span>${icon(r.kind==='offline'?'download':r.kind==='view'?'menu':r.kind==='setting'?'sliders':'film')}</span><strong dir="auto">${e(r.name)}${r.snippet?'<span class="story-snippet">'+e(r.snippet)+'</span>':''}</strong><small>${e(label(r.category))}</small></button>`).join('');
}
let previousSearch=null,globalShown=100;
/** The next results are drawn as the end of the page comes near. */
const moreResults=new IntersectionObserver(seen=>{if(seen.some(x=>x.isIntersecting)&&globalShown<globalChoices.length){globalShown+=100;redrawResults?.();}},{rootMargin:'900px'});
let redrawResults=null;
function refineSearch(query){
  if(!previousSearch || previousSearch.owner!==app.activeProfile)return null;
  const text=query.toLowerCase().replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/^(طيب|طب|okay|ok)\s+/,'').trim();
  const decade=text.match(/^(?:من |في |only )?(?:ال)?(ثمانينات|تمانينات|تسعينات|سبعينات|[12]\d{2}0s|80s|90s|70s)(?: بس| فقط| only)?$/);
  let rows=previousSearch.rows.slice();
  const year=r=>Number(titleYear(r.data||{})||String(r.year||r.data?.releaseDate||'').slice(0,4));
  if(decade){
    const d=decade[1];
    const start=d.length===5&&/^\d/.test(d)?parseInt(d):/تسعين|90/.test(d)?1990:/سبعين|70/.test(d)?1970:1980;
    rows=rows.filter(r=>year(r)>=start&&year(r)<start+10);
  }else if(/^(?:الأحدث|الاحدث|أحدث|احدث|الأقدم|الاقدم|أقدم|اقدم|newer|older|newest|oldest)(?: شوية| بس)?$/.test(text)){
    const sign=/قدم|old/.test(text)?1:-1;
    rows=rows.filter(year).sort((a,b)=>sign*(year(a)-year(b)));
  }else if(/^(?:افلام|أفلام|مسلسلات|movies|series) (?:بس|فقط|only)$/.test(text)){
    rows=rows.filter(r=>r.data?.type===(/مسلسلات|series/.test(text)?'series':'movie'));
  }else return null;
  return rows;
}
async function showGlobalResults(exclude=[],onResults=null){
 const excluded=new Set((Array.isArray(exclude)?exclude:[]).map(aliasKey));
 const input=$('#searchInput'),q=input.value.trim();if(!q){hideGlobalResults();return;}smart.close();
 searchAbort?.abort();searchAbort=new AbortController();const rev=++globalRevision;globalCursor=-1;globalChoices=[];globalShown=100;redrawResults=null;
 const box=$('#globalResults');box.setAttribute('aria-busy','true');box.hidden=false;$('#mainView').hidden=true;
 const narrowed=refineSearch(q);
 if(narrowed){
   globalChoices=narrowed;
   box.innerHTML='<p class="refine-context">'+e(previousSearch.query)+' · '+e(q)+'</p>'+ (narrowed.length?resultButtons(narrowed,'global-choice'):'<p>'+e(label('لا توجد نتائج'))+'</p>');
   box.setAttribute('aria-busy','false');
   onResults?.(narrowed);
   return;
 }
 let indexed='';const progress=s=>{indexed=s.pending?label('فهرسة النبذات')+' · '+number(s.ready)+' / '+number(s.total):'';};
 const pending=()=>`<p class="empty-note" role="status">${e(indexed||label('جاري البحث…'))}</p>`;
 box.innerHTML=pending();
 // Preserve hit targets and keyboard focus as independent providers finish.
 const reconcile=createCardReconciler(box,pending);
 let lastMarkup='';const draw=(rows,busy)=>{if(excluded.size)rows=rows.filter(r=>!excluded.has(aliasKey(r.name)));if(rev!==globalRevision||input.value.trim()!==q)return;const focusKey=box.contains(document.activeElement)?globalChoices[Number(document.activeElement.dataset.globalChoice)]?.key:null;globalChoices=rows;
   if(!busy && rows.length && !/^(طيب|طب|من |أحدث|احدث|التماني|التسعي|newer|older)/i.test(q)){
     previousSearch={query:q,owner:app.activeProfile,rows:rows.filter(row=>row.data?.type==='movie'||row.data?.type==='series')};
   }
   onResults?.(rows);
   redrawResults=()=>draw(globalChoices,busy);const more=rows.length>globalShown?'<p class="empty-note results-more" role="status">'+e(number(globalShown)+' / '+number(rows.length))+'</p>':'';
   const markup=resultButtons(rows,'global-choice'),html=markup+more+(busy?pending():'');if(html!==lastMarkup){const focused=focusKey;lastMarkup=html;reconcile(rows,busy,markup,more);moreResults.disconnect();const tail=box.querySelector('.results-more');if(tail)moreResults.observe(tail);if(focused){const i=rows.findIndex(r=>r.key===focused);if(i>=0)box.querySelector('[data-global-choice="'+i+'"]')?.focus({preventScroll:true});}}};
 try{const failed=await findEverything(q,rows=>draw(rows,true),{signal:searchAbort.signal,progress});if(rev===globalRevision){draw(globalChoices,false);if(!globalChoices.length)box.innerHTML=`<p class="empty-note" role="status">${e(label(failed?'تعذر البحث في بعض الاشتراكات':indexed?'فهرسة النبذات مستمرة':'لا توجد نتائج'))}</p>`;}}
 catch(err){if(rev===globalRevision)box.textContent=err.message;}
 finally{if(rev===globalRevision)box.setAttribute('aria-busy','false');}


 if(rev===globalRevision)fillVisibleSnippets(globalChoices,rev,searchAbort.signal);
}
async function fillVisibleSnippets(rows,revision,signal){
 const candidates=rows.map((row,index)=>({row,index})).filter(({row})=>row.kind==='media'&&['movie','series'].includes(row.data?.type)&&!row.data.matchedCast&&row.data.profile).slice(0,8);
 let next=0;
 const language=settings.language;
 async function worker(){
   while(next<candidates.length&&!signal.aborted&&revision===globalRevision){
     const {row,index}=candidates[next++],item=row.data;
     const key=JSON.stringify([item.profile,item.type,String(item.id),language]);
     let plot=detailSnippets.get(key);
     if(!plot){
       const result=await request(makeUrl('/api/info',{profile:item.profile,type:item.type,id:item.id,title:item.name}),{signal}).catch(()=>null);
       if(signal.aborted||revision!==globalRevision)return;
       plot=String(result?.info?.plot||result?.info?.description||'').trim().slice(0,220);
       if(!plot)continue;
       detailSnippets.set(key,plot);
       if(detailSnippets.size>600)detailSnippets.delete(detailSnippets.keys().next().value);
     }
     const copy=document.querySelector('#global-choice-r-'+index+' .discovery-copy');
     if(!copy||globalChoices[index]?.key!==row.key)continue;
     let span=copy.querySelector('.discovery-snippet');
     if(!span){span=document.createElement('span');span.className='discovery-snippet';span.dir='auto';copy.append(span);}
     span.textContent=plot;
   }
 }
 await Promise.all([worker(),worker()]);
}
const tvText=(ar,en)=>settings.language==='ar'?ar:label(en);
let tvSaved=0;
/** Back to this computer, at the place where the television was. */
async function backHere(p,last,resume){
 if(!p||app.currentPlayback!==p)return;p.casting=false;p.tvDevice='';
 if(p.type==='live'){await p.connectLive().catch(err=>recoverLive(p,err.message,err.status));return;}
 const v=$('#video');if(last?.position>0){p.resumeApplied=true;try{v.currentTime=last.position;}catch{}}
 if(resume&&v.src)v.play().catch(()=>{});
 updateCinemaUI();
}
const tvBox=tvRemote({host:$('#playerModal .player-dialog'),request,icon,escape:e,toast,text:tvText,
 onDevices:()=>void openTelevisions(true).catch(err=>toast(err.message,true)),
 onStep:step=>app.currentPlayback?.type==='live'?(switchChannel(step),true):playCinemaQueueOffset(step),
 onChange(now){if(now&&Date.now()-tvSaved>10000){tvSaved=Date.now();saveCurrentPlaybackProgress();}if(cinemaOpen())updateCinemaUI();},
 onEnded(last){const p=app.currentPlayback;if(!p?.casting)return;finishPlayback(p,last?.duration);if(app.currentPlayback===p){p.casting=false;p.tvDevice='';}},
 onStopped(last,why){const p=app.currentPlayback;if(!p?.casting)return;void backHere(p,last,why==='here').then(()=>saveCurrentPlaybackProgress());}});
function receiverPanel(result,p){
 const info=result.receiver;if(info.playing||info.paired){if($('#libraryPicker').open)$('#libraryPicker').close();tvBox.open(result);return;}
 showPicker('عرض على التلفزيون',`<ol class="tv-steps"><li>${e(tvText('افتح متصفح الإنترنت على التلفزيون، على نفس الشبكة.','Open the web browser of the TV, on the same network.'))}</li><li>${e(tvText('اكتب العنوان ده:','Type this address:'))}<strong class="tv-code">${e(info.url)}</strong></li><li>${e(tvText('واكتب الرمز:','Then this code:'))}<strong class="tv-code">${e(info.code)}</strong></li></ol><p data-receiver-status role="status">${e(tvText('مستني التلفزيون…','Waiting for the TV…'))}</p><button class="btn btn-secondary" data-tv-stop>${e(label('إيقاف العرض'))}</button>`);
 const target=$('[data-receiver-status]'),check=async()=>{if(!target.isConnected||!$('#libraryPicker').open||app.currentPlayback!==p)return;const s=await request('/api/tv/session').catch(()=>null);if(!target.isConnected)return;if(s&&!s.receiver){target.textContent=tvText('انتهت جلسة العرض','The session ended');void backHere(p,null,false);return;}if(s?.receiver.paired){receiverPanel(s,p);return;}setTimeout(check,1200);};setTimeout(check,1000);
}
/** Starts what is open on that television. */
async function sendToTv(p,device,place){
 const duration=Number($('#video').duration);
 const result=await request('/api/tv/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({device,profile:p.profile,type:p.type,id:p.id,ext:p.ext,title:episodeTitle(p)||p.item.name,compatible:p.compatActive,position:place,duration:Number.isFinite(duration)?duration:Number(app.progressMeta[watchKey(p.profile||app.activeProfile,p.type,p.id)]?.duration)||0,subtitle:captionChoice==='local'?localWords:''})});
 if(p!==app.currentPlayback){if(!app.currentPlayback?.casting)await request('/api/tv/session',{method:'DELETE'});return;}
 p.casting=true;p.tvDevice=device;tvSaved=Date.now();
 if(result.receiver){receiverPanel(result,p);return;}if($('#libraryPicker').open)$('#libraryPicker').close();tvBox.open(result);
}
async function carryOn(p){
 // The length is known once the film is opened here. A television does not need to wait long for it.
 if(p.type!=='live')for(let i=0;i<50&&!p.playbackReady&&app.currentPlayback===p;i++)await new Promise(done=>setTimeout(done,120));
 if(app.currentPlayback!==p||!p.casting)return;$('#video').pause();$('#playerLoading').classList.add('hidden');
 try{await sendToTv(p,p.tvDevice,p.type==='live'?0:currentResumeTarget(p,cinemaDuration()||1e9)||0);}
 catch(err){toast(err.message,true);if(app.currentPlayback===p)await backHere(p,null,true);}
}
const tvScreens=(action,id)=>window.novaDesktop?.tvScreens?window.novaDesktop.tvScreens.act(action,id):Promise.resolve({on:0,waiting:false,screens:[]});
let tvWaiting=false;
/** Windows connects the wireless television; the film goes there by itself as soon as it is there. */
async function miracast(){
 await tvScreens('wait');tvWaiting=true;
 showPicker('Miracast',`<ol class="tv-steps"><li>${e(tvText('شغّل على التلفزيون وضع عرض الشاشة: Screen Mirroring أو Miracast أو Smart View أو Screen Share.','On the TV, open Screen Mirroring, Miracast, Smart View or Screen Share.'))}</li><li>${e(tvText('اختار التلفزيون من قائمة ويندوز اللي فتحت قدامك.','Choose the TV in the Windows list that has opened.'))}</li><li>${e(tvText('أول ما يتوصل، الفيلم هيروح عليه لوحده بملء الشاشة.','Once it is connected, the film goes there by itself in full screen.'))}</li></ol><p role="status" data-tv-wireless>${e(tvText('مستني التلفزيون…','Waiting for the TV…'))}</p><p>${e(tvText('ظهرت على التلفزيون نسخة من شاشة الكمبيوتر؟','Does the TV show a copy of the computer screen?'))} <button class="btn btn-secondary" data-tv-screen="extend">${e(tvText('خلّي الفيلم لوحده على التلفزيون','Only the film on the TV'))}</button></p><button class="btn btn-ghost" data-tv-again>${e(tvText('افتح قائمة ويندوز تاني','Open the Windows list again'))}</button>`);
 await window.novaDesktop.wirelessDisplay();
}
window.novaDesktop?.tvScreens?.onChange(v=>{
 const line=$('[data-tv-wireless]');if(tvWaiting&&v.on){tvWaiting=false;if(line)$('#libraryPicker').close();toast(tvText('الفيلم على التلفزيون. دوس Esc عشان يرجع هنا','The film is on the TV. Press Esc to bring it back'));}
 else if(tvWaiting&&!v.waiting){tvWaiting=false;if(line)line.textContent=tvText('التلفزيون ما اتوصلش. اتأكد إن وضع عرض الشاشة مفتوح عليه وجرّب تاني.','The TV was not connected. Check that screen mirroring is open on it and try again.');}
});
async function openTelevisions(other=false){
 const current=app.currentPlayback;if(!current)return;
 if(!other){if(tvBox.on){$('#tvRemote .is-main')?.focus();return;}const status=await request('/api/tv/session');if(status.receiver&&!status.receiver.paired){receiverPanel(status,current);return;}}
 showPicker('عرض على التلفزيون',`<div id="tvList"></div><p role="status" data-tv-search>${e(label('جاري البحث عن التلفزيونات على نفس شبكة Wi-Fi…'))}</p><details class="tv-more"><summary>${e(tvText('طرق تانية','Other ways'))}</summary><div></div></details>`);
 const body=$('#pickerBody'),stamp=String(performance.now()),still=()=>$('#libraryPicker').open&&body.dataset.tvScan===stamp&&app.currentPlayback===current&&$('#tvList');body.dataset.tvScan=stamp;
 let apple={installed:false};const ar=settings.language==='ar';
 let screens=await tvScreens('view');const wide=()=>!window.novaDesktop?.wirelessDisplay?'':(screens.on?`<div class="tv-row"><button class="tv-device" data-tv-screen="back">${icon('tv')}<span><bdi>${e(tvText('رجّع الفيلم لشاشة الكمبيوتر','Bring the film back to the computer'))}</bdi><small>${e(tvText('الفيلم معروض دلوقتي على الشاشة التانية','The film is on the other screen now'))}</small></span></button></div>`:screens.screens.map(s=>`<div class="tv-row"><button class="tv-device" data-tv-screen="${s.id}">${icon('tv')}<span><bdi>${e(s.name||tvText('شاشة موصّلة','Connected screen'))}</bdi><small>${e(tvText('شاشة موصّلة بالكمبيوتر','Connected to the computer')+' · '+s.width+'×'+s.height)}</small></span></button></div>`).join(''))+(screens.on?'':`<div class="tv-row"><button class="tv-device" data-tv-mirror>${icon('cast')}<span><bdi>Miracast</bdi><small>${e(tvText('أي تلفزيون أو جهاز بيستقبل الشاشة لاسلكي، من غير راوتر','Any TV or stick that receives a wireless screen, no router needed'))}</small></span></button></div>`);
 const draw=rows=>{if(!still()||$('#tvList input'))return;const card=d=>{const t=typeInfo(d.type,ar);return `<div class="tv-row${d.saved?' is-saved':''}"><button class="tv-device" data-tv-device="${e(d.id)}">${icon(t.icon)}<span><bdi>${e(d.name)}</bdi><small>${e(d.saved?tvText('استعملته قبل كده، وبندوّر عليه…','Used before, looking for it…'):(d.name!==d.model?d.model+' · ':'')+t.name)}</small></span></button>${d.type==='Browser'?'':`<button class="icon-btn" data-tv-rename="${e(d.id)}" data-name="${e(d.name)}" aria-label="${e(tvText('سمّيه','Name it'))}" title="${e(tvText('سمّيه','Name it'))}">${icon('edit')}</button>`}${d.type==='AirPlay'&&apple.installed?`<button class="btn btn-ghost" data-tv-pair="${e(d.id)}">${e(tvText('اقتران برمز','Pair with a code'))}</button>`:''}</div>`;};
  $('#tvList').innerHTML=rows.filter(d=>d.type!=='Browser').map(card).join('')+wide();
  $('.tv-more>div').innerHTML=rows.filter(d=>d.type==='Browser').map(card).join('')+`${!apple.installed?`<button class="btn btn-ghost" data-tv-apple>${e(tvText('إعداد AirPlay للأجهزة اللي بتطلب رمز','Set up AirPlay for devices that ask for a code'))}</button>`:''}`;};
 draw(await request('/api/tv/devices').catch(()=>[]));
 const [rows,support]=await Promise.all([request('/api/tv/devices',{method:'POST'}),request('/api/tv/airplay').catch(()=>apple)]);apple=support;if(!still())return;draw(rows);
 const found=rows.some(d=>d.type!=='Browser'),line=$('[data-tv-search]');line.innerHTML=`${found?'':e(label('لم يظهر تلفزيون. وصّل الجهازين بنفس الشبكة وفعّل Google Cast أو DLNA على التلفزيون.'))} <button class="btn btn-ghost" data-tv-refresh>${e(label('تحديث'))}</button>`;if(!found)$('.tv-more').open=true;
 lanAccessNotice(body,settings.language);
}
document.addEventListener('submit',async ev=>{if(ev.target.id!=='tvNameForm')return;ev.preventDefault();const f=ev.target;try{await request('/api/tv/name',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({device:f.dataset.device,name:f.elements[0].value})});await openTelevisions(true);}catch(err){toast(err.message,true);}});
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-tv-screen],[data-tv-again],[data-tv-device],[data-tv-stop],[data-tv-refresh],[data-tv-mirror],[data-tv-apple],[data-tv-pair],[data-tv-pin],[data-tv-rename]');if(!b)return;const p=app.currentPlayback;if(!p)return;
 if(b.hasAttribute('data-tv-rename')){const row=b.closest('.tv-row');row.innerHTML=`<form id="tvNameForm" class="assist-key" data-device="${e(b.dataset.tvRename)}"><input type="text" maxlength="40" dir="auto" value="${e(b.dataset.name)}" aria-label="${e(tvText('اسم التلفزيون','Name of the TV'))}"><button class="btn btn-primary">${e(tvText('حفظ','Save'))}</button></form>`;row.querySelector('input').select();return;}
 let began=false;const here=p.casting;
 try{
   const apple=(action,extra={})=>request('/api/tv/airplay',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...extra})});
   if(b.hasAttribute('data-tv-mirror')||b.hasAttribute('data-tv-again')){await miracast();return;}
   if(b.hasAttribute('data-tv-screen')){const to=b.dataset.tvScreen;b.disabled=true;if(to==='extend'){tvWaiting=true;await tvScreens('extend');return;}await tvScreens(to==='back'?'back':'move',to);$('#libraryPicker').close();return;}
   if(b.hasAttribute('data-tv-apple')){b.disabled=true;b.textContent='جاري إعداد مكوّن AirPlay…';await apple('setup');await openTelevisions(true);return;}
   if(b.hasAttribute('data-tv-pair')){b.disabled=true;await apple('pair',{device:b.dataset.tvPair});showPicker('اقتران AirPlay',`<label>رمز التلفزيون <input id="airPin" dir="ltr" inputmode="numeric" maxlength="4"></label><button class="btn btn-primary" data-tv-pin="${e(b.dataset.tvPair)}">تأكيد</button>`);return;}
   if(b.hasAttribute('data-tv-pin')){b.disabled=true;await apple('confirm',{device:b.dataset.tvPin,pin:$('#airPin').value});await openTelevisions(true);return;}
   if(b.hasAttribute('data-tv-refresh')){await openTelevisions(true);return;}
   b.disabled=true;if(b.hasAttribute('data-tv-stop')){await request('/api/tv/session',{method:'DELETE'});$('#libraryPicker').close();await backHere(p,null,true);return;}
   const position=cinemaPosition();began=true;if(!here)p.castWasPlaying=!$('#video').paused;p.casting=true;$('#video').pause();tvBox.close();
   b.classList.add('is-busy');const small=b.querySelector('small');if(small)small.textContent=tvText('بنوصّل…','Connecting…');
   if(p.type==='live'){app.hls?.destroy();app.hls=null;await releaseLive(p);}
   try{await sendToTv(p,b.dataset.tvDevice,p.type==='live'?0:position);}catch(err){if(app.currentPlayback===p)await backHere(p,{position},here||p.castWasPlaying);throw err;}
 }catch(err){toast(err.message,true);if(began&&$('#libraryPicker').open)void openTelevisions(true).catch(()=>{});}
 finally{b.disabled=false;}
});
function selectSourceProfile(id){if(!id||id==='offline')return;app.activeProfile=id;$('#profileSelect').value=id;localStorage.setItem('nova.activeProfile',id);}
async function chooseSearch(r){
 if(!r)return;
 if(r.kind==='web'){const d=r.data;return showPicker(r.name,`<p>${e(typeLabel(d.type))} ${e(d.year||'')}</p>${d.matchedCast?`<p>${e(label('بطولة'))} · ${e(d.matchedCast)}</p>`:''}${d.plot?`<p dir="auto">${e(d.plot)}</p>`:''}<a class="metadata-link" rel="noreferrer" target="_blank" href="${e(d.source)}">${e(d.provider)}</a>`);}
 if(!['media','episode','offline'].includes(r.kind)){hideGlobalResults();$('#searchInput').value='';}

 if(r.kind==='view'){if(r.data==='accounts')return openProfiles();libraryMode=r.data==='offline'?'offline':'online';return setView(r.data==='offline'?'unified':r.data);}
 if(r.kind==='setting'){await setView('settings');const el=document.querySelector('[data-setting="'+CSS.escape(r.data)+'"]');el?.focus();el?.scrollIntoView({block:'center'});return;}
 if(r.kind==='account'){openProfiles();profileFormMode(r.data);return;}
 if(r.kind==='project'){activePlaylistProjectId=r.data;await setView('playlist');openPlaylistProject();return;}
 if(r.kind==='download'){downloadQuery=r.name;return setView('downloads');}
 if(r.kind==='offline'){const row=offlineQueueRow(r.data);return play(row.item,'movie',row.id,row.ext,{queue:[row],profile:'offline'});}
 if(r.kind==='episode'){return playRow({...r.data,item:{id:r.data.parentId,name:r.data.series},type:'series'},null);}
 return openWorkSource(r.data,r.group||null);
}
// The assistant speaks Arabic and English; the other interface languages fall back to English.
const smartText=(ar,en)=>{if(settings.language==='ar')return ar;if(settings.language==='en')return en;const said=label(ar);return said===ar?en:said;};
function takeSource(s,group){selectSourceProfile(s.profile);app.playbackSources=matchingSources(group?.sources||[],s);app.playbackSourceFailed=new Set();}
const nowPlaying=()=>{
  const p=app.currentPlayback;if(!cinemaOpen())return null;const ep=p.playingEpisode,at=cinemaPosition(),length=cinemaDuration(),live=p.type==='live';
  return {title:p.item?.name||'',type:p.type,...(ep?{season:Number(ep.season||ep.season_number)||1,episode:Number(ep.episode||ep.episode_num)||undefined}:{}),...(live?{}:{minute:Math.floor(at/60),...(Number.isFinite(length)&&length>0?{of_minutes:Math.round(length/60)}:{})}),paused:!cinemaPlaying(),volume:ducked?.base??playerVolume()};
};
const playerVolume=()=>onTv()?Number(tvBox.now?.volume??50):app.nativeActive?Number(app.nativeState?.volume)||0:Math.round($('#video').volume*100);
let ducked=null;
/** Lowers the film while somebody speaks. The saved volume stays as it is, and a change made meanwhile wins. */
function duckPlayer(on){
  const set=v=>{if(app.nativeActive)nativeAction('volume',v);else $('#video').volume=v/100;};
  if(on){if(ducked||!cinemaOpen()||app.currentPlayback.casting)return;const base=playerVolume();if(base<12)return;ducked={base,saved:settings.volume,of:app.currentPlayback};set(Math.round(base*.14));}
  else if(ducked){const d=ducked;ducked=null;if(cinemaOpen())set(settings.volume!==d.saved?settings.volume:d.base);}
}
/** Chooses in one of the player's lists by what was said, or tells what there is. */
function chooseTrack(select,words,nothing){
  const all=[...(select?.options||[])];if(all.filter(o=>o.value&&o.value!=='off').length===0)return {ok:false,error:nothing};
  const w=aliasKey(words||''),names={ar:/عرب|arab|\bara?\b/i,en:/انجل|إنجل|engl|\beng?\b/i,fr:/فرنس|fren|fran|\bfr[ae]?\b/i,tr:/ترك|turk|\btur?\b/i,es:/اسبان|إسبان|span|espa|\b(?:es|spa)\b/i},same=Object.values(names).find(re=>re.test(words||''));
  const hit=/^(?:off|none|بدون|من غير|اقفل)/i.test(words||'')?all.find(o=>['off','no','0','-1',''].includes(o.value)):all.find(o=>w&&aliasKey(o.text).includes(w))||same&&all.find(o=>same.test(o.text))||(!w?all.find(o=>o.value&&o.value!=='off'):null);
  if(!hit)return {ok:false,error:'That one is not there.',choices:all.map(o=>o.text)};select.value=hit.value;select.dispatchEvent(new Event('change',{bubbles:true}));return {ok:true,chosen:hit.text};
}
function playerAct(action,value=0,words=''){
  if(!cinemaOpen())return {ok:false,error:'Nothing is playing.'};
  if(action==='speed'){const speeds=[...$('#speedSelect').options].map(o=>Number(o.value)),n=speeds.reduce((a,b)=>Math.abs(b-(value||1))<Math.abs(a-(value||1))?b:a);$('#speedSelect').value=String(n);$('#speedSelect').dispatchEvent(new Event('change',{bubbles:true}));return {ok:true,speed:n};}
  if(onTv()&&action==='captions'&&tvBox.now){void tvBox.act('captions',!/^(?:off|none|بدون|من غير|اقفل)/i.test(words||''));return {ok:true};}
  if(onTv()&&['speed','audio','small_window'].includes(action))return {ok:false,error:'That cannot be changed while it plays on the television.'};
  if(action==='captions'||action==='audio'){const embedded=app.nativeActive&&$(action==='audio'?'#nativeAudio':'#nativeSubtitle');return chooseTrack(embedded||$(action==='audio'?'#novaAudioSelect':'#novaCaptionSelect'),words,action==='audio'?'There is only one sound track.':'This video has no subtitles of its own. The person can add a file with the subtitle button.');}
  if(action==='small_window'){void togglePip();return {ok:true};}
  if(action==='television'){void openTelevisions().catch(err=>toast(err.message,true));return {ok:true,note:'The list of televisions is on the screen and fills up in a few seconds. Use look to see it, then press.'};}
  if(action==='next_channel'||action==='previous_channel'){if(app.currentPlayback?.type!=='live')return {ok:false,error:'This is not a channel.'};switchChannel(action==='next_channel'?1:-1);return {ok:true};}
  const level=v=>{setCinemaVolume(v);if(ducked)ducked.base=settings.volume;},base=ducked?.base??playerVolume(),toggle=()=>app.nativeActive?nativeAction('toggle'):toggleCinemaPlay();
  if(['forward','back','seek','restart'].includes(action)&&!cinemaSeekable())return {ok:false,error:'This cannot be moved forward or back.'};
  if(action==='pause'){if(cinemaPlaying())toggle();}
  else if(action==='resume'){if(!cinemaPlaying())toggle();}
  else if(action==='forward')seekInVideo(Math.min(7200,Math.abs(value)||10));
  else if(action==='back')seekInVideo(-Math.min(7200,Math.abs(value)||10));
  else if(action==='seek'||action==='restart')seekInVideo((action==='seek'?Math.max(0,value)*60:0)-cinemaPosition());
  else if(action==='next'||action==='previous'){if(!playCinemaQueueOffset(action==='next'?1:-1))return {ok:false,error:'There is no other episode in that direction.'};}
  else if(action==='volume')level(value);else if(action==='louder')level(Math.min(100,base+(value||15)));else if(action==='quieter')level(Math.max(0,base-(value||15)));
  else if(action==='mute'||action==='unmute'){const muted=onTv()?Boolean(tvBox.now?.muted):app.nativeActive?playerVolume()===0:$('#video').muted;if(muted!==(action==='mute'))toggleCinemaMute();}
  else if(action==='fullscreen')void toggleCinemaFullscreen();
  else if(action==='close'){ducked=null;closePlayer();return {ok:true};}
  return action==='status'?{ok:true,...nowPlaying()}:{ok:true};
}
/** What the assistant does in the app beside its screens. */
const listNamed=words=>{const w=aliasKey(words||'');return playlistProjects.find(p=>aliasKey(p.name)===w)||w&&playlistProjects.find(p=>aliasKey(p.name).includes(w)||w.includes(aliasKey(p.name)))||null;};
const sameTitle=(name,words)=>{const a=aliasKey(plainTitle(name||'')),b=aliasKey(plainTitle(words||''));return Boolean(b)&&(a===b||a.includes(b));};
const listRow=w=>({...w.sources[0],type:w.type,profile:w.sources[0].profile||app.activeProfile,name:w.name||w.sources[0].name});
const appControl={
  /** What would be lost, in words, when that cannot be brought back; otherwise nothing. */
  playlistLoss(act,name,works,title){
    const p=listNamed(name)||(!name&&playlistProjects.length===1?playlistProjects[0]:null);if(!p)return '';if(act==='delete')return 'the whole playlist '+p.name+' ('+p.rows.length+')';
    const left=p.rows.filter(r=>!works.some(w=>w.sources.some(s=>String(s.id)===r.id&&w.type===r.type))&&!(title&&sameTitle(r.name,title)));return left.length?'':'the whole playlist '+p.name+', because this is its last title';
  },
  /** The saved playlists, and the list of what is playing now. */
  async playlist(act,name,works=[],title=''){
    if(act.startsWith('queue')){
      if(!cinemaOpen()||!app.currentPlayback)return {ok:false,error:'Nothing is playing, so there is no list of the player. A saved playlist can be played with play.'};
      const nameOf=r=>r.item?.name||r.label||'';
      if(act==='queue_show'){setAzureDrawer(true,'queue');const at=queueCursor();return {ok:true,count:app.playerQueue.length,playing:nowPlaying()?.title,titles_in_order:app.playerQueue.slice(Math.max(0,at),Math.max(0,at)+25).map(r=>r.label||nameOf(r))};}
      if(act==='queue_remove'){
        const now=app.currentPlayback.queueKey,hit=app.playerQueue.filter(r=>r.queueKey!==now&&(works.some(w=>w.type===r.type&&w.sources.some(s=>String(s.id)===String(r.item?.id??r.id)))||title&&(sameTitle(nameOf(r),title)||sameTitle(r.label,title))));
        if(!hit.length)return {ok:false,error:'That title is not in the list, or it is the one that is playing now.',titles_in_order:app.playerQueue.slice(0,25).map(r=>r.label||nameOf(r))};
        const keys=new Set(hit.map(r=>r.queueKey));if(keys.has(nextDetached))nextDetached=null;app.playerQueue=app.playerQueue.filter(r=>!keys.has(r.queueKey));for(const k of keys)checkedQueueKeys.delete(k);queueEdited=true;renderCinemaQueue();return {ok:true,removed:[...new Set(hit.map(nameOf))],count:app.playerQueue.length};
      }
      if(!works.length)return {ok:false,error:'Say in refs which titles. Use find first.'};
      const session=app.currentPlayback,rows=[];for(const w of works)rows.push(...await playableRows(listRow(w)));if(app.currentPlayback!==session)return {ok:false,error:'Something else is playing now.'};
      const added=assignQueue(rows);if(!added.length)return {ok:false,error:'There is nothing to play in that title.'};const at=queueCursor(),place=act==='queue_next'&&at>=0?at+1:app.playerQueue.length;if(at<0&&!nextDetached)nextDetached=added[0].queueKey;
      app.playerQueue=[...app.playerQueue.slice(0,place),...added,...app.playerQueue.slice(place)];queueEdited=true;renderCinemaQueue();return {ok:true,added:works.map(w=>w.name||w.sources[0].name),count:app.playerQueue.length};
    }
    if(act==='names')return {ok:true,playlists:playlistProjects.map(p=>({name:p.name,titles:p.rows.length}))};
    const known=listNamed(name)||(!name&&playlistProjects.length===1?playlistProjects[0]:null),names=playlistProjects.map(p=>p.name),again=()=>{if(app.view==='playlist')renderPlaylistStudio();};
    if(act==='create'||act==='add'&&!known&&name){
      if(act==='create'&&playlistProjects.some(p=>aliasKey(p.name)===aliasKey(name)))return {ok:false,error:'There is already a playlist of this name. Use add.'};if(!name)return {ok:false,error:'Ask the person for a name.'};if(!works.length)return {ok:false,error:'A playlist needs at least one title. Find titles first and give their refs.'};
      const id=crypto.randomUUID(),rows=works.map(listRow).reduce(addSelection,[]);writePlaylistProjects(upsertProject(playlistProjects,{id,name,rows}),id);again();return {ok:true,playlist:name,created:true,count:rows.length,rows:works};
    }
    if(!known)return {ok:false,error:'There is no playlist of that name.',playlists:names};
    if(act==='add'){if(!works.length)return {ok:false,error:'Say in refs which titles. Use find first.'};const rows=works.map(listRow).reduce(addSelection,known.rows);if(rows.length===known.rows.length)return {ok:true,playlist:known.name,note:'It was already in the list.'};writePlaylistProjects(upsertProject(playlistProjects,{id:known.id,name:known.name,rows}),known.id);again();return {ok:true,playlist:known.name,added:rows.length-known.rows.length,count:rows.length};}
    const drop=()=>{writePlaylistProjects(removeProject(playlistProjects,known.id),'');again();};
    if(act==='delete'){drop();return {ok:true,deleted:known.name};}
    if(act==='remove'){
      const gone=known.rows.filter(r=>works.some(w=>w.type===r.type&&w.sources.some(s=>String(s.id)===r.id))||title&&sameTitle(r.name,title));if(!gone.length)return {ok:false,error:'That title is not in this playlist.',titles:known.rows.slice(0,40).map(r=>r.name)};
      const rows=known.rows.filter(r=>!gone.includes(r));if(rows.length)writePlaylistProjects(upsertProject(playlistProjects,{id:known.id,name:known.name,rows}),known.id);else drop();again();return {ok:true,playlist:known.name,removed:gone.map(r=>r.name),count:rows.length};
    }
    if(act==='play'){const rows=[];for(const r of known.rows)rows.push(...await playableRows(r).catch(()=>[]));if(!rows.length)return {ok:false,error:'Nothing in this playlist can be played now.'};const list=assignQueue(rows);await playRow(list[0],list);return {ok:true,playing:known.name,count:list.length};}
    const items=new Map();for(const k of new Set(known.rows.map(r=>r.profile+'|'+r.type))){const [owner,type]=[k.slice(0,k.lastIndexOf('|')),k.slice(k.lastIndexOf('|')+1)];items.set(k,new Map((app.profiles.some(p=>p.id===owner)?await getCatalog(type,'',owner).catch(()=>[]):[]).map(x=>[String(x.id),x])));}
    return {ok:true,playlist:known.name,count:known.rows.length,rows:known.rows.slice(0,30).map(r=>({type:r.type,name:r.alias||r.name,sources:[{...(items.get(r.profile+'|'+r.type)?.get(r.id)||{id:r.id,name:r.name}),type:r.type,profile:r.profile}],facts:{}}))};
  },
  async back(){
    const dialog=[...document.querySelectorAll('dialog[open]')].at(-1),menu=document.querySelector(':popover-open');
    if(menu)menu.hidePopover();else if(dialog)dialog.close();else if(!$('#profileModal').classList.contains('hidden'))closeProfiles();
    else if(cinemaOpen()&&!miniMode){ducked=null;closePlayer();}else if(!$('#detailsModal').classList.contains('hidden')){if(!film.stepBack())closeDetails();}
    else if(!$('#globalResults').hidden){$('#searchInput').value='';hideGlobalResults();}else if(app.view!=='home')await setView('home');else return {ok:false,error:'This is the first page.'};
    return {ok:true};
  },
  async refresh(){const b=$('#mainView [data-action=refresh],[data-action=refresh]');if(b)b.click();else await setView(app.view);return {ok:true};},
  async search(words){
    const q=String(words||'').trim();if(!q)return {ok:false,error:'Say what to search for.'};
    if(cinemaOpen()&&!miniMode){ducked=null;closePlayer();}if(!$('#detailsModal').classList.contains('hidden'))closeDetails(true);
    $('#searchInput').value=q;await Promise.race([showGlobalResults(),new Promise(done=>setTimeout(done,6000))]);
    return {ok:true,total:globalChoices.length,first:globalChoices.slice(0,10).map(r=>r.name),note:'The results are on the screen. To open one use look and press.'};
  },
  showAll(rows,title){
    const box=$('#globalResults');hideGlobalResults();globalChoices=rows.map(g=>{const s=g.sources[0];return {kind:'media',name:plainTitle(g.name||s.name),group:g,data:{...s,type:g.type,matchedCast:g.facts?.actor||'',year:s.year||g.facts?.year||''},snippet:g.facts?.actor||'',key:['m',s.profile,g.type,s.id].join(':'),category:typeLabel(g.type)};});
    globalShown=100;const rev=globalRevision;box.textContent='';const reconcile=createCardReconciler(box,()=>''),draw=redrawResults=()=>{if(rev!==globalRevision)return;const more=globalChoices.length>globalShown?'<p class="empty-note results-more"></p>':'';reconcile(globalChoices,false,resultButtons(globalChoices,'global-choice'),more);moreResults.disconnect();const tail=box.querySelector('.results-more');if(tail)moreResults.observe(tail);};
    if(cinemaOpen()&&!miniMode){ducked=null;closePlayer();}if(!$('#detailsModal').classList.contains('hidden'))closeDetails(true);
    box.hidden=false;$('#mainView').hidden=true;draw();scrollTo({top:0,behavior:'instant'});$('#searchInput').placeholder=title||label('ابحث في التطبيق');
  },
  async download(row,season,episode){
    const s=row.sources[0];if(row.type==='live')return {ok:false,error:'A channel cannot be downloaded.'};selectSourceProfile(s.profile);
    if(row.type==='movie'){await downloadOne('movie',String(s.id),s.extension||'mp4',s.name,s);return {ok:true,downloading:row.name||s.name};}
    const from=(season&&row.sources.find(x=>seasonParts(x.name).number===season))||s,rows=await playableRows({...from,type:'series'}),part=seasonParts(from.name).number;
    if(episode){const hit=rows.find(r=>(!season||Number(r.season)===season||part===season)&&Number(r.episode)===episode);if(!hit)return {ok:false,error:'That episode is not in the library.'};await downloadOne('series',String(hit.id),hit.ext,hit.label,from);return {ok:true,downloading:hit.label};}
    await openWorkSource(from,row);for(let i=0;i<40&&!app.currentInfo?.episodes;i++)await new Promise(done=>setTimeout(done,150));
    const seasons=Object.keys(app.currentInfo?.episodes||{});if(season&&seasons.includes(String(season)))app.activeSeason=String(season);else if(season&&part!==season)return {ok:false,error:'That season is not in the library.',seasons};
    await downloadSeason(!season);return {ok:true,downloading:season?'season '+season:'all seasons'};
  },
  async follow(row){
    if(row.type!=='series')return {ok:false,error:'Only series can be followed.'};await openWorkSource(row.sources[0],row);
    for(let i=0;i<40;i++){const b=$('#detailsContent [data-action=follow-toggle]');if(b){b.click();await new Promise(done=>setTimeout(done,200));return {ok:true,followed:Boolean(watching(row.sources[0].id))};}await new Promise(done=>setTimeout(done,150));}
    return {ok:false,error:'The page of the series did not open.'};
  },
  accounts(){openProfiles();return {ok:true,subscriptions:app.profiles.length,note:'Adding one needs its address and password, which the person writes by hand.'};},
  /** Accounts are matched here; their names are not sent anywhere. */
  async account(words){
    const w=aliasKey(words||''),n=Number(String(words||'').match(/\d+/)?.[0]),list=app.profiles,hit=list.find(p=>w&&aliasKey(p.name)===w)||list.find(p=>w.length>1&&(aliasKey(p.name).includes(w)||w.includes(aliasKey(p.name))))||list[n-1];
    if(!hit)return {ok:false,error:'No subscription has that name.',subscriptions:list.length,now:list.findIndex(p=>p.id===app.activeProfile)+1};
    const pick=$('#profileSelect');pick.value=hit.id;pick.dispatchEvent(new Event('change',{bubbles:true}));return {ok:true,number:list.indexOf(hit)+1};
  },
  setting(key,words){
    if(!(key in DEFAULT_SETTINGS))return {ok:false,error:'Unknown setting.'};const was=settings[key],v=String(words??'').trim();
    const value=typeof DEFAULT_SETTINGS[key]==='boolean'?/^(?:on|true|yes|1|شغل|افتح|ايوه|أيوه)$/i.test(v)?true:/^(?:off|false|no|0|اقفل|وقف|لا)$/i.test(v)?false:null:typeof DEFAULT_SETTINGS[key]==='number'?Number(v):v;
    const next=normalizeSettings({...settings,[key]:value});if(value===null||next[key]!==value&&typeof value!=='number'||Number.isNaN(value))return {ok:false,error:'That value does not fit this setting.',now:was};
    if(key==='volume'&&cinemaOpen())return playerAct('volume',next.volume);
    Object.assign(settings,next);persistSettings();if(app.view==='settings')renderSettings();
    // Said on the screen too, so that nothing changes behind the person's back.
    if(was!==settings[key]){const row=SETTINGS_GROUPS.flatMap(g=>g.fields).find(f=>f[0]===key);if(row)toast(label(row[1])+(typeof settings[key]==='boolean'?' · '+(settings[key]?smartText('شغال','On'):smartText('مقفول','Off')):''));}
    return {ok:true,setting:key,from:was,now:settings[key]};
  }
};
/** The daily look: what is new, what is missing, and what needs attention. The assistant tells it; a small card says that it is there. */
const daily=dailyCheck({request,extra:async r=>{
    await checkFollows().catch(()=>{});const accounts=r.accounts||[];
    return {episodes:follows(app.activeProfile).filter(s=>s.fresh?.length&&pendingEpisodes(s).some(x=>s.fresh.includes(x.key))).map(s=>s.name).filter(Boolean),
      ending:accounts.filter(a=>a.days!==null&&a.days>=0&&a.days<=15).map(a=>({name:a.name,days:a.days})),down:accounts.filter(a=>a.failed).map(a=>a.name)};
  },
  async onNews(r){const words=newsWords(r,{text:smartText,number});void request('/api/library/fill',{method:'POST'}).catch(()=>{});if(!words)return;showDay(words);}});
function showDay(words){
  document.querySelector('.day-card')?.remove();const card=document.createElement('aside');card.className='day-card';card.setAttribute('role','status');
  card.innerHTML=`<span class="talk-orb" aria-hidden="true"><i></i><i></i><i></i><i></i></span><div><strong>${e(smartText('عندي ليك أخبار النهارده','I have news for you today'))}</strong><p dir="auto">${e(words)}</p><div><button type="button" class="btn btn-primary" data-day="tell">${e(smartText('احكيلي','Tell me'))}</button><button type="button" class="btn btn-ghost" data-day="later">${e(smartText('بعدين','Later'))}</button></div></div>`;
  card.addEventListener('click',ev=>{const b=ev.target.closest('[data-day]');if(!b)return;card.remove();if(b.dataset.day==='tell')void smart.tellNews();});document.body.append(card);
}
const smart=installAssistant({sports,news:daily,control:appControl,accounts:()=>app.profiles.map(p=>p.name),request,escape:e,icon,text:smartText,number,toast,settings:()=>settings,player:{now:nowPlaying,act:playerAct,duck:duckPlayer},goTo:setView,
  image:s=>historyArt(s.profile?corrected(s,s.type,s.profile):s),openSettings:()=>smart.settings(),openWork:(s,group)=>openWorkSource(s,group),mark:img=>film.mark(img),
  opened:()=>{const d=!$('#detailsModal').classList.contains('hidden')&&app.currentDetail;return d&&['movie','series'].includes(d.type)?{type:d.type,name:d.item.name,sources:[{...d.item,type:d.type,profile:d.owner}],facts:{},resume:Boolean(resumeRecord({type:d.type,item:d.item},app.progressMeta,app.seriesProgress))}:null;},closeWork:()=>closeDetails(true),
  play:(s,group)=>{takeSource(s,group);return play(s,s.type,s.id,s.extension);},
  /** Goes on where the person stopped, in the copy that they were watching. */
  resume:async row=>{const kept=s=>row.type==='series'?app.seriesProgress[s.profile+':'+s.id]:app.progressMeta[s.profile+':'+row.type+':'+s.id],s=row.sources.filter(kept).sort((a,b)=>(kept(b).updated||0)-(kept(a).updated||0))[0]||[...row.sources].sort((a,b)=>(seasonParts(a.name).number||1)-(seasonParts(b.name).number||1))[0];takeSource(s,row);return playLibraryItem(s,row.type,true);},
  recent:()=>app.recent.filter(r=>r.item&&app.profiles.some(p=>p.id===r.profile)).flatMap(r=>{const at=resumeRecord(r,app.progressMeta,app.seriesProgress);return at?[{type:r.type,name:r.item.name,sources:[{...r.item,type:r.type,profile:r.profile}],facts:{},resume:true,stopped:watchLine(at)}]:[];}),
  favorite:(s,type)=>{selectSourceProfile(s.profile);toggleFavorite(type,s);return Boolean(app.favorites[keyFor(type,s.id)]);},
  episodes:async s=>{const rows=await playableRows({...s,type:'series'});return rows.map(r=>({season:r.season,episode:r.episode,play:()=>{takeSource(s,null);return playRow(r,rows);}}));},
  seasonOf:s=>seasonParts(s.name).number,ordinary:(q,update,signal)=>findEverything(q,update,{signal,mediaOnly:true}),country:code=>libraryName()('region',code),
  enter(){$('#searchInput').value='';hideGlobalResults();$('#mainView').inert=true;$('#searchInput').placeholder=smartText('رد على المساعد…','Answer the assistant…');},leave(){$('#mainView').inert=false;$('#searchInput').value='';$('#searchInput').placeholder=label('ابحث في التطبيق');}});
smart.settings=async()=>{await setView('settings');await new Promise(done=>setTimeout(done,120));const section=$('#assistantSettings');if(!section)return;const title=section.querySelector('h2').textContent;[...document.querySelectorAll('.settings-jump button')].find(b=>b.textContent.trim()===title)?.click();section.scrollIntoView({block:'start'});};
const backups=backupSettings({escape:e,icon,text:smartText,number});
const assistant=assistantSettings({request,escape:e,icon,label,text:smartText,number,toast,confirm:showPicker,smart});
$('#smartOpen').addEventListener('click',()=>{const q=$('#searchInput').value.trim();$('#searchInput').value='';if(q)void smart.ask(q);else smart.wake();});
$('#searchInput').addEventListener('keydown',ev=>{
 const typed=$('#searchInput').value.trim();
 // A title is looked up; a request, or anything said while the conversation is open, goes to the assistant.
 if(ev.key==='Enter'&&!ev.isComposing&&typed&&(smart.isOpen()||ev.ctrlKey||globalCursor<0&&isRequest(typed))){ev.preventDefault();$('#searchInput').value='';void smart.ask(typed);return;}
 if(ev.key==='Escape'&&(!$('#globalResults').hidden||$('#searchInput').value)){ev.preventDefault();ev.stopPropagation();$('#searchInput').value='';hideGlobalResults();return;}
 if(ev.key==='Enter'&&!globalChoices.length&&!$('#globalResults').hidden&&$('#globalResults').getAttribute('aria-busy')==='false'){ev.preventDefault();$('#searchInput').value='';return smart.ask(typed);}
 if(!globalChoices.length)return;
 if(ev.key==='Enter'){ev.preventDefault();chooseSearch(globalChoices[Math.max(0,globalCursor)]).catch(err=>toast(err.message,true));return;}
 if(!['ArrowDown','ArrowUp'].includes(ev.key))return;
 ev.preventDefault();globalCursor=Math.max(0,Math.min(Math.min(globalChoices.length,globalShown)-1,globalCursor+(ev.key==='ArrowDown'?1:-1)));
 const opt=$('#global-choice-r-'+globalCursor);$('#searchInput').setAttribute('aria-activedescendant',opt.id);for(const row of $('#globalResults').children)row.setAttribute('aria-selected',String(row===opt));opt.scrollIntoView({block:'nearest'});
});

function showPicker(title,html){const dialog=$('#libraryPicker');$('#pickerTitle').textContent=label(title);$('#pickerBody').innerHTML=html;if(!dialog.open){if(app.nativeEmbedded)window.novaDesktop?.showNativeVideo?.(false).catch(()=>{});dialog.showModal();}const first=$('#pickerBody input:not([type=hidden]),#pickerBody select,#pickerBody button');first?.focus();}
$('#libraryPicker').addEventListener('close',()=>{pickerGeneration++;pickerChoices=[];if(app.nativeEmbedded)window.novaDesktop?.showNativeVideo?.(true).catch(()=>{});});
function detailPicker(rows=null){
 const d=app.currentDetail;if(!rows&&!d)return;detailTarget=rows||[{...d.item,type:d.type,profile:app.activeProfile}];
 showPicker('أضف إلى بلايليست',`<label>${e(label('القائمة'))}<select id="targetProject"><option value="">${e(label('قائمة جديدة'))}</option>${playlistProjects.map(p=>`<option value="${e(p.id)}">${e(p.name)}</option>`).join('')}</select></label><label id="targetNameLabel">${e(label('اسم القائمة'))}<input id="targetProjectName" maxlength="90" autocomplete="off"></label><button class="btn btn-primary" data-action="detail-list-save">${e(label('إضافة'))}</button>`);
}
async function playableRows(item){
 const owner=item.profile||app.activeProfile,id=String(item.id);
 if(item.offline||owner==='offline')return [offlineQueueRow(item)];
 const p=app.profiles.find(x=>x.id===owner);
 if(item.type==='series'&&p?.kind!=='m3u'){
  const info=await request(makeUrl('/api/info',{type:'series',id,profile:owner}));const eps=flattenEpisodes(info.episodes||{});
  const ordered=item.episodeMode==='custom'?item.episodeOrder.map(e=>eps.find(x=>String(x.id)===String(e.id))).filter(Boolean):eps;
  return queueFromCatalog('series',item,id,ordered,[]).filter(row=>ordered.length).map(row=>({...row,profile:owner,episodeEntries:eps}));
 }
 const source=item.extension?item:(await getCatalog(item.type,'',owner)).find(r=>String(r.id)===id)||item;
 return [{profile:owner,id,type:item.type,item:source,ext:source.extension||(item.type==='live'?'m3u8':'mp4'),label:item.alias||item.name}];
}
async function playRow(row,list){
 selectSourceProfile(row.profile);
 return play(row.item,row.type,row.id,row.ext,{profile:row.profile,queue:list||[row],queueKey:row.queueKey,episodeEntries:row.episodeEntries||[],explicitResume:false});
}
async function studioPlay(){
 const rows=[];for(const item of extractQueue)rows.push(...await playableRows(item));
 if(!rows.length)throw Error(label('القائمة فارغة'));
 const list=assignQueue(rows);await playRow(list[0],list);
}
function openQueuePicker(){
 showPicker('إضافة فيديو',`<label class="offline-filter">${icon('search')}<input id="queuePickerQuery" type="search" placeholder="${e(label('ابحث في التطبيق'))}"></label><div id="queuePickerChoices" class="picker-results"></div>`);
 searchQueuePicker();
}
function searchQueuePicker(){
 clearTimeout(queueDelay);
 const gen=++pickerGeneration,box=$('#queuePickerChoices');if(!box)return;
 findEverything($('#queuePickerQuery').value,rows=>{if(gen!==pickerGeneration||!box.isConnected)return;pickerChoices=rows;box.innerHTML=resultButtons(rows,'queue-choice')||`<p>${e(label('لا توجد نتائج'))}</p>`;},{mediaOnly:true});
}
function updateCheckedQueue(){
 const button=$('#removeCheckedQueue');
 button.hidden=!checkedQueueKeys.size;
 button.textContent=label('حذف المحدد')+' ('+checkedQueueKeys.size+')';
}
const queueListElement=$('#cinemaQueueList');
queueListElement.addEventListener('change',event=>{
 if(!event.target.matches('[data-queue-check]'))return;
 const key=event.target.closest('[data-queue-key]').dataset.queueKey;
 if(event.target.checked)checkedQueueKeys.add(key);else checkedQueueKeys.delete(key);
 updateCheckedQueue();
});
function moveQueueKey(key,to){
 const from=app.playerQueue.findIndex(row=>row.queueKey===key);
 if(from<0||to<0||to>=app.playerQueue.length||from===to)return;
 const target=app.playerQueue[to];
 const moving=checkedQueueKeys.has(key)?checkedQueueKeys:new Set([key]);
 if(moving.has(target.queueKey))return;
 const block=app.playerQueue.filter(row=>moving.has(row.queueKey));
 const rest=app.playerQueue.filter(row=>!moving.has(row.queueKey));
 const insert=rest.indexOf(target)+(from<to?1:0);
 app.playerQueue=[...rest.slice(0,insert),...block,...rest.slice(insert)];
 queueEdited=true;
 renderCinemaQueue();
}
queueListElement.addEventListener('keydown',event=>{
 if(!event.target.matches('[data-queue-grip]')||!['ArrowDown','ArrowUp'].includes(event.key))return;
 event.preventDefault();event.stopImmediatePropagation();
 const key=event.target.closest('[data-queue-key]').dataset.queueKey;
 moveQueueKey(key,app.playerQueue.findIndex(row=>row.queueKey===key)+(event.key==='ArrowDown'?1:-1));
 queueListElement.querySelector('[data-queue-key="'+CSS.escape(key)+'"] [data-queue-grip]')?.focus();
},true);
queueListElement.addEventListener('dragstart',event=>{
 if(!event.target.matches('[data-queue-grip]'))return;
 const row=event.target.closest('[data-queue-key]');
 draggedQueueKey=row.dataset.queueKey;
 event.dataTransfer.effectAllowed='move';
 event.dataTransfer.setData('text/plain',draggedQueueKey);
 event.dataTransfer.setDragImage(row,16,20);
});
function clearQueueTarget(){
 queueListElement.querySelector('.queue-drop-target')?.classList.remove('queue-drop-target');
}
queueListElement.addEventListener('dragover',event=>{
 const row=event.target.closest('[data-queue-key]');
 if(!draggedQueueKey||!row)return;
 event.preventDefault();event.dataTransfer.dropEffect='move';
 clearQueueTarget();row.classList.add('queue-drop-target');
});
queueListElement.addEventListener('drop',event=>{
 const target=event.target.closest('[data-queue-key]');
 if(!draggedQueueKey||!target)return;
 event.preventDefault();
 moveQueueKey(draggedQueueKey,app.playerQueue.findIndex(row=>row.queueKey===target.dataset.queueKey));
 draggedQueueKey=null;clearQueueTarget();
});
document.addEventListener('dragend',()=>{draggedQueueKey=null;clearQueueTarget();});
$('#removeCheckedQueue').addEventListener('click',()=>{
 const anchor=app.playerQueue.findIndex(row=>row.queueKey===app.currentPlayback?.queueKey||row.queueKey===nextDetached);
 if(anchor>=0&&checkedQueueKeys.has(app.playerQueue[anchor].queueKey)){
   nextDetached=app.playerQueue.slice(anchor+1).find(row=>!checkedQueueKeys.has(row.queueKey))?.queueKey||null;
 }
 app.playerQueue=app.playerQueue.filter(row=>!checkedQueueKeys.has(row.queueKey));
 checkedQueueKeys.clear();queueEdited=true;renderCinemaQueue();
});
function removeQueueAt(i){
 const row=app.playerQueue[i];if(!row)return;
 checkedQueueKeys.delete(row.queueKey);
 if(row.queueKey===app.currentPlayback?.queueKey||row.queueKey===nextDetached)nextDetached=app.playerQueue[i+1]?.queueKey||null;
 app.playerQueue=app.playerQueue.filter((_,n)=>i!==n);queueEdited=true;renderCinemaQueue();
}
document.addEventListener('change',ev=>{if(ev.target.id==='targetProject')$('#targetNameLabel').hidden=Boolean(ev.target.value);});
document.addEventListener('input',ev=>{
 if(ev.target.id==='offlineQuery'){offlineLimit=80;offlineQuery=ev.target.value;paintOffline();}
 if(ev.target.id==='queuePickerQuery'){clearTimeout(queueDelay);queueDelay=setTimeout(searchQueuePicker,160);}
});
document.addEventListener('click',async ev=>{
 const citation=ev.target.closest('a.metadata-link');if(citation&&window.novaDesktop?.metadataSource){ev.preventDefault();window.novaDesktop.metadataSource(citation.href).catch(err=>toast(err.message,true));return;}
 const node=ev.target.closest('button');if(!node)return;const action=node.dataset.action;
 try{
  if(node.hasAttribute('data-global-choice'))return await chooseSearch(globalChoices[+node.dataset.globalChoice]);
  if(node.hasAttribute('data-cinema-remove'))return removeQueueAt(+node.dataset.cinemaRemove);
  if(node.hasAttribute('data-queue-choice')){
   const r=pickerChoices[+node.dataset.queueChoice];if(!r)return;const session=app.currentPlayback;node.disabled=true;
   const rows=r.kind==='episode'?[{...r.data,type:'series',item:{id:r.data.parentId,name:r.data.series}}]:await playableRows(r.kind==='offline'?{...r.data,offline:true}:r.data);
   if(app.currentPlayback!==session)return;
   const added=assignQueue(rows);if(!added.length)throw Error(label('لا توجد فيديوهات متاحة'));if(queueCursor()<0&&!nextDetached)nextDetached=added[0].queueKey;
   app.playerQueue=[...app.playerQueue,...added];queueEdited=true;$('#libraryPicker').close();renderCinemaQueue();return;
  }
  if(action==='activate-account'){$('#profileSelect').value=node.dataset.id;$('#profileSelect').dispatchEvent(new Event('change'));renderProfiles();return;}
  if(action==='refresh-account'){node.disabled=true;try{const p=await request('/api/subscriptions/refresh',{method:'POST',body:JSON.stringify({id:node.dataset.id})});app.profiles=app.profiles.map(x=>x.id===p.id?p:x);showExpiry();renderProfiles();window.novaDesktop?.checkRenewals?.();}finally{node.disabled=false;}return;}
  if(action==='ratings-coverage'||action==='ratings-bulk'){const target=$('#coverageState');if(!target)return;try{if(action==='ratings-bulk'){target.textContent='جاري تنزيل جدول IMDb…';await request('/api/ratings/imdb',{method:'POST'});}else await request('/api/search/story-index',{method:'POST'});const x=await request('/api/ratings/coverage');target.textContent='عناوين المكتبة '+number(x.total)+' · تم فحص '+number(x.checked)+' · بتقييم منشور '+number(x.rated);}catch(err){target.textContent=err.message;}return;}
  if(action==='library-mode'){libraryMode=node.dataset.mode;return await setView('unified');}
  if(action==='offline-more'){offlineLimit+=80;return paintOffline();}
  if(action==='offline-pick'||action==='offline-refresh'||action==='offline-keep'){
   if(!window.novaDesktop?.offlinePick)throw Error(label('افتح نسخة ويندوز لإدارة الملفات'));
   node.disabled=true;
   try{if(action==='offline-pick')await window.novaDesktop.offlinePick(node.dataset.kind,offlineUI.currentFolder());
   if(action==='offline-keep')await window.novaDesktop.offlineKeep(node.dataset.id);
   if(action==='offline-refresh'){const missing=await window.novaDesktop.offlineRefresh();if(missing.length)toast(label('تعذر الوصول إلى المجلد')+' '+missing.join('، '),true);}
   if(libraryMode==='offline'&&app.view==='unified')await openOffline();}finally{node.disabled=false;}
   return;
  }
  if(action==='offline-play'){const list=assignQueue(offlineItems().map(offlineQueueRow)),row=list.find(x=>x.id===node.dataset.id);if(row)return await playRow(row,list);}
  if(action==='detail-to-list')return detailPicker();
  if(action==='detail-list-save'){
   const existing=playlistProjects.find(x=>x.id===$('#targetProject').value),name=existing?.name||$('#targetProjectName').value.trim();
   if(!name){$('#targetProjectName').focus();throw Error(label('اكتب اسم القائمة'));}
   const id=existing?.id||crypto.randomUUID(),rows=detailTarget.reduce(addSelection,existing?.rows||[]);
   writePlaylistProjects(upsertProject(playlistProjects,{id,name,rows}),id);$('#libraryPicker').close();toast(label('تم الحفظ')+' · '+name);return;
  }
  if(action==='index-episodes'){const state=await request('/api/episode-index',{method:'POST'});toast(label('فهرسة أسماء الحلقات')+' · '+state.done+'/'+state.total);return;}
  if(action==='studio-play')return await studioPlay();
  if(action==='queue-add')return openQueuePicker();
  if(action==='queue-clear'){checkedQueueKeys.clear();app.playerQueue=[];queueEdited=true;nextDetached=null;renderCinemaQueue();}
 }catch(err){toast(err.message,true);}
});


(async () => {
  try { scrubLegacyLocalPlaybackUrls(); applySettings(); await verifyAzureRuntime();
    const metadataReady=workData.hydrate().catch(()=>toast('تعذّر تحميل بعض بيانات المكتبة. احتفظنا بالبيانات القديمة.',true));
    await hydratePlaybackProgress(); await refreshProfiles();
    await metadataReady;
    await setView('home'); }
  catch (err) { toast(err.message, true); renderNoProfile(); }
})();


// The visible release stamp helps detect an old Electron process or stale source folder.
async function verifyAzureRuntime(){
  const badge = $('#azureBuildStamp');
  if(!badge) return;
  const release = AZURE_UI_RELEASE;
  badge.textContent = `INFINITY ${release} · NEW UI`;
  if (!window.novaDesktop?.getBuildInfo) return;
  try {
    const info = await window.novaDesktop.getBuildInfo();
    if(info?.version !== release) {
      badge.textContent = `UI ${release} / EXE ${info?.version||'UNKNOWN'} · VERSION MISMATCH`;
      badge.classList.add('azure-build-mismatch');
      toast(`Version mismatch: UI ${release}, EXE ${info?.version||'?'} — close other Infinity instances and rebuild.`,true);
    } else {
      badge.textContent = `INFINITY ${release} · ${info.packaged?'WINDOWS EXE':'DEVELOPMENT'}`;
    }
  } catch (error) {
    badge.textContent = `INFINITY ${release} · VERSION CHECK UNAVAILABLE`;
  }
}
// SeriesCraft convenience: paste an Xtream get.php URL to fill the three fields.
$('#profileUrl').addEventListener('change',ev=>{
  if($('#profileKind').value!=='xtream')return;
  try {const url=new URL(ev.target.value);if(!/\/get\.php$/i.test(url.pathname))return;
    const user=url.searchParams.get('username'),password=url.searchParams.get('password');
    if(user&&password){$('#profileUser').value=user;$('#profilePassword').value=password;ev.target.value=url.origin;toast('تم استخراج رابط Xtream وبيانات الاشتراك من get.php');}
  }catch{}
});

// Drag-and-drop is complemented by up/down controls for keyboard and accessibility users.
document.addEventListener('dragstart', event=>{
  const row=event.target.closest?.('[data-queue-key]'); if(!row)return;
  extractDraggingKey=row.dataset.queueKey;
  event.dataTransfer.effectAllowed='move';
  event.dataTransfer.setData('text/plain',extractDraggingKey);
  row.classList.add('dragging');
});
document.addEventListener('dragover',event=>{
  const row=event.target.closest?.('[data-queue-key]');if(!row||!extractDraggingKey)return;
  event.preventDefault();event.dataTransfer.dropEffect='move';
  document.querySelectorAll('.playlist-queue-row.drag-target').forEach(x=>x.classList.remove('drag-target'));
  if(row.dataset.queueKey!==extractDraggingKey)row.classList.add('drag-target');
});
document.addEventListener('drop',event=>{
  const row=event.target.closest?.('[data-queue-key]');if(!row||!extractDraggingKey)return;
  event.preventDefault();saveExtractQueue(moveSelection(extractQueue,extractDraggingKey,row.dataset.queueKey));
  extractDraggingKey='';
  document.querySelectorAll('.playlist-queue-row.drag-target').forEach(x=>x.classList.remove('drag-target'));
});
document.addEventListener('dragend',()=>{
  extractDraggingKey='';document.querySelectorAll('.playlist-queue-row.dragging,.playlist-queue-row.drag-target').forEach(x=>x.classList.remove('dragging','drag-target'));
});

// Localize inserted UI controls. Playback clock ticks must not traverse the library.
const localeRoots=new Set();
let localeScheduled=false;
const azureLocaleObserver=new MutationObserver(records=>{
  if(settings.language==='ar')return;
  for(const record of records){
    if(record.target.parentElement?.closest('.art-video-player,.cinema-timeline,.media-card,[dir="auto"]'))continue;
    for(const node of record.addedNodes){
      const root=node.nodeType===1?node:node.parentElement;
      if(root?.isConnected && !root.closest('.art-video-player,.media-card,[dir="auto"]'))localeRoots.add(root);
    }
  }
  if(localeScheduled || !localeRoots.size)return;
  localeScheduled=true;queueMicrotask(()=>{
    localeScheduled=false;
    for(const root of localeRoots)if(root.isConnected && !localeRoots.has(root.parentElement))translateInterface(root,settings.language);
    localeRoots.clear();
  });
});
azureLocaleObserver.observe(document.body,{childList:true,subtree:true});
// Catch-up requests from the TV guide module (azure-epg-656.js).
// detail: {channel, start, duration, title, when, startTs} to play a recording, or {channel, live:true} to go back live.
window.addEventListener('azure:catchup',ev=>{
  const d=ev.detail||{},cur=app.currentPlayback,channel=String(d.channel||'');
  const pool=[cur?.catchup?.liveItem,cur?.type==='live'?cur.item:null,...(app.view==='live'?app.items:[]),...(app.homeLists?.live||[])].filter(Boolean);
  const base=pool.find(x=>String(x.id)===channel);
  if(!base){toast(label('افتح القناة الأول وبعدين اختار البرنامج'),true);return;}
  if(d.live)return play(base,'live',base.id,base.extension).catch(err=>toast(err.message,true));
  const item={id:'catchup-'+channel+'-'+d.startTs,name:String(d.title||base.name),logo:base.logo||'',extension:'m3u8'};
  play(item,'movie',item.id,'m3u8',{queue:[],catchup:{channel,start:String(d.start),duration:Number(d.duration),title:item.name,when:String(d.when||''),channelName:base.name,liveItem:base,startTs:Number(d.startTs)}}).catch(err=>toast(err.message,true));
});
daily.start();
