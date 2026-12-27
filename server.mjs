import {createParty,partyNetworks} from './desktop/party.mjs';
import {keptCertificate} from './desktop/self-cert.mjs';import {partyCloud} from './desktop/party-cloud.mjs';
let party, openingParty=false;
import {decoderTiming} from './desktop/decoder-timing.mjs';
import {openWorkStore} from './desktop/work-store.mjs';
import {compileSearch} from './public/shared/search-plan.js';
import {readAccount,editable,accountView} from './desktop/subscriptions.mjs';
import {identities} from './desktop/title-identity.mjs';
import {localMeaning,canon} from './public/shared/multilingual.js';
import {discoveryIntent as parseQuery} from './public/shared/discovery-intent.js';
import {seriesFamily} from './desktop/series-family.mjs';
import {castNames} from './public/shared/cast-search.js';
import {providerAddress,playlistAddress,xtreamBase} from './desktop/provider-address.mjs';
import {normalizeSearchText} from './public/shared/nova-search.js';
import {episodeSearch} from './desktop/episode-search.mjs';
import {publicMetadata} from './desktop/public-metadata.mjs';
import {castPhotos,workTitle} from './desktop/cast-photos.mjs';
import {actorNames} from './desktop/actor-names.mjs';
import {titleArt} from './desktop/title-art.mjs';
import {createLivePlayer} from './desktop/live-stream.mjs';
import {driveLibrary} from './desktop/drive-library.mjs';
import {createOfflineLibrary} from './desktop/offline-library.mjs';
import {browseWorks,clearUnified,rememberFilm} from './desktop/unified-catalog.mjs';
import {parseDownloadPlaylist,mediaEntry,mediaUrl} from './desktop/playlist-import.mjs';
import {rename} from 'node:fs/promises';
import http from 'node:http';
import { readFile, writeFile, mkdir, chmod, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, join, extname, dirname, relative, isAbsolute, sep } from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { readXmltv, programmesFor, channelKey } from './desktop/xmltv.mjs';
import {sportsBoard} from './desktop/sports-board.mjs';
import {matchReminders} from './desktop/sports-remind.mjs';
import {sportsTables} from './desktop/sports-tables.mjs';
import {crestStore} from './desktop/crests.mjs';
import { spawn } from 'node:child_process';
import { normalizeXtreamItems, flattenEpisodes, isDirectDownloadExtension, episodeFilename, safeFilename } from './public/shared/nova-core.js';
import { playlistText } from './public/shared/playlist-export.js';
import { createCatalogIndex } from './desktop/catalog-index.mjs';
import { searchCatalog } from './public/shared/nova-search.js';
import { sanitizeUnifiedItem } from './public/shared/unified-library.js';
import {localizedStories} from './desktop/localized-story.mjs';
import {seekCache,sweepStaleSeekCaches} from './desktop/seek-cache.mjs';
import {transferMedia} from './desktop/media-range.mjs';
import {appleSupport} from './desktop/tv-receivers.mjs';
import {tvOutput} from './desktop/tv-output.mjs';
import {realtimeOffer} from './desktop/realtime-voice.mjs';
import {voiceOptions,cloudVoice} from './desktop/voice-cloud.mjs';
import {localQueryPlanner} from './desktop/query-planner.mjs';
import {webDiscovery} from './desktop/web-discovery.mjs';
import {storySearch} from './desktop/story-search.mjs';
import {libraryScan} from './desktop/library-scan.mjs';
import {posterMatch} from './desktop/poster-match.mjs';
import ffmpegTool from './desktop/ffmpeg.cjs';
import {lastFour,dailyUsage,testKey} from './desktop/rating-keys.mjs';
import {chatgptLogin} from './desktop/chatgpt-login.mjs';
import {aiClient} from './desktop/ai-client.mjs';
import {aiService,KEYED} from './desktop/ai-service.mjs';
import {searchWorks,readPlan} from './desktop/smart-search.mjs';
import {titleSources} from './desktop/title-sources.mjs';
import {titleParts} from './desktop/title-match.mjs';
import {mergeScores,bestStory} from './public/shared/content-quality.js';
import {catalogRatings,weigh} from './desktop/catalog-ratings.mjs';
import { createRatingsService } from './desktop/ratings.mjs';
import watchProgressModule from './desktop/watch-progress.cjs';
const { WatchProgressStore } = watchProgressModule;

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(__dirname, 'public');
const PREFERRED_PORT = Number(process.env.PORT || 4173);
let PORT = PREFERRED_PORT; // updated after an available port is selected
const HOST = '127.0.0.1'; // never expose credentials or the stream proxy on the public internet
const DATA_DIR = process.env.NOVA_DATA_DIR || join(os.homedir(), '.nova-iptv');const cloud=()=>partyCloud(join(DATA_DIR,'party-cloud.json'));
// The library index can live beside the app. Accounts and keys stay in DATA_DIR.
const INDEX_DIR = globalThis.__azureIndexDir || DATA_DIR;
const episodeIndex=episodeSearch(join(DATA_DIR,'episode-index-v1.json'));
export const offlineLibrary = createOfflineLibrary(DATA_DIR);
export const googleDrive=driveLibrary(DATA_DIR,{library:offlineLibrary});
const livePlayer=createLivePlayer({fetchSource:safeFetch,rewrite:rewriteM3u,resolveSource:resolveItemRemote,createDecoderInput(p,id,remote,initial){
  const grant=grantExternalPlayback(p,'live',id,'m3u8'),token=new URL(grant).pathname.split('/').pop(),record=externalPlayGrants.get(token);
  const timing=decoderTiming();
  timing.playlist(initial,remote);
  Object.assign(record,{timing,decoderRemote:remote,initialPlaylist:rewriteM3u(initial,remote,p,token)});
  return {url:grant+'/live.m3u8',sample:timing.sample,close:()=>externalPlayGrants.delete(token)};
}});
const airplay=appleSupport(DATA_DIR);
const television=tvOutput({apple:airplay,memory:{read:async()=>JSON.parse(await readFile(join(DATA_DIR,'televisions-v1.json'),'utf8')),write:v=>writeFile(join(DATA_DIR,'televisions-v1.json'),JSON.stringify(v),{mode:0o600})},async sourceFor(item){
  const {profile,type}=item,id=String(item.id||''),ext=String(item.ext||'mp4').toLowerCase();
  const p=profile==='offline'?{id:'offline',kind:'offline'}:findProfile(profile);
  if(!validType(type)||!/^[a-z0-9]{2,5}$/.test(ext))throw Error('مصدر غير صالح');
  if(p.kind==='xtream')vId(id);
  if(p.kind==='offline'&&!(await offlineLibrary.list()).some(r=>r.id===id&&r.available))throw Error('الملف غير متاح');
  if(type==='live'){
    const live=await livePlayer.open(await mediaProvider(p,id),id,ext,item.compatible===true);
    return {url:'http://'+HOST+':'+PORT+live.url,mime:live.format==='hls'?'application/vnd.apple.mpegurl':'video/mp4',live:true,headers:{Cookie:'nova_sid='+sessionToken},close:()=>livePlayer.close(live.key)};
  }
  if(p.kind==='m3u')await resolveItemRemote(p,type,id,ext);
  const url=grantExternalPlayback(p,type,id,ext),grant=new URL(url).pathname.split('/').pop(),mime=({m3u8:'application/vnd.apple.mpegurl',m3u:'application/vnd.apple.mpegurl',webm:'video/webm',mkv:'video/x-matroska',ts:'video/mp2t',avi:'video/x-msvideo',mov:'video/quicktime'})[ext]||'video/mp4';
  return {url,mime,live:false,close:()=>externalPlayGrants.delete(grant)};
}});
const PROFILES_FILE = join(DATA_DIR, 'profiles.enc.json');
const KEY_FILE = join(DATA_DIR, 'local.key');
const PROTECTED_KEY_FILE = join(DATA_DIR, 'local.key.protected');
let metadataSource=(...args)=>fetch(...args),keyUsage;
const metadataFetch=(...args)=>{keyUsage?.note(args[0]);return metadataSource(...args);};
export function useMetadataFetch(fn){metadataSource=fn;}
const enrichment=publicMetadata({resolveIdentity:(name,options)=>identityIndex.resolve(name,options),fetchImpl:(...args)=>metadataFetch(...args),file:join(DATA_DIR,'public-metadata-v1.json')});
// Matches of the coming month. Its pages are asked only after the person has opened the section once, and never told who asks.
const crest=crestStore();
const sports=sportsBoard({dir:DATA_DIR,fetchImpl:(...args)=>metadataSource(...args)});
const remind=matchReminders({dir:DATA_DIR,board:sports});
const tables=sportsTables({dir:DATA_DIR,board:sports,fetchImpl:(...args)=>metadataSource(...args)});
/** The matches renew themselves: shortly after the start, every twenty minutes, and sooner after a time without the internet. */
let sportsAt=0;const renewSports=(force=false)=>{if(!force&&Date.now()-sportsAt<(sports.state().trouble?4:19)*60000)return;sportsAt=Date.now();return sports.wanted().then(yes=>yes&&sports.renew()).catch(()=>{});};
setTimeout(renewSports,20000).unref();const sportsTimer=setInterval(()=>void renewSports(),5*60000);sportsTimer.unref();
export const matchNews={
  /** What the person has to be told now. `fresh` first asks for today's page, for a run that Windows woke only for this. */
  async due({goals=true,fresh=false}={}){if(!await sports.wanted())return [];if(fresh)await Promise.race([sports.renew(1).catch(()=>{}),new Promise(ok=>setTimeout(ok,25000))]);
    const list=await remind.due({goals});return Promise.all(list.map(async n=>{const t=n.side===1?n.away:n.home;try{return {...n,crest:t?.logo?(await crest(t.logo)).data:null};}catch{return n;}}));},
  async times(){return await sports.wanted()?remind.times():[];},renew:()=>renewSports(true)
};
const artwork=titleArt({fetchImpl:(...args)=>metadataFetch(...args),file:join(DATA_DIR,'title-art-v1.json')});
const written=actorNames({fetchImpl:(...args)=>metadataFetch(...args),file:join(DATA_DIR,'actor-names-v1.json')});
const faces=castPhotos({fetchImpl:(...args)=>metadataFetch(...args),file:join(DATA_DIR,'cast-photos-v3.json'),identify:({title,type,year})=>identityIndex.resolve(title,{type,year,exact:true,lang:/[\u0600-\u06ff]/.test(title)?'ar':'en'})});
const stories=localizedStories({fetchImpl:(...args)=>metadataFetch(...args),file:join(DATA_DIR,'stories-v1.json')});
let library;
/** The one queue that identifies every title in the library. */
function libraryWorks(){
  return library??=libraryScan({file:join(INDEX_DIR,'library-works-v1.sqlite'),
    sources:titleSources({fetchImpl:(...args)=>metadataFetch(...args),token:()=>ratingKeys.tmdbKey}),
    samePoster:posterMatch({fetchImpl:(...args)=>metadataFetch(...args),ffmpeg:()=>ffmpegTool.findFfmpeg()}),imdbScore:id=>allRatings().imdb(id),onResult:(work,data)=>discoveries().fill(work,data),
    async provider(row){
      const p=profiles.find(x=>x.id===row.profile);if(p?.kind!=='xtream')return null;
      return row.kind==='series'?providerJson(p,'get_series_info',{series_id:row.id},{brief:true}):providerJson(p,'get_vod_info',{vod_id:row.id},{brief:true});
    }});
}
async function warmLibrary(){
  await discoveries().warm().catch(()=>{});
  const works=libraryWorks(),accounts=[...profiles];works.keepProfiles(accounts.map(p=>p.id));
  for(const p of accounts)for(const kind of ['movie','series'])try{await works.seed(p.id,kind,await catalogFor(p,kind,''));}catch{}
  works.start();void people().warm();
}
let warming=null;
/** The daily look over the library: what came since `since`, and what is still missing. */
async function libraryDay(since){
  const works=libraryWorks(),{rows,movies,series}=works.arrived(since),items=new Map(),list=[];
  for(const r of rows){
    const p=profiles.find(x=>x.id===r.profile);if(!p)continue;const key=r.profile+r.kind;if(!items.has(key))items.set(key,new Map((await catalogFor(p,r.kind,'').catch(()=>[])).map(x=>[String(x.id),x])));
    const item=items.get(key).get(r.id);if(item)list.push({type:r.kind,name:r.title||item.name,sources:[{...item,type:r.kind,profile:r.profile}],facts:{year:r.year,rating:r.rating,minutes:r.minutes,story:String(r.plot||'').slice(0,320),actor:r.cast}});
  }
  const p=works.progress(),down=(await refreshSubscriptions().catch(()=>[]));
  return {ready:p.total>0&&!warming,fresh:{count:{movies,series},titles:list},gaps:works.gaps(),accounts:Array.isArray(down)?down:down?.accounts||[]};
}
/** What the library scan knows about the title a page asks for. `unknown` means: do not guess by name. */
async function knownWork(query,wait=true){
  const profile=query.profile,type=query.type,id=query.id;if(!profile||!id||!['movie','series'].includes(type)||!profiles.some(p=>p.id===profile))return null;
  const work=wait?await libraryWorks().now(profile,type,id).catch(()=>null):libraryWorks().get(profile,type,id);
  if(!work)return null;
  return {...work,unknown:!['sure','likely','fixed'].includes(work.state)||work.state==='fixed'&&!work.title};
}
/** Indexing without a window or a web server, for the time after the app is closed. */
export const backgroundIndex={
  start:()=>warming??=warmLibrary().catch(()=>{}).finally(()=>{warming=null;}),
  pause:value=>libraryWorks().pause(value),
  state:()=>({...libraryWorks().status(),meaning:discoveries().pending()}),
  async close(){
    if(library){const works=library;library=null;await works.close();}
    if(ratingDb){ratingDb.close();ratingDb=null;}
    if(discovery){const index=discovery;discovery=null;await index.close();}
    catalogIndex?.close();catalogIndex=null;
  }
};
const lookupArgs=(args,work)=>work&&!work.unknown?{...args,title:(work.state==='fixed'&&work.title||titleParts(args.title,args.type).title).slice(0,150),year:work.year||args.year,imdb:work.imdb||'',tmdb:work.tmdb||''}:args;
let discovery;
function discoveries(){
  if(!discovery)discovery=storySearch({file:join(INDEX_DIR,'discovery-v1.sqlite'),profiles:()=>profiles,catalog:catalogFor});
  return discovery;
}
const SPEECH_FILE=join(DATA_DIR,'speech.enc.json');
let speechOptions={enabled:false,resource:'',key:''},speechSave=Promise.resolve();
// The ChatGPT session and the assistant's settings. The tokens stay in the encrypted file and never reach the page.
// Private files can only be read once the key of this computer is there.
let keyOpened;const keyOpen=new Promise((ok,no)=>{keyOpened={ok,no};});keyOpen.catch(()=>{});
const sealedStore=file=>({read:async()=>{await keyOpen;return existsSync(file)?decrypt(await readFile(file,'utf8')):null;},write:value=>writePrivate(file,encrypt(value))});
const plainStore=file=>({read:async()=>existsSync(file)?JSON.parse(await readFile(file,'utf8')):null,write:value=>writePrivate(file,JSON.stringify(value))});
const aiHosts=process.env.AZURE_AI_TEST_HOST&&/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.AZURE_AI_TEST_HOST)?process.env.AZURE_AI_TEST_HOST:'';
const aiFetch=(...args)=>metadataSource(...args);
const chatgpt=chatgptLogin({store:sealedStore(join(DATA_DIR,'chatgpt.enc.json')),fetchImpl:aiFetch,...(aiHosts?{issuer:aiHosts}:{})});
import {liveModel,hearing} from './desktop/gemini-live.mjs';
import {spokenRules,spokenTools} from './desktop/assistant-chat.mjs';
const assistantKeys=sealedStore(join(DATA_DIR,'assistant-keys.enc.json'));let otherKeys={};
const keysReady=assistantKeys.read().then(v=>{otherKeys=v||{};}).catch(()=>{});
async function saveAssistantKey(source,value){
  await keysReady;if(!['gemini','claude'].includes(source))throw Error('الاختيار غير صالح');
  const key=String(value||'').trim();if(key&&!/^[\w.-]{16,600}$/.test(key))throw Error('راجع المفتاح');
  const next={...otherKeys};if(key)next[source]=key;else delete next[source];await assistantKeys.write(next);otherKeys=next;assistant.clearPause();
}
const assistant=aiService({login:chatgpt,key:source=>(source==='key'?speechOptions.realtimeKey:otherKeys[source])||'',options:plainStore(join(DATA_DIR,'assistant-v1.json')),usage:plainStore(join(DATA_DIR,'assistant-usage-v1.json')),works:libraryWorks,search:searchLibrary,client:aiClient({fetchImpl:aiFetch,...(aiHosts?{api:aiHosts+'/v1',local:aiHosts+'/local',gemini:aiHosts+'/gemini',claude:aiHosts+'/claude'}:{})})});
export const chatgptAccount={connect:(open,options)=>chatgpt.connect(open,options).then(result=>{assistant.clearPause();return result;}),cancel:()=>chatgpt.cancel(),disconnect:()=>chatgpt.disconnect()};
/** The spoken side of the assistant, for the desktop window. The key stays here. */
// Google's list of models changes rarely; asking for it before every conversation only makes the person wait.
let liveKept=null;
export const assistantVoice={
  called:()=>assistant.called(),
  mode:async()=>{await keysReady;const {key,...v}=await assistant.voice();return v;},
  /** What a conversation needs before it can begin. The conversation itself runs beside the window, see voice-line.mjs. */
  async prepare({history,now,tongue,names}={}){
    void people().warm();void discoveries().wake();await keysReady;const v=await assistant.voice();if(v.mode!=='gemini')throw Object.assign(Error(v.reason),{reason:v.reason||'service'});
    if(liveKept?.key!==v.key||liveKept.until<Date.now())liveKept={key:v.key,until:Date.now()+6*3600000,model:await liveModel(v.key,{fetchImpl:aiFetch,...(aiHosts?{list:aiHosts+'/gemini/models?live'}:{})})};
    return {key:v.key,model:liveKept.model,speaker:v.speaker,rules:spokenRules(new Date().getFullYear(),{history,now,name:(await assistant.called()).name,speaker:v.speaker}),tools:spokenTools,ears:hearing(tongue,names),...(aiHosts?{host:aiHosts.replace('http','ws')+'/live'}:{})};
  },
  async ended(used,reason,opened){if(!opened)liveKept=null;await assistant.spoke(used,reason);}
};
import {peopleIndex} from './desktop/people-index.mjs';
let peopleKept;
const people=()=>peopleKept??=peopleIndex({stamp:()=>libraryWorks().progress().checked,async *credits(){yield* libraryWorks().credits();yield* discoveries().credits();}});
const emptySearch=text=>readPlan({type:text.type,people:[text.text],sort:'rating'});
/** Ordinary words: the titles of a person, however the name is written, and titles whose original name has the words. */
async function searchNames(q){
  const intent=parseQuery(q),who=await people().find(intent.text,{part:true}),other=await people().titled(intent.text);
  const byName=who.refs.size?await searchLibrary(emptySearch(intent),who):{rows:[],unsure:[]};
  const byTitle=other.size?await searchLibrary(emptySearch(intent),{refs:new Map([...other].map(r=>[r,'-']))}):{rows:[],unsure:[]};
  const list=r=>[...r.rows,...r.unsure];
  return {known:who.known,names:who.names.slice(0,12),people:list(byName),titles:list(byTitle).map(r=>({...r,facts:{...r.facts,actor:''}}))};
}
async function searchLibrary(plan,given=null){
  const scan=libraryWorks(),who=plan.people.length?given||await people().find(plan.people):null;
  const near=plan.story||plan.like.length?await discoveries().nearness(plan.story||plan.like[0]).catch(()=>new Map()):new Map();
  const found=await browseWorks(profiles,new URLSearchParams({facets:'1'}),catalogFor,(profile,type)=>scan.facts(profile,type),(groups,{factOf,ownOf})=>{
    return searchWorks(groups,plan,{factOf,ownOf,near,limit:who?3000:400,credited:who&&(s=>who.refs.get(s.profile+'|'+s.type+'|'+s.id))});
  });
  const s=scan.progress();return {...found,indexed:s.total?s.checked/s.total:0};
}
const speechStatus=()=>({mode:speechOptions.mode||(speechOptions.enabled?'cloud':'local'),realtimeConfigured:Boolean(speechOptions.realtimeKey),enabled:speechOptions.enabled,resource:speechOptions.resource,configured:Boolean(speechOptions.key)});
export const desktopSpeech={mode:()=>'local',offer:(sdp,lang,signal)=>realtimeOffer(speechOptions.realtimeKey,sdp,lang,signal,(...a)=>metadataFetch(...a)),enabled:()=>false,transcribe:(bytes,lang,signal)=>cloudVoice(speechOptions,bytes,lang,signal,(...args)=>metadataFetch(...args))};
const RATINGS_FILE = join(DATA_DIR, 'ratings.enc.json');
keyUsage=dailyUsage({file:join(DATA_DIR,'rating-usage-v1.json')});
let watchProgress = new WatchProgressStore(join(DATA_DIR,'watch-progress-v1.json'));
export function useWatchProgressStore(store){
  if(!store.load()){
    const previous=watchProgress.load();if(previous)store.save(previous);
  }
  watchProgress=store;
}
export const watchHistory={load:()=>watchProgress.load(),save:value=>{watchProgress.save(value);},patch:value=>{watchProgress.patch(value);}};
export const connectionLimits=()=>Object.fromEntries(profiles.map(p=>[p.id,connectionLimit(p.id)]));
let ratingKeys={tmdbKey:process.env.AZURE_TMDB_TOKEN||'',omdbKey:process.env.AZURE_OMDB_KEY||''},ratingWrite=Promise.resolve();
const identityIndex=identities({file:join(DATA_DIR,'title-aliases-v1.json'),fetchImpl:(...a)=>metadataFetch(...a)});
const discoverWeb=webDiscovery({fetchImpl:(...args)=>metadataFetch(...args),token:()=>ratingKeys.tmdbKey,matchTitles:works=>discoveries().matchTitles(works),rankWorks:(q,works)=>discoveries().rankWorks(q,works),plan:localQueryPlanner()});
let workStore;
const workMetadata=()=>workStore??=openWorkStore(join(INDEX_DIR,'library-metadata-v1.sqlite'));
let ratingDb;
function allRatings(){return ratingDb??=catalogRatings({background:false,file:join(INDEX_DIR,'catalog-ratings-v1.sqlite'),identity:identityIndex,byId:enrichment.cinemaById,fetchImpl:(...a)=>metadataFetch(...a),
 lookup:async a=>{const [one,two]=await Promise.all([ratings.lookup(a),enrichment.lookup(a)]);return {sources:[...(one.sources||[]),...(two.sources||[])]};}});}
const ratings = createRatingsService({...ratingKeys,fetchImpl:(...a)=>metadataFetch(...a)});
const MAX_BODY = 512 * 1024;
const cache = new Map();
const providerInflight = new Map();
const catalogInflight = new Map();
let catalogIndex = null;
const MAX_PROVIDER_CACHE_BYTES = 64 * 1024 * 1024;
function putProviderCache(cacheKey,value,ttl,size){
  cache.delete(cacheKey);
  // Huge Xtream responses are indexed on disk instead of being retained for
  // several minutes in the Node process. Evict oldest entries by total size.
  if(size>12*1024*1024)return;
  cache.set(cacheKey,{value,expires:Date.now()+ttl,bytes:size});
  let total=0;
  for(const entry of cache.values())total+=entry.bytes||0;
  while(cache.size>100||total>MAX_PROVIDER_CACHE_BYTES){
    const oldest=cache.keys().next().value;
    if(oldest===undefined)break;
    total-=cache.get(oldest)?.bytes||0;
    cache.delete(oldest);
  }
}
const IMPORT_FILE = join(DATA_DIR,'studio-downloads.enc.json');
let importedMedia = {};
let importWrites = Promise.resolve();
let profileWrites = Promise.resolve();
let profiles = [];
let key;
const sessionToken = crypto.randomBytes(28).toString('hex');
// In the desktop app the Electron main process installs this cookie directly into
// the window session. Handing it to any HTTP client that asks for "/" would let
// every local process use the API (and export provider credentials).
// Only the standalone browser mode (node server.mjs) still issues it over HTTP.
const ISSUE_COOKIE_OVER_HTTP = !process.versions.electron;
const providerDnsCache = new Map();
const downloadGrants = new Map();
const GRANT_TTL_MS = 12 * 60 * 60_000; // keep NOVA running while downloading
const BATCH_GRANT_TTL_MS = 12 * 60 * 60_000;
const EXTERNAL_PLAY_TTL_MS = 24 * 60 * 60_000;
const externalPlayGrants = new Map();

function makeId() { return crypto.randomUUID(); }
function normalizeUrl(raw, m3u = false) {
  const url = new URL(providerAddress(raw,undefined,'عنوان الاشتراك'));
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) {
    throw new Error('استخدم رابط HTTP أو HTTPS صالحًا بدون بيانات داخل عنوان الموقع');
  }
  if (!m3u) return xtreamBase(url.href);
  return url.href;
}
function encrypt(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return JSON.stringify({ version: 1, iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: ciphertext.toString('base64') });
}
function decrypt(data) {
  const o = JSON.parse(data);
  const dec = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(o.iv, 'base64'));
  dec.setAuthTag(Buffer.from(o.tag, 'base64'));
  return JSON.parse(Buffer.concat([dec.update(Buffer.from(o.data, 'base64')), dec.final()]).toString('utf8'));
}
export async function initStore() {
  await mkdir(DATA_DIR, { recursive: true, mode: 0o700 });
  await chmod(DATA_DIR, 0o700).catch(() => {});
  // Desktop builds wrap the data key with the OS keystore (Windows DPAPI via Electron
  // safeStorage) so a copied ~/.nova-iptv folder no longer decrypts on its own.
  const protector = globalThis.__azureKeyProtector;
  const canProtect = Boolean(protector?.available?.());
  if (canProtect && existsSync(PROTECTED_KEY_FILE)) {
    key = await protector.decrypt(await readFile(PROTECTED_KEY_FILE));
  } else {
    if (!existsSync(KEY_FILE)) await writeFile(KEY_FILE, crypto.randomBytes(32), { mode: 0o600, flag: 'wx' });
    key = await readFile(KEY_FILE);
    if (key.length === 32 && canProtect) {
      const wrapped = await protector.encrypt(key);
      if (Buffer.compare(await protector.decrypt(wrapped), key) === 0) {
        await writePrivate(PROTECTED_KEY_FILE, wrapped);
        await unlink(KEY_FILE).catch(() => {});
      }
    }
  }
  if (key.length !== 32) throw new Error('مفتاح التشفير المحلي غير صالح');
  keyOpened.ok();
  if (existsSync(IMPORT_FILE)) importedMedia=decrypt(await readFile(IMPORT_FILE,'utf8'));
  if (existsSync(PROFILES_FILE)) profiles = decrypt(await readFile(PROFILES_FILE, 'utf8'));
  for(const p of profiles){try{p.url=normalizeUrl(p.url||p.server||p.baseUrl,p.kind==='m3u');}catch{/* Other accounts remain usable if a saved address is incomplete. */}}
  if(existsSync(SPEECH_FILE))try{speechOptions=voiceOptions(speechOptions,decrypt(await readFile(SPEECH_FILE,'utf8')));}catch{}
  if (existsSync(RATINGS_FILE)) {try {ratingKeys={...ratingKeys,...decrypt(await readFile(RATINGS_FILE,'utf8'))};ratings.setKeys(ratingKeys)}catch{/* missing or invalid secure config */}}
}
function writePrivate(file,content){
  const tmp=file+'.tmp';
  return writeFile(tmp,content,{mode:0o600}).then(()=>rename(tmp,file));
}
/** What a backup carries that only this computer's key can read, and the way back into it. */
export const privateParts={
  async read({subscriptions,keys}){
    await Promise.all([profileWrites.catch(()=>{}),speechSave,keysReady]);
    return {...(subscriptions?{profiles}:{}),...(keys?{ratings:ratingKeys,assistant:otherKeys,openai:speechOptions.realtimeKey||'',party:await cloud().kept()||undefined}:{})};
  },
  /** Seals them with the key of this computer into `dir`, ready to take the place of the present ones. */
  async seal(parts,dir){
    const plain=v=>v&&typeof v==='object'&&!Array.isArray(v),texts=(v,names)=>Object.fromEntries(names.filter(n=>typeof v[n]==='string'&&v[n].length<=600).map(n=>[n,v[n]]));
    if(parts.profiles!==undefined){
      if(!Array.isArray(parts.profiles)||parts.profiles.length>200||!parts.profiles.every(p=>plain(p)&&/^[\w-]{1,80}$/.test(String(p.id||''))))throw Error('الملف تالف');
      await writeFile(join(dir,'profiles.enc.json'),encrypt(parts.profiles),{mode:0o600});
    }
    if(plain(parts.ratings))await writeFile(join(dir,'ratings.enc.json'),encrypt({...ratingKeys,...texts(parts.ratings,['tmdbKey','omdbKey'])}),{mode:0o600});
    if(plain(parts.assistant))await writeFile(join(dir,'assistant-keys.enc.json'),encrypt({...otherKeys,...texts(parts.assistant,['gemini','claude'])}),{mode:0o600});
    if(plain(parts.party))await cloud().seal(parts.party,join(dir,'party-cloud.json')).catch(()=>{});
    if(typeof parts.openai==='string'&&parts.openai&&parts.openai.length<=600)await writeFile(join(dir,'speech.enc.json'),encrypt({...speechOptions,realtimeKey:parts.openai}),{mode:0o600});
  }
};
function saveProfiles(invalidate=true) { if(invalidate)discovery?.invalidate();
  const contents=encrypt(profiles);
  profileWrites=profileWrites.catch(()=>{}).then(()=>writePrivate(PROFILES_FILE,contents));
  return profileWrites;
}
function downloadProvider(profileId,itemId){
  if(profileId!=='imported')return findProfile(profileId);
  const item=importedMedia[itemId];
  if(!item)throw new Error('رابط التنزيل المحفوظ غير متاح.');
  return {id:'imported',kind:'import',url:item.origin||item.url,referer:item.referer,media:item};
}
async function importDownloadList(body){
  const url=body.url?mediaUrl(String(body.url).trim()):'';
  const ref=body.referer?mediaUrl(String(body.referer).trim()):'';
  let text=typeof body.text==='string'?body.text:'';
  let base=url, entries;
  const originProfile={url:url||'https://playlist.invalid/'};
  if(!text && url){
    if(/\.(mp4|webm|mkv|avi|m4v|mov|ts)$/i.test(new URL(url).pathname))entries=[mediaEntry(url,body.name,'',ref)];
    else{
      const {response,url:actual}=await safeFetch(originProfile,url,{headers:{Referer:ref||new URL(url).origin+'/'},timeout:25000});
      if(!response.ok){await response.body?.cancel();throw new Error('تعذر فتح القائمة HTTP '+response.status);}
      base=actual;
      if(/^(video|audio)\/(?!.*mpegurl)/i.test(response.headers.get('content-type')||'')){
        await response.body?.cancel();entries=[mediaEntry(url,body.name,'',ref)];
      }else{
        const chunks=[];let size=0;
        for await (const chunk of Readable.fromWeb(response.body)){
          size+=chunk.length;if(size>8*1024*1024)throw new Error('ملف القائمة أكبر من 8 ميغابايت.');
          chunks.push(chunk);
        }
        text=Buffer.concat(chunks).toString('utf8');
      }
    }
  }
  entries??=parseDownloadPlaylist(text,base,ref);
  if(body.name&&entries.length===1)entries[0].title=String(body.name).slice(0,180);
  const ids=new Set(),links=[];let skipped=0;
  // Keep read-only entries private to the local backend. Disk stores encrypted URLs.
  const additions={};
  for(const entry of entries){
    if(entry.live){skipped++;continue;}
    const hls=['m3u8','m3u'].includes(entry.ext);
    if(!hls&&!isDirectDownloadExtension(entry.ext)){skipped++;continue;}
    const id=crypto.createHash('sha256').update(entry.url+'\n'+entry.referer).digest('hex').slice(0,20);
    if(ids.has(id)){skipped++;continue;}ids.add(id);
    const known=profiles.find(profile=>new URL(profile.url).hostname===new URL(entry.url).hostname);
    const item={...entry,origin:url||known?.url||originProfile.url};
    additions[id]=item;
    const provider={id:'imported',kind:'import'};
    const name=safeFilename(entry.title.replace(/\.(?:m3u8?|mp4|mkv|avi|mov|ts|webm|m4v)$/i,''))+(hls?'.mp4':'.'+entry.ext);
    links.push({name,format:hls?'hls':'direct',url:hls?grantExternalPlayback(provider,'movie',id,entry.ext):grantDownload(provider,'movie',id,entry.ext,name)});
  }
  if(!links.length)throw new Error('لا توجد ملفات فيديو حسب الطلب قابلة للتنزيل في القائمة.');
  if(Object.keys({...importedMedia,...additions}).length>30000)throw new Error('وصل أرشيف روابط التحميل إلى الحد الأقصى.');
  importWrites=importWrites.catch(()=>{}).then(async()=>{
    const updated={...importedMedia,...additions};
    await writePrivate(IMPORT_FILE,encrypt(updated));importedMedia=updated;
  });
  await importWrites;
  return {links,skipped};
}
const accountTasks=new Map();
async function refreshAccount(p,force=false){
 if(p.kind!=='xtream'||!force&&Date.now()-(p.lastCheck||0)<6*3600000)return publicProfile(p);
 if(accountTasks.has(p.id))return accountTasks.get(p.id);
 const job=(async()=>{let data;try{const url=new URL(makeXtreamUrl(p,''));url.searchParams.delete('action');const {response}=await safeFetch(p,url.href,{timeout:8000});if(!response.ok){await response.body?.cancel();throw Error();}data=readAccount(JSON.parse(await boundedUtf8(response,1000000)));}catch{}
 if(profiles.includes(p)){p.lastCheck=Date.now();p.checkFailed=!data;if(data)p.accountInfo=data;await saveProfiles(false);}return publicProfile(p);
 })().finally(()=>accountTasks.delete(p.id));accountTasks.set(p.id,job);return job;
}
export async function refreshSubscriptions(){const list=[...profiles];let i=0;await Promise.all(Array.from({length:Math.min(3,list.length)},async()=>{while(i<list.length)await refreshAccount(list[i++]);}));return profiles.map(publicProfile);}
// Connections this subscription allows at once, from the provider's own account answer (0 = not known).
export function connectionLimit(id){return Number(profiles.find(p=>p.id===id)?.accountInfo?.max)||0;}
export function reminders(){return profiles.map(publicProfile);}
export async function markReminder(id,expires){const p=profiles.find(p=>p.id===id);if(p&&accountView(p).expires===expires){p.remindedFor=expires;await saveProfiles(false);}}
function publicProfile(p) { return { id: p.id, name: p.name, kind: p.kind, ...(p.kind === 'm3u' ? { epgUrl: p.epgUrl || '' } : {}), ...accountView(p), host: (() => { try { return new URL(p.url).host; } catch { return ''; } })() }; }
function json(res, value, status = 200) {
  const body = JSON.stringify(value);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(body);
}
function fail(res, message, status = 400) { json(res, { error: message }, status); }
async function readJson(req, maxBody=MAX_BODY) {
  const chunks=[];let size=0;
  for await (const chunk of req) {
    size+=chunk.length;
    if(size>maxBody)throw new Error('حجم الطلب أكبر من المسموح');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');
}
function findProfile(id) {
  const p = profiles.find(x => x.id === id);
  if (!p) throw new Error('الاشتراك غير موجود');
  return p;
}
function validType(type) { return ['live', 'movie', 'series'].includes(type); }
function vId(id) {
  const text = String(id || '');
  if (!/^\d{1,12}$/.test(text)) throw new Error('معرّف المحتوى غير صالح');
  return text;
}
function makeXtreamUrl(p, action, extras = {}) {
  const q = new URLSearchParams({ username: p.username, password: p.password, action, ...extras });
  return `${p.url}/player_api.php?${q}`;
}
function isPrivateIpv4(host) {
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(host)) return false;
  const parts = host.split('.').map(Number);
  if (parts.some(x => x > 255)) return true;
  return parts[0] === 0 || parts[0] === 10 || parts[0] === 127 || parts[0] >= 224 ||
    (parts[0] === 169 && parts[1] === 254) || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
    (parts[0] === 192 && parts[1] === 168) || (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) ||
    (parts[0] === 192 && parts[1] === 0) || (parts[0] === 198 && parts[1] >= 18 && parts[1] <= 19) ||
    (parts[0] === 198 && parts[1] === 51 && parts[2] === 100) || (parts[0] === 203 && parts[1] === 0 && parts[2] === 113);
}
// Expands an IPv6 literal to eight 16-bit groups (handles "::" and a dotted IPv4 tail).
function ipv6Groups(text) {
  let h = text.replace(/^\[|\]$/g, '').toLowerCase().split('%')[0];
  const dotted = /(\d+\.\d+\.\d+\.\d+)$/.exec(h);
  if (dotted) {
    const p = dotted[1].split('.').map(Number);
    if (p.some(x => x > 255)) return null;
    h = h.slice(0, -dotted[1].length) + ((p[0] << 8) | p[1]).toString(16) + ':' + ((p[2] << 8) | p[3]).toString(16);
  }
  const halves = h.split('::');
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(':') : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const fill = halves.length === 2 ? 8 - head.length - tail.length : 0;
  const groups = [...head, ...Array(Math.max(0, fill)).fill('0'), ...tail].map(g => parseInt(g, 16));
  return groups.length === 8 && groups.every(g => Number.isInteger(g) && g >= 0 && g <= 0xffff) ? groups : null;
}
function isPrivateIpv6(host) {
  if (!host.includes(':')) return false;
  const g = ipv6Groups(host);
  if (!g) return true; // unparsable literal: refuse rather than guess
  const embedded = (i) => [g[i] >> 8, g[i] & 255, g[i + 1] >> 8, g[i + 1] & 255].join('.');
  if (g.slice(0, 7).every(x => x === 0) && g[7] <= 1) return true;                       // :: and ::1
  if (g.slice(0, 5).every(x => x === 0) && g[5] === 0xffff) return isPrivateIpv4(embedded(6)); // IPv4-mapped (::ffff:a.b.c.d / ::ffff:xxxx:xxxx)
  if (g.slice(0, 6).every(x => x === 0)) return isPrivateIpv4(embedded(6));                 // IPv4-compatible (deprecated)
  if (g[0] === 0x64 && g[1] === 0xff9b) return true;                                         // NAT64 64:ff9b::/96 and /48
  if (g[0] === 0x2002) return isPrivateIpv4(embedded(1));                                    // 6to4 wrapping a private IPv4
  if ((g[0] & 0xfe00) === 0xfc00) return true;                                               // fc00::/7 unique local
  if ((g[0] & 0xffc0) === 0xfe80 || (g[0] & 0xffc0) === 0xfec0) return true;                 // link-local / site-local
  if ((g[0] & 0xff00) === 0xff00) return true;                                               // multicast
  return false;
}
async function allowedExternalUrl(p, candidate) {
  const u = new URL(candidate);
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) throw new Error('رابط المصدر غير مسموح');
  // The user explicitly configured their provider; LAN providers are allowed only at this host.
  if (u.hostname === new URL(p.url).hostname) return u.href;
  if (['localhost', 'localhost.localdomain'].includes(u.hostname) || u.hostname.endsWith('.localhost') || isPrivateIpv4(u.hostname) || isPrivateIpv6(u.hostname)) throw new Error('رابط وسيط داخلي غير مسموح');
  // A short cache only: a long name-based cache let a DNS-rebinding host switch to a
  // LAN address after its first (public) answer had been approved.
  const cached = providerDnsCache.get(u.hostname);
  if (!cached || cached < Date.now()) {
    const addresses = await dns.lookup(u.hostname.replace(/^\[|\]$/g, ''), { all: true });
    if (!addresses.length || addresses.some(x => isPrivateIpv4(x.address) || isPrivateIpv6(x.address))) throw new Error('رابط وسيط غير آمن');
    providerDnsCache.set(u.hostname, Date.now() + 15_000);
    if (providerDnsCache.size > 2000) providerDnsCache.delete(providerDnsCache.keys().next().value);
  }
  return u.href;
}
async function boundedUtf8(response,limit){
  const chunks=[];let size=0;
  for await(const chunk of Readable.fromWeb(response.body)){
    size+=chunk.length;if(size>limit)throw Error('الملف المطلوب أكبر من الحد المسموح');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks,size).toString('utf8');
}
async function mediaProvider(p,id){
  if(p.kind!=='m3u'||!id)return p;
  const entry=(await getM3u(p)).find(row=>row.id===id);
  return entry?{...p,referer:entry.referer,userAgent:entry.userAgent,itemId:id}:p;
}
async function safeFetch(p, url, { headers, timeout = 30000, signal } = {}) {
  let target=providerAddress(url,p.url,'رابط المصدر');
  for (let i = 0; i < 6; i++) {
    await allowedExternalUrl(p, target);
    const response = await fetch(target, { headers: { 'User-Agent': 'Azure-IPTV/1.0', ...headers }, redirect: 'manual', signal: signal || AbortSignal.timeout(timeout) });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location) throw new Error('إعادة توجيه غير مكتملة');
      await response.body?.cancel().catch(() => {});
      target=providerAddress(location,target,'عنوان إعادة توجيه المزود');
      continue;
    }
    return { response, url: target };
  }
  throw new Error('عدد كبير من عمليات إعادة التوجيه');
}
async function providerJson(p, action, extras = {}, {brief=false}={}) {
  const cacheKey = `${p.id}:api:${action}:${JSON.stringify(extras)}`;
  const hit=cache.get(cacheKey);
  if(hit && hit.expires>Date.now()) return hit.value;
  if(providerInflight.has(cacheKey)) return providerInflight.get(cacheKey);
  // Coalesce concurrent requests for the same server/action. Retry only temporary
  // upstream failures; authentication failures and invalid JSON are not retried.
  const pending=(async()=>{
    let lastError;
    for(let attempt=0;attempt<3;attempt++){
      try {
        const {response}=await safeFetch(p,makeXtreamUrl(p,action,extras),{timeout:action.includes('epg')?12000:30000});
        if(!response.ok){
          const err=new Error(`مزود الخدمة أعاد HTTP ${response.status}`);
          err.retryable=[429,502,503,504].includes(response.status);
          await response.body?.cancel().catch(()=>{});
          throw err;
        }
        const length=Number(response.headers.get('content-length')||0);
        if(length>25_000_000) {await response.body?.cancel().catch(()=>{});throw new Error('رد مزود الخدمة أكبر من المسموح');}
        const data=await boundedUtf8(response,25000000);
        let parsed;
        try{parsed=JSON.parse(data);}catch{throw new Error('رد غير صالح من مزود الخدمة؛ راجع الاشتراك والرابط');}
        if(parsed?.user_info?.auth===0)throw new Error('بيانات الاشتراك غير صحيحة');
        if(!brief)putProviderCache(cacheKey,parsed,(action.includes('epg')?2:5)*60_000,Buffer.byteLength(data,'utf8'));
        return parsed;
      }catch(err){
        lastError=err;
        if(!err.retryable||attempt===2)break;
        await new Promise(r=>setTimeout(r,200*(attempt+1)));
      }
    }
    throw lastError;
  })();
  providerInflight.set(cacheKey,pending);
  try{return await pending;}finally{providerInflight.delete(cacheKey);}
}

function publicEpgListings(result) {
  const rows=Array.isArray(result?.epg_listings) ? result.epg_listings : [];
  const fields=['title','description','start','end','stop','start_timestamp','end_timestamp','stop_timestamp'];
  return rows.slice(0,6).map(row=>{
    const output={};
    if(!row || typeof row!=='object') return output;
    for(const field of fields) {
      if(row[field]!==undefined && row[field]!==null) output[field]=String(row[field]).slice(0,field==='description'?2000:500);
    }
    return output;
  });
}
function m3uItems(text,base) {
  if (!text.includes('#EXTM3U')) throw new Error('رابط M3U لم يُرجع قائمة صالحة');
  const lines = text.replace(/\r/g, '').split('\n');
  const out = [];
  let meta = null;
  let grouping = '';
  for (let i = 0; i < lines.length && out.length < 50000; i++) {
    const line = lines[i].trim();
    if (line.startsWith('#EXTM3U') && !out.guideUrl) {
      // Many playlists name their XMLTV guide in the header: url-tvg / x-tvg-url (may hold several, comma separated).
      const g = /\b(?:url-tvg|x-tvg-url)\s*=\s*"([^"]+)"/i.exec(line)?.[1].split(',').map(s => s.trim()).find(s => /^https?:\/\//i.test(s));
      if (g) out.guideUrl = g.slice(0, 2000);
    } else if (line.startsWith('#EXTINF:')) {
      const at = {};
      for (const m of line.matchAll(/([\w-]+)="([^"]*)"/g)) at[m[1]] = m[2];
      const comma = line.match(/^(?:[^\x22,]|\x22[^\x22]*\x22)*,/)?.[0].length-1;
      meta = { name: !Number.isFinite(comma) ? 'Unnamed' : line.slice(comma + 1).trim(), attributes: at };
    } else if(meta && /^#EXTVLCOPT:http-user-agent=/i.test(line)){
      meta.userAgent=line.slice(line.indexOf('=')+1).replace(/[\r\n]/g,'').trim().slice(0,300);
    } else if(meta && /^#EXTVLCOPT:http-referr?er=/i.test(line)){
      try{meta.referer=mediaUrl(line.slice(line.indexOf('=')+1).trim());}catch{}
    } else if (line.startsWith('#EXTGRP:')) {
      grouping = line.substring(8).trim();
    } else if (line && !line.startsWith('#') && meta) {
      let source;try{source=playlistAddress(line,base);}catch{}
      if (source) {
        const category = meta.attributes['group-title'] || grouping || 'General';
        const t = /\/series\//i.test(line) || /\bS\d{1,2}E\d{1,3}\b|\b\d{1,2}x\d{1,3}\b|الموسم\s*\d+.*الحلقة\s*\d+/i.test(meta.name) ? 'series' : /\/(movie|vod)\//i.test(line) || /\.(mp4|mkv|avi|mov)(\?|$)/i.test(line) ? 'movie' : 'live';
        out.push({ id: crypto.createHash('sha256').update(line).digest('hex').slice(0, 20), name: meta.name || 'Untitled', category, logo: meta.attributes['tvg-logo'] || '', ...source, ...(meta.userAgent?{userAgent:meta.userAgent}:{}), ...(meta.referer?{referer:meta.referer}:{}), type: t, epgId: meta.attributes['tvg-id'] || '' });
      }
      meta = null;
      grouping = '';
    }
  }
  return out;
}
async function getM3u(p) {
  const key = `${p.id}:m3u`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const {response,url:finalUrl}=await safeFetch(p,p.url,{timeout:45000});
  if (!response.ok) throw new Error(`فشل تحميل قائمة M3U: HTTP ${response.status}`);
  const len = Number(response.headers.get('content-length') || 0);
  if (len > 30_000_000) throw new Error('ملف M3U أكبر من 30MB');
  const text=await boundedUtf8(response,30000000);
  const value=m3uItems(text,finalUrl);
  putProviderCache(key,value,5*60_000,Buffer.byteLength(text,'utf8'));
  return value;
}
const normalizedItems = normalizeXtreamItems;
// ---- XMLTV guide for M3U subscriptions ----
function guideAddress(value) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  let u; try { u = new URL(text); } catch { throw new Error('رابط دليل البرامج (XMLTV) غير صالح'); }
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || u.href.length > 2000) throw new Error('رابط دليل البرامج لازم يبدأ بـ http أو https');
  return u.href;
}
const guideInflight = new Map();
async function guideFor(p) {
  const items = await getM3u(p);
  const url = p.epgUrl || items.guideUrl || '';
  if (!url) return null;
  const key = `${p.id}:xmltv:${url}`, hit = cache.get(key);
  if (hit && hit.expires > Date.now()) { if (hit.value.error) throw new Error(hit.value.error); return hit.value; }
  if (guideInflight.has(key)) return guideInflight.get(key);
  const pending = (async () => {
    const live = items.filter(x => x.type === 'live');
    const wanted = { ids: new Set(live.map(x => x.epgId).filter(Boolean)), names: new Set(live.map(x => channelKey(x.name)).filter(Boolean)) };
    try {
      const { response } = await safeFetch(p, url, { timeout: 180000 });
      if (!response.ok) throw new Error(`تعذر تحميل دليل البرامج: HTTP ${response.status}`);
      const guide = await readXmltv(Readable.fromWeb(response.body), wanted);
      let bytes = 0; for (const list of guide.values()) bytes += JSON.stringify(list).length;
      putProviderCache(key, guide, 6 * 3600_000, bytes + guide.names.size * 40);
      return guide;
    } catch (error) {
      // Remember a failure briefly so every card scroll does not download the file again.
      const message = error?.name === 'TimeoutError' ? 'تحميل دليل البرامج أخد وقت طويل' : String(error?.message || error);
      putProviderCache(key, { error: message }, 10 * 60_000, 100);
      throw new Error(message);
    }
  })();
  guideInflight.set(key, pending);
  try { return await pending; } finally { guideInflight.delete(key); }
}
const b64 = s => Buffer.from(String(s || ''), 'utf8').toString('base64');
async function m3uGuideBatch(p, input) {
  if (!Array.isArray(input) || input.length < 1 || input.length > 30) throw new Error('عدد القنوات في طلب EPG يجب أن يكون بين 1 و30');
  const ids = [...new Set(input.map(String))].filter(id => /^[a-f0-9]{20}$/.test(id));
  let guide;
  try { guide = await guideFor(p); } catch (error) { return { supported: true, archive: false, error: error.message, channels: ids.map(id => ({ id, listings: [], unavailable: true })) }; }
  if (!guide) return { supported: false, reason: 'no-guide', channels: [] };
  const byId = new Map((await getM3u(p)).map(x => [x.id, x])), now = Date.now();
  return { supported: true, archive: false, channels: ids.map(id => {
    const item = byId.get(id);
    const listings = item ? programmesFor(guide, item).filter(x => x.stop > now - 60_000).slice(0, 6).map(x => ({ title: b64(x.title), description: b64(x.description), start_timestamp: String(Math.floor(x.start / 1000)), stop_timestamp: String(Math.floor(x.stop / 1000)) })) : [];
    return { id, listings };
  }) };
}
async function categoriesFor(p, type) {
  if (p.kind === 'm3u') {
    const list = await getM3u(p);
    return [...new Set(list.filter(x => x.type === type).map(x => x.category))].map(x => ({ id: x, name: x }));
  }
  const action = { live: 'get_live_categories', movie: 'get_vod_categories', series: 'get_series_categories' }[type];
  const categories = await providerJson(p, action);
  return Array.isArray(categories) ? categories.map(x => ({ id: String(x.category_id), name: String(x.category_name) })) : [];
}
async function catalogFor(p, type, category) {
  if (p.kind === 'm3u') {
    const list = await getM3u(p);
    return list.filter(x => x.type === type && (!category || x.category === category)).map(x => { const ext = new URL(x.url).pathname.match(/\.([a-z0-9]{2,5})$/i)?.[1] || (type === 'live' ? 'm3u8' : 'mp4'); return { ...x, categoryId: x.category, extension: ext }; });
  }
  const action = { live: 'get_live_streams', movie: 'get_vod_streams', series: 'get_series' }[type];
  const extras = category ? { category_id: category } : {};
  let items = normalizedItems(await providerJson(p, action, extras), type);
  if (category && items.length === 0) {
    // Some Xtream servers ignore category-filtered requests but return everything unfiltered.
    try { items = normalizedItems(await providerJson(p,action),type).filter(x=>String(x.categoryId)===String(category)); } catch {}
  }
  if (!category && items.length === 0) {
    // Some Xtream providers only return streams with category_id.
    const categories = (await categoriesFor(p, type)).slice(0, 100);
    const merged = new Map();
    for (let i = 0; i < categories.length && merged.size < 50000; i += 5) {
      const batch = await Promise.allSettled(categories.slice(i, i + 5).map(c => providerJson(p, action, { category_id: c.id })));
      for (const result of batch) {
        if (result.status === 'fulfilled') {
          for (const item of normalizedItems(result.value, type)) merged.set(item.id, item);
        }
      }
    }
    items = [...merged.values()].slice(0, 50000);
  }
  return items;
}
// Desktop's indexed paging path is opt-in and restricted to sanitized Xtream metadata.
// Traditional /api/catalog and all M3U/playlist paths remain available unchanged.
const ratedAt=new Map();
function rateCatalog(p,type){
  // Scores keep arriving in the background; refresh the order when the list was rebuilt or every five minutes.
  const key=p.id+':'+type,built=catalogIndex.snapshot(p.id,type)?.at,last=ratedAt.get(key);
  if(last?.built===built&&Date.now()-last.at<5*60_000)return;
  try{catalogIndex.rate(p.id,type,items=>{
      // Titles the new scan has reached use its answer, even when that answer is "unknown"; the rest keep their earlier score.
      const scores=libraryWorks().scores(p.id,type),old=new Map(allRatings().rank(p.id,type,items));
      return items.map(item=>[String(item.id),scores.has(String(item.id))?weigh(scores.get(String(item.id)),Number(item.rating)):old.get(String(item.id))||0]);
    });ratedAt.set(key,{built,at:Date.now()});}
  catch(err){console.warn('AZURE rating order:',err.message);}
}
async function indexedCatalogPage(p,type,params){
  if(!catalogIndex||p.kind!=='xtream')return null;
  const snapshot=catalogIndex.snapshot(p.id,type);
  const force=params.get('refresh')==='1';
  const current=!!snapshot && Date.now()-snapshot.at<10*60_000;
  let stale=false;
  if(!current||force){
    const key=`${p.id}:${type}`;
    if(!catalogInflight.has(key)){
      const pending=(async()=>{
        if(force){
          const actions={live:'get_live_streams',movie:'get_vod_streams',series:'get_series'};
          for(const storedKey of cache.keys())if(storedKey.startsWith(`${p.id}:api:${actions[type]}:`))cache.delete(storedKey);
        }
        const items=await catalogFor(p,type);
        return catalogIndex.refresh(p.id,type,items);
      })();
      catalogInflight.set(key,pending);
      void pending.finally(()=>catalogInflight.delete(key)).catch(()=>{});
    }
    try{await catalogInflight.get(key);}
    catch(error){
      const previous=catalogIndex.snapshot(p.id,type);
      if(!previous||Date.now()-previous.at>7*86400000)throw error;
      stale=true;
    }
  }
  if(params.get('sort')==='rating'&&type!=='live'&&!Number(params.get('offset')))rateCatalog(p,type);
  const result={...catalogIndex.page(p.id,type,{
    category:params.get('category')||'', query:params.get('q')||'',
    sort:params.get('sort')||'default',limit:params.get('limit')||60,
    offset:params.get('offset')||0
  }),stale,indexed:true};
  if(type!=='live')library?.hurry(p.id,type,result.items.map(x=>x.id));
  return result;
}
// NOVA 4.8: search across selected subscriptions. Only whitelisted media
// metadata leaves the server; M3U URLs and Xtream credentials are excluded.
async function unifiedLibrarySearch(params) {
  const query=String(params.get('q')||'').trim().slice(0,90);
  if (query.length<2) throw new Error('اكتب حرفين على الأقل للبحث الموحد');
  const selectedType=params.get('type')||'all';
  if (!['all','live','movie','series'].includes(selectedType)) throw new Error('نوع البحث غير صحيح');
  const requested=params.get('profiles');
  const selected=requested ? new Set(requested.split(',').filter(Boolean).slice(0,20)) : null;
  const providers=profiles.filter(p=>!selected||selected.has(p.id));
  const types=selectedType==='all'?['movie','series','live']:[selectedType];
  const limit=Math.min(30,Math.max(1,Number(params.get('limit'))||12));
  const work=providers.flatMap(p=>types.map(type=>({p,type})));
  const results=[];const sources=new Array(work.length);
  let cursor=0;
  const workers=Array.from({length:Math.min(3,work.length)},async()=>{
    while(cursor<work.length){
      const idx=cursor++,{p,type}=work[idx];
      try{
        let items,total,stale=false;
        if (p.kind==='xtream' && catalogIndex) {
          // Read the existing SQLite snapshot immediately; otherwise build
          // the index once through the same provider path as normal browsing.
          const snapshot=catalogIndex.snapshot(p.id,type);
          const page=(snapshot && Date.now()-snapshot.at < 7*86400000)
            ? catalogIndex.page(p.id,type,{query,limit,offset:0})
            : await indexedCatalogPage(p,type,new URLSearchParams({q:query,limit:String(limit)}));
          items=page.items;total=page.total;
          stale=Boolean(snapshot && Date.now()-snapshot.at>10*60_000);
        } else {
          const all=await catalogFor(p,type,'');
          const matching=searchCatalog(all,query,limit+1);
          items=matching.slice(0,limit);
          total=matching.length;
        }
        const visible=items.map(x=>sanitizeUnifiedItem(x,p,type)).filter(Boolean);
        sources[idx]={profile:p.id,name:p.name,type,found:visible.length,
          hasMore:total===null?true:total>visible.length,stale};
        results.push(...visible);
      } catch {
        sources[idx]={profile:p.id,name:p.name,type,found:0,error:'تعذر جلب نتائج المصدر'};
      }
    }
  });
  await Promise.all(workers);
  // Bounded response; never return a full provider catalog to the renderer.
  return {query,results:results.slice(0,600),sources:sources.filter(Boolean),
    limited:results.length>600||sources.some(s=>s?.hasMore)};
}

function makeStreamUrl(p, type, id, ext) {
  vId(id);
  const e = String(ext || (type === 'live' ? 'm3u8' : 'mp4')).toLowerCase();
  if (!/^[a-z0-9]{2,5}$/.test(e)) throw new Error('امتداد غير صالح');
  const path = type === 'movie' ? 'movie' : type === 'series' ? 'series' : 'live';
  return `${p.url}/${path}/${encodeURIComponent(p.username)}/${encodeURIComponent(p.password)}/${id}.${e}`;
}
function proxiedUrl(profileId, remote) { return `/api/proxy?profile=${encodeURIComponent(profileId)}&u=${encodeURIComponent(remote)}`; }
function rewriteM3u(text, sourceUrl, p, externalToken = null) {
  const extensions = new Set(['m3u8','ts','m4s','mp4','aac','mp3','vtt','webvtt','key','bin','cmfv','cmfa']);
  const proxy = (remote, fallback='ts') => {
    if (!externalToken) return proxiedUrl(p.id, remote)+(fallback==='m3u8'?'&playlist=1':'')+(p.itemId?'&item='+encodeURIComponent(p.itemId):'');
    // HLS may use opaque URLs like /chunk?location=local. Give FFmpeg a
    // recognizable suffix without changing the provider URL or its parameters.
    const pathname = new URL(remote).pathname;
    const suffix = /\.([a-z0-9]{2,7})$/i.exec(pathname)?.[1]?.toLowerCase();
    const extension = extensions.has(suffix) ? suffix : fallback;
    return `/api/external-proxy/${externalToken}/segment.${extension}?u=${encodeURIComponent(remote)}`;
  };
  let variantLine = false;
  return text.replace(/\r/g, '').split('\n').map(line => {
    if (line.startsWith('#')) {
      if (/^#EXT-X-STREAM-INF:/i.test(line)) variantLine = true;
      const fallback = /^#EXT-X-KEY:/i.test(line) ? 'key' : /^#EXT-X-MAP:/i.test(line) ? 'mp4' :
        /^#EXT-X-(?:MEDIA|I-FRAME-STREAM-INF):/i.test(line) ? 'm3u8' : 'ts';
      return line.replace(/URI="([^"]+)"/g, (_match, source) => {
        try { return `URI="${proxy(new URL(source, sourceUrl).href, fallback)}"`; }
        catch { return _match; }
      });
    }
    if (!line.trim()) return line;
    const fallback = variantLine ? 'm3u8' : 'ts';
    variantLine = false;
    try { return proxy(new URL(line.trim(), sourceUrl).href, fallback); }
    catch { return line; }
  }).join('\n');
}
let seekFiles;
async function streamToClient(req, res, p, remote, download = false, downloadName = '', externalToken = null, manifestHint=false) {
  const aborter = new AbortController();
  const timing=externalToken?getExternalGrant(externalToken)?.timing:null;
  const complete=timing?.begin(remote);
  const seekKey=!download&&!manifestHint&&req.headers.range&&/(?:\/(?:movie|series|vod)\/|\.(?:mp4|mkv|m4v|mov|webm)(?:[?#]|$))/i.test(remote)?crypto.createHash('sha256').update(p.id+'|'+remote).digest('hex'):'';
  if(seekKey){seekFiles??=seekCache();if(await seekFiles.serve(seekKey,req,res))return;}
  const onClose = () => aborter.abort();
  res.on('close', onClose);
  const headerTimer=setTimeout(()=>aborter.abort(),20000);headerTimer.unref?.();
  try {
    const headers = {Referer:p.referer||new URL(p.url).origin+'/', 'User-Agent':p.userAgent||'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AzureStudio/5.9'};
    headers['Accept-Encoding']='identity';
    if (req.headers.range) headers.Range = String(req.headers.range);
    const { response, url } = await safeFetch(p, remote, { headers, signal: aborter.signal });
    clearTimeout(headerTimer);
    if (!response.ok && response.status !== 206) { const cr=response.headers.get('content-range'); await response.body?.cancel();res.writeHead(response.status,cr?{'Content-Range':cr}:{});res.end(`Provider returned HTTP ${response.status}`); return; }
    const type = response.headers.get('content-type') || '';
    const isManifest = manifestHint || /(?:mpegurl|x-mpegURL)/i.test(type) || /\.m3u8(?:\?|$)/i.test(url);
    if (isManifest) {
      if (download) { await response.body?.cancel().catch(() => {}); return fail(res, 'هذا المصدر HLS وليس ملف فيديو مباشرًا. التحميل الخارجي يدعم ملفات MP4/MKV/TS المباشرة فقط.', 415); }
      const manifest=await boundedUtf8(response,4000000);
      if(externalToken&&getExternalGrant(externalToken)?.vodOnly && !/^#EXT-X-(?:STREAM-INF|I-FRAME-STREAM-INF|ENDLIST|PLAYLIST-TYPE:VOD)/im.test(manifest))return fail(res,'هذا بث مستمر بدون نهاية معلنة.',422);
      res.writeHead(200, { 'Content-Type': 'application/vnd.apple.mpegurl; charset=utf-8', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': `http://${HOST}:${PORT}` });
      timing?.playlist(manifest,url);
      res.end(rewriteM3u(manifest, url, p, externalToken));
    } else {
      const out = { 'Content-Type': type || 'application/octet-stream', ...(download ? { 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(safeFilename(downloadName || ('nova-video.' + (url.split('?')[0].match(/\.([a-z0-9]{2,5})$/i)?.[1] || 'mp4'))))}` } : {}), 'Cache-Control': 'no-store', 'X-Content-Type-Options':'nosniff' };
      if(seekKey&&response.status===200&&req.method==='GET'&&await seekFiles.attach(seekKey,response,aborter)){
        res.removeListener('close',onClose);if(!await seekFiles.serve(seekKey,req,res,out))res.writeHead(502).end();return;
      }
      await transferMedia(req,res,response,out);
      if(res.writableFinished&&res.statusCode>=200&&res.statusCode<300)complete?.();
    }
  } finally { clearTimeout(headerTimer);res.removeListener('close', onClose); }
}
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp':'image/webp', '.avif':'image/avif', '.ttf':'font/ttf', '.ico': 'image/x-icon' };
async function serveStatic(pathname, res) {
  const filepath = resolve(PUBLIC, '.' + (pathname === '/' ? '/index.html' : pathname));
  // Cross-platform path containment: Windows uses backslashes, unlike URL paths.
  const insidePublic = relative(PUBLIC, filepath);
  if (!insidePublic || insidePublic === '..' || insidePublic.startsWith('..' + sep) || isAbsolute(insidePublic)) {
    return fail(res, 'Forbidden', 403);
  }
  try {
    let content = await readFile(filepath);
    const bundledHls = existsSync(join(PUBLIC, 'vendor', 'hls.min.js'));
    if (pathname === '/' && bundledHls) {
      content = Buffer.from(content.toString('utf8').replace('https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js', '/vendor/hls.min.js'));
    }
    res.writeHead(200, { 'Content-Type': mime[extname(filepath)] || 'application/octet-stream', 'Cache-Control': 'no-store, max-age=0', 'Pragma':'no-cache', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': `default-src 'self'; connect-src 'self' https: wss:; img-src 'self' http: https: data: blob:; media-src 'self' blob:; worker-src 'self' blob:; script-src 'self'${bundledHls ? '' : ' https://cdn.jsdelivr.net'}; style-src 'self'; font-src 'self' data:; base-uri 'none'; frame-ancestors 'none'`, ...(ISSUE_COOKIE_OVER_HTTP ? {'Set-Cookie': `nova_sid=${sessionToken}; HttpOnly; SameSite=Strict; Path=/`} : {}) });
    res.end(content);
  } catch { fail(res, 'Not found', 404); }
}
function authenticated(req) {
  return String(req.headers.cookie || '').split(/;\s*/).some(c => c === `nova_sid=${sessionToken}`);
}
function checkSameOrigin(req) {
  const origin = req.headers.origin;
  return !origin || origin === `http://${HOST}:${PORT}`;
}
function grantExternalPlayback(p, type, id, ext) {
  if (!validType(type)) throw new Error('نوع المحتوى غير مدعوم');
  if (p.kind === 'xtream') vId(id);
  if (p.kind === 'm3u' && !/^[a-f0-9]{20}$/.test(String(id))) throw new Error('معرّف M3U غير صالح');
  const extension = String(ext || (type === 'live' ? 'm3u8' : 'mp4')).toLowerCase();
  if (!/^[a-z0-9]{2,5}$/.test(extension)) throw new Error('امتداد المصدر غير صالح');
  // A narrowly-scoped, local-only grant: never expose the general application cookie to MPV.
  for (const [token, g] of externalPlayGrants) if (g.expires < Date.now()) externalPlayGrants.delete(token);
  if (externalPlayGrants.size >= 20000) externalPlayGrants.delete(externalPlayGrants.keys().next().value);
  const token = crypto.randomBytes(24).toString('hex');
  externalPlayGrants.set(token, { profileId: p.id, type, id: String(id), ext: extension, expires: Date.now() + EXTERNAL_PLAY_TTL_MS });
  return `http://${HOST}:${PORT}/api/external/${token}`;
}
function getExternalGrant(token) {
  const grant = externalPlayGrants.get(token);
  if (!grant || grant.expires <= Date.now()) {
    externalPlayGrants.delete(token);
    return null;
  }
  return grant;
}
function grantDownload(p, type, id, ext, filename, ttl = GRANT_TTL_MS) {
  if (!['movie', 'series'].includes(type)) throw new Error('التحميل متاح للأفلام والحلقات فقط');
  if (!isDirectDownloadExtension(ext)) throw new Error('التحميل الخارجي المباشر متاح لصيغ MP4/MKV/TS وما شابهها؛ بث HLS يحتاج أداة تجميع مستقلة');
  if (p.kind === 'xtream') vId(id);
  const token = crypto.randomBytes(24).toString('hex');
  if (downloadGrants.size > 12000) {
    for (const [k, v] of downloadGrants) if (v.expires < Date.now()) downloadGrants.delete(k);
    if (downloadGrants.size > 12000) downloadGrants.delete(downloadGrants.keys().next().value);
  }
  downloadGrants.set(token, { profileId: p.id, type, id: String(id), ext, filename: safeFilename(filename || `nova-${type}-${id}.${ext}`), expires: Date.now() + ttl });
  return `http://${HOST}:${PORT}/api/download/${token}`;
}
// The desktop download queue persists only verified media identifiers, never bearer URLs.
// On a new app session we mint a fresh short-lived URL for each resuming task.
function describeDownloadGrant(address, format = 'direct') {
  const u = new URL(address);
  const prefix = format === 'hls' ? '/api/external/' : '/api/download/';
  if (u.origin !== `http://${HOST}:${PORT}` || !u.pathname.startsWith(prefix) || u.search || u.hash) throw new Error('رابط التنزيل غير صالح');
  const token = u.pathname.slice(prefix.length);
  if (!/^[a-f0-9]{48}$/.test(token)) throw new Error('رمز غير صالح');
  const grant = format === 'hls' ? getExternalGrant(token) : downloadGrants.get(token);
  if (!grant || grant.expires <= Date.now()) throw new Error('انتهت صلاحية رابط التنزيل');
  return { profileId: grant.profileId, type: grant.type, id: grant.id, ext: grant.ext, format };
}
async function renewDownloadSource(source) {
  if (!source || !['direct','hls'].includes(source.format) || !['movie','series'].includes(source.type)) throw new Error('بيانات استكمال غير صالحة');
  const p = downloadProvider(source.profileId,source.id);
  const id = String(source.id || '');
  const ext = String(source.ext || '').toLowerCase();
  if (!/^[a-z0-9]{2,5}$/.test(ext)) throw new Error('امتداد الملف غير صالح');
  // Validate both the media identifier and the current provider before creating a grant.
  if (p.kind === 'xtream') vId(id);
  else if (!/^[a-f0-9]{20}$/.test(id)) throw new Error('معرّف M3U غير صالح');
  if (p.kind === 'm3u') await resolveItemRemote(p, source.type, id, ext);
  if (source.format === 'hls') return grantExternalPlayback(p, source.type, id, ext);
  if (!isDirectDownloadExtension(ext)) throw new Error('صيغة غير مدعومة للاستكمال');
  return grantDownload(p, source.type, id, ext, `nova-resumed.${ext}`);
}
async function resolveItemRemote(p, type, id, ext) {
  if(p.kind==='import')return allowedExternalUrl(p,p.media.url);
  if(p.kind==='xtream'&&type==='live'&&ext==='direct'){
    const list=await providerJson(p,'get_live_streams');const match=Array.isArray(list)&&list.find(i=>String(i.stream_id)===String(id));const raw=match&&(match.direct_source||match.stream_url);
    if(!raw)throw Object.assign(Error('المزوّد لم يحدد رابطًا مباشرًا للقناة'),{status:404});
    return playlistAddress(raw,p.url+'/').url;
  }
  if(p.kind==='xtream'&&type==='live'&&ext==='short')return p.url+'/'+encodeURIComponent(p.username)+'/'+encodeURIComponent(p.password)+'/'+vId(id);
  if (p.kind === 'xtream') return makeStreamUrl(p, type, id, ext);
  const list = await getM3u(p);
  const item = list.find(x => x.id === id && x.type === type);
  if (!item) throw new Error('العنصر غير موجود بالقائمة');
  return item.url;
}
async function probeCatalogSource(body){
  const p=findProfile(body.profile),type=String(body.type||'');
  if(!validType(type))throw Error('نوع المصدر غير صالح');
  let id=String(body.id||''),ext=String(body.ext||'').toLowerCase();
  if(p.kind==='xtream')vId(id);
  if(type==='series'&&p.kind==='xtream'){
    const info=await providerJson(p,'get_series_info',{series_id:id});
    const matches=flattenEpisodes(info.episodes).filter(ep=>String(ep.season)===String(body.season)&&Number(ep.episode_num)===Number(body.episode));
    if(matches.length!==1)return {ok:false};
    id=vId(matches[0].id);ext=matches[0].container_extension||'mp4';
  }
  if(!/^[a-z0-9]{2,5}$/.test(ext))throw Error('امتداد غير صالح');
  const remote=await resolveItemRemote(p,type,id,ext);
  const start=performance.now();
  const {response,url}=await safeFetch(p,remote,{headers:{Range:'bytes=0-65535',Referer:new URL(p.url).origin+'/'},timeout:5000});
  try{
    if(!response.ok||!response.body)return {ok:false};
    const reader=response.body.getReader();
    try{
      const first=await reader.read();if(!first.value?.length)return {ok:false};
      const ms=Math.max(1,Math.round(performance.now()-start));
      let height=0;
      if(/mpegurl/i.test(response.headers.get('content-type')||'')||/\.m3u8?(?:\?|$)/i.test(url)){
        let n=first.value.length;const chunks=[Buffer.from(first.value.subarray(0,65536))];
        while(n<65536){const row=await reader.read();if(row.done)break;chunks.push(Buffer.from(row.value.subarray(0,65536-n)));n+=row.value.length;}
        for(const m of Buffer.concat(chunks).toString('utf8').matchAll(/RESOLUTION=\d+x(\d+)/gi))height=Math.max(height,Number(m[1]));
      }
      return {ok:true,ms,height};
    }finally{await reader.cancel().catch(()=>{});}
  }catch{return {ok:false};}
}
async function route(req, res) {
  const reqUrl = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  const path = reqUrl.pathname;
  if (!['localhost', HOST].includes(String(req.headers.host || '').split(':')[0])) return fail(res, 'Invalid Host header', 403);
  if (!path.startsWith('/api/')) return serveStatic(path, res);
  // MPV can only access the specifically granted media and its HLS resources.
  if (req.method === 'GET' && /^\/api\/external\/[a-f0-9]{48}(?:\/(?:stream|live)\.m3u8)?$/.test(path)) {
    const token = path.split('/')[3];
    const grant = getExternalGrant(token);
    if (!grant) return fail(res, 'رابط التشغيل الخارجي منتهي أو غير صالح', 410);
    if(path.endsWith('/live.m3u8')&&!grant.decoderRemote)return fail(res,'الجلسة غير متاحة',410);
    if(grant.initialPlaylist){const manifest=grant.initialPlaylist;delete grant.initialPlaylist;res.writeHead(200,{'Content-Type':'application/vnd.apple.mpegurl','Cache-Control':'no-store'});res.end(manifest);return;}
    if(grant.profileId==='offline')return offlineLibrary.stream(grant.id,req,res);
    if(path.endsWith('/stream.m3u8'))grant.vodOnly=true;
    const p=await mediaProvider(downloadProvider(grant.profileId,grant.id),grant.id);
    return streamToClient(req, res, p, grant.decoderRemote||await resolveItemRemote(p, grant.type, grant.id, grant.ext), false, '', token,Boolean(grant.decoderRemote));
  }
  if (req.method === 'GET' && /^\/api\/external-proxy\/[a-f0-9]{48}(?:\/segment\.(?:m3u8|ts|m4s|mp4|aac|mp3|vtt|webvtt|key|bin|cmfv|cmfa))?$/.test(path)) {
    const token = path.split('/')[3];
    const grant = getExternalGrant(token);
    if (!grant) return fail(res, 'رابط التشغيل الخارجي منتهي أو غير صالح', 410);
    const remote = reqUrl.searchParams.get('u');
    if (!remote || remote.length > 8000) throw new Error('رابط جزء البث غير صالح');
    return streamToClient(req,res,await mediaProvider(downloadProvider(grant.profileId,grant.id),grant.id),remote,false,'',token,path.endsWith('.m3u8'));
  }
  if (req.method === 'GET' && /^\/api\/download\/[a-f0-9]{48}$/.test(path)) {
    // Brief, unguessable, bearer link for the local download manager or an external player which has no NOVA cookie.
    const token = path.split('/')[3];
    const g = downloadGrants.get(token);
    if (!g || g.expires < Date.now()) { downloadGrants.delete(token); return fail(res, 'انتهت صلاحية رابط التحميل؛ أنشئ رابطًا جديدًا من NOVA', 410); }
    const p=await mediaProvider(downloadProvider(g.profileId,g.id),g.id);
    return streamToClient(req, res, p, await resolveItemRemote(p, g.type, g.id, g.ext), true, g.filename);
  }
  if (!authenticated(req) || !checkSameOrigin(req)) return fail(res, 'Unauthorized local request', 403);
  if(path==='/api/party'&&req.method==='POST'){
    const body=await readJson(req,900000);
    if(body.action==='networks')return json(res,(await partyNetworks()).map(({name,address})=>({name,address})));
    if(body.action==='cloud')return json(res,await cloud().state());
    if(body.action==='cloudSave'){try{return json(res,await cloud().save({address:body.address,key:body.key}))}catch(e){return fail(res,e.message,409)}}
    if(body.action==='cloudForget')return json(res,await cloud().forget());
    if(body.action==='cloudOpen'){try{return json(res,await cloud().open(body.address?{address:body.address,key:body.key}:{}))}catch(e){return fail(res,e.message,409)}}
    if(body.action==='create'){
      if(openingParty||(party&&!party.closed))return fail(res,'غرفة قائمة بالفعل',409);
      openingParty=true;
      try{
        const networks=await partyNetworks(),chosen=networks.find(n=>n.address===body.ip)||networks[0];
        if(!chosen)return fail(res,'اتصل بشبكة Wi-Fi أو كابل محلي أولاً',409);
        party=await createParty(chosen.address,await keptCertificate(join(DATA_DIR,'party-certificate.json'),chosen.address).catch(()=>undefined));
        const {url,owner,expires}=party;
        return json(res,{url,owner,expires});
      }finally{openingParty=false}
    }
    if(!party||party.closed)return fail(res,'انتهت الغرفة',410);
    return json(res,party.handle(body));
  }
  if(req.method==='POST'&&path==='/api/live/open'){
    const body=await readJson(req);const p=findProfile(body.profile);const id=String(body.id||'');
    if(p.kind==='xtream')vId(id);
    if(res.destroyed)return;
    const opening=new AbortController();
    let session;
    res.once('close',()=>{
      if(res.writableFinished)return;
      opening.abort();
      if(session)livePlayer.close(session.key);
    });
    try{
      session=await livePlayer.open(await mediaProvider(p,id),id,body.ext,body.compatible===true,opening.signal);
      if(opening.signal.aborted||res.destroyed)return livePlayer.close(session.key);
      return json(res,session);
    }catch(error){
      if(!opening.signal.aborted&&!res.destroyed)throw error;
      return;
    }
  }
  const sampleRoute=path.match(/^[/]api[/]live[/]([a-f0-9]{36})[/]timing$/);
  if(req.method==='GET'&&sampleRoute)return json(res,livePlayer.sample(sampleRoute[1]));
  const liveRoute=/^\/api\/live\/([a-f0-9]{36})(?:\/(?:index\.m3u8|stream\.mp4))?$/.exec(path);
  if(liveRoute&&req.method==='DELETE'){livePlayer.close(liveRoute[1]);return json(res,{ok:true});}
  if(liveRoute&&req.method==='GET')return livePlayer.serve(liveRoute[1],req,res);
  if(req.method==='GET'&&/^\/api\/offline\/[a-f0-9]{32}\/poster$/.test(path)){
    try{const data=await offlineLibrary.poster(path.split('/')[3]);res.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'private, max-age=300'});res.end(data);}catch{res.writeHead(204,{'Cache-Control':'no-store'});res.end();}return;
  }
  if(path==='/api/offline/folders'&&req.method==='GET')return json(res,await offlineLibrary.folders());
  if(path==='/api/tv/airplay'&&req.method==='GET')return json(res,{installed:await airplay.installed()});
  if(path==='/api/tv/airplay'&&req.method==='POST'){const {device,pin,action}=await readJson(req);
    if(action==='setup')await airplay.setup();else if(action==='pair')await television.pair(device);else if(action==='confirm')await television.confirm(device,pin);else if(action==='cancel')airplay.cancel();else return fail(res,'Invalid action',400);return json(res,{ok:true});}
  if(path==='/api/tv/devices'&&req.method==='GET')return json(res,await television.known());
  if(path==='/api/tv/name'&&req.method==='POST'){const {device,name}=await readJson(req);return json(res,await television.rename(String(device),name));}
  if(path==='/api/tv/control'&&req.method==='POST'){const {action,value}=await readJson(req);return json(res,await television.control(action,value));}
  if(path==='/api/tv/devices'&&req.method==='POST')return json(res,await television.list());
  if(path==='/api/tv/session'){
    if(req.method==='GET')return json(res,await television.live());
    if(req.method==='DELETE'){await television.stop();return json(res,{ok:true});}
    if(req.method==='POST'){const item=await readJson(req,4e6);return json(res,await television.start(item.device,item));}
  }
  if(path==='/api/offline/manage'&&req.method==='POST')return json(res,{id:await offlineLibrary.manage(await readJson(req))});
  if(path==='/api/drive/status'&&req.method==='GET')return json(res,{connected:await googleDrive.connected(),upload:await googleDrive.canUpload(),uploadAccount:await googleDrive.uploadAccount()});
  if(path==='/api/drive/upload'&&req.method==='POST')return json(res,await googleDrive.uploads.start(String((await readJson(req)).id||'')));
  const uploadMatch=/^\/api\/drive\/upload\/([a-f0-9-]{36})$/.exec(path);
  if(uploadMatch&&req.method==='GET')return json(res,googleDrive.uploads.get(uploadMatch[1]));
  if(uploadMatch&&req.method==='DELETE'){googleDrive.uploads.cancel(uploadMatch[1]);return json(res,{ok:true});}
  if(path==='/api/drive/files'&&req.method==='GET')return json(res,await googleDrive.list(reqUrl.searchParams.get('parent')||'root',reqUrl.searchParams.get('page')||''));
  if(path==='/api/drive/save'&&req.method==='POST'){const b=await readJson(req);return json(res,{id:await googleDrive.save(b.id,offlineLibrary,b.folder||'')});}
  if(req.method==='GET'&&path==='/api/offline')return json(res,await offlineLibrary.list());
  if((req.method==='GET'||req.method==='HEAD')&&/^\/api\/offline\/[a-f0-9]{32}$/.test(path))return offlineLibrary.stream(path.split('/').pop(),req,res);
  if(req.method==='POST'&&path==='/api/download-import')return json(res,await importDownloadList(await readJson(req,8*1024*1024+20000)));
  if (req.method === 'GET' && path === '/api/watch-progress') return json(res,watchProgress.load());
  if (req.method === 'POST' && path === '/api/watch-progress') {
    if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return fail(res,'JSON required',415);
    const body=await readJson(req);
    if(body?.patch===true)watchProgress.patch(body.changes);else watchProgress.save(body);
    return json(res,{ok:true});
  }
  if (req.method === 'GET' && path === '/api/epg') return fail(res, 'تم تعطيل دليل البرامج في Infinity', 410);
  if(path==='/api/library/metadata'){
    if(req.method==='GET')return json(res,workMetadata().read(Number(reqUrl.searchParams.get('cursor')||0)));
    if(req.method!=='POST')return fail(res,'Method not allowed',405);
    if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return fail(res,'JSON required',415);
    const body=await readJson(req);
    return json(res,workMetadata().write(body.rows,body.migration===true));
  }
  if(path==='/api/library/match'){
    const q=req.method==='POST'?await readJson(req):Object.fromEntries(reqUrl.searchParams),type=q.type==='series'?'series':'movie',id=String(q.id||'').slice(0,256);
    const p=findProfile(q.profile);
    if(req.method==='GET')return json(res,{current:libraryWorks().get(p.id,type,id),options:await libraryWorks().options(p.id,type,id,String(q.q||'').slice(0,150))});
    if(req.method!=='POST'||!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return fail(res,'JSON required',415);
    return json(res,{current:await libraryWorks().fix(p.id,type,id,q.pick)});
  }
  if(path==='/api/ratings/coverage'&&req.method==='GET')return json(res,libraryWorks().status());
  if(path==='/api/library/day'&&req.method==='GET')return json(res,await libraryDay(Number(new URL(req.url,'http://x').searchParams.get('since'))||0));
  if(path==='/api/library/fill'&&req.method==='POST'){if(!warming)libraryWorks().fill();return json(res,libraryWorks().gaps());}
  if(path==='/api/library/rescan'&&req.method==='POST'){if(!warming)libraryWorks().recheck();return json(res,libraryWorks().status());}
  if(path==='/api/ratings/imdb'&&req.method==='POST'){const result=await allRatings().importIMDb();libraryWorks().recheck();return json(res,result);}
  if(req.method==='GET'&&path==='/api/ratings/keys'){
    const s=libraryWorks().status(),use=await keyUsage.read(),part=n=>s.total?n/s.total:0;
    return json(res,{...ratings.getKeys(),total:s.total,tmdb:{end:lastFour(ratingKeys.tmdbKey),coverage:part(s.tmdb)},omdb:{end:lastFour(ratingKeys.omdbKey),coverage:part(s.imdb),today:use.omdb}});
  }
  if(req.method==='POST'&&path==='/api/ratings/test'){
    const {service}=await readJson(req);if(!['tmdb','omdb'].includes(service))return fail(res,'Unknown service',400);
    return json(res,await testKey(service,service==='tmdb'?ratingKeys.tmdbKey:ratingKeys.omdbKey,(...args)=>metadataFetch(...args)));
  }
  if (req.method === 'GET' && path === '/api/ratings/config') return json(res, ratings.getKeys());
  if (req.method === 'POST' && path === '/api/ratings/config') {
    const body=await readJson(req);
    if((body.tmdbKey&&String(body.tmdbKey).length>500)||(body.omdbKey&&String(body.omdbKey).length>200))throw new Error('مفتاح API غير صالح');
    const fields=['tmdbKey','omdbKey'];
    const update=ratingWrite.then(async()=>{
      const next={...ratingKeys};
      for(const field of fields){
        if(body.remove===field)next[field]='';
        else if(typeof body[field]==='string'&&body[field].trim())next[field]=body[field].trim();
      }
      const added=next.tmdbKey&&next.tmdbKey!==ratingKeys.tmdbKey;await writePrivate(RATINGS_FILE,encrypt(next));ratingKeys=next;if(added)libraryWorks().recheck();return ratings.setKeys(next);
    });ratingWrite=update.catch(()=>{});return json(res,await update);
  }
  if(path==='/api/speech/options'){
    if(req.method==='GET')return json(res,speechStatus());
    if(req.method==='POST'){const change=await readJson(req);const write=speechSave.then(async()=>{const next=voiceOptions(speechOptions,change);await writePrivate(SPEECH_FILE,encrypt(next));speechOptions=next;return speechStatus();});speechSave=write.catch(()=>{});return json(res,await write);}
  }
  if(path.startsWith('/api/ai/'))await keysReady;
  if(path==='/api/ai/status'&&req.method==='GET')return json(res,await assistant.status());
  if(path==='/api/ai/models'&&req.method==='GET')return json(res,await assistant.models());
  if(path.startsWith('/api/ai/')&&req.method==='POST'){
    const body=await readJson(req);
    if(path==='/api/ai/options')return json(res,await assistant.change(body));
    if(path==='/api/ai/key'){await saveAssistantKey(body.source,body.key);if(body.source==='gemini')await assistant.change({free:false});return json(res,await assistant.status());}
    if(path==='/api/ai/test')return json(res,['chatgpt','local',...Object.keys(KEYED)].includes(body.source)?await assistant.test(body.source):{ok:false,reason:'service'});
    if(path==='/api/ai/names')return json(res,body.action==='start'?assistant.start(Math.min(20000,Math.max(1,Math.trunc(Number(body.agreed))||1))):body.action==='stop'?assistant.stop():await assistant.estimate());
    if(path==='/api/ai/chat'){
      void people().warm();void discoveries().wake();
      const stop=new AbortController();res.once('close',()=>stop.abort());
      return json(res,await assistant.chat(body.messages,body.now||null,stop.signal));
    }
    if(path==='/api/ai/search'){
      const q=typeof body.q==='string'?body.q.trim():'';if(!q||q.length>500)return fail(res,'اكتب طلبك في حدود 500 حرف',400);
      const stop=new AbortController();res.once('close',()=>stop.abort());
      const got=await assistant.find(q,body.previous,stop.signal,body.plan||null);
      // The story goes along, so that the assistant can tell what each title is about.
      for(const row of [...(got.rows||[]),...(got.unsure||[])].slice(0,10))if(row.facts&&row.type!=='live')for(const s of row.sources||[]){const plot=s.plot||libraryWorks().get(s.profile||s.profileId,row.type,s.id)?.plot;if(plot){row.facts.story=String(plot).slice(0,320);break;}}
      return json(res,got);
    }
  }
  if(req.method==='GET'&&path==='/api/episode-ratings'){
    const title=(reqUrl.searchParams.get('title')||'').slice(0,150),year=reqUrl.searchParams.get('year')||'';
    return json(res,await enrichment.episodeRatings(title,year));
  }
  if(req.method==='GET' && ['/api/story','/api/tomatometer'].includes(path)){
    const args=Object.fromEntries(reqUrl.searchParams),{title='',type='',lang='ar'}=args;
    if(title.trim().length<2||title.length>150||!['movie','series'].includes(type)||!['ar','en','it','fr','es'].includes(lang))return fail(res,'Invalid title',400);
    const work=await knownWork(args,path==='/api/story');
    if(work?.unknown)return json(res,path==='/api/story'?{story:null,unknown:true}:{score:null});
    // A pinned work without a public id is known only by its own page: do not look for it by name.
    if(work?.state==='fixed'&&!work.imdb&&!work.tmdb)return json(res,path==='/api/story'?{story:work.plot?{plot:work.plot,lang:/[\u0600-\u06ff]/.test(work.plot)?'ar':'en',credit:work.credit||''}:null}:{score:null});
    Object.assign(args,lookupArgs(args,work));
    if(path==='/api/tomatometer'){
      const api=ratings.getKeys().omdbConfigured?await ratings.lookup(args):null;
      const known=api?.sources.find(s=>s.name==='Rotten Tomatoes' && /^\d{1,3}%$/.test(s.display));
      return json(res,{score:known||await stories.tomato(args)});
    }
    const story=await stories.story(args,async()=>{
      const [a,b]=await Promise.all([ratings.lookup(args).catch(()=>({})),enrichment.lookup(args).catch(()=>({}))]);
      const candidates=[a,b].filter(s=>s.plot).map(s=>({...s,lang:s.plotLang||(/[\u0600-\u06ff]/.test(s.plot)?'ar':'en')})).sort((x,y)=>Number(y.lang===lang)-Number(x.lang===lang)||y.plot.length-x.plot.length);
      return candidates[0]||null;
    });
    return json(res,{story});
  }
  if(req.method==='POST' && path==='/api/search/story-index'){warming??=warmLibrary().catch(()=>{}).finally(()=>{warming=null;});return json(res,{ok:true});}
  if(req.method==='GET'&&path==='/api/search/discover'){
    const q=reqUrl.searchParams.get('q')?.trim();if(!q||q.length>650)return fail(res,'Invalid query',400);
    const lang=reqUrl.searchParams.get('lang')||'ar',i=parseQuery(q),m=localMeaning(q)||(!i.recommend&&i.text.split(' ').length<=7?await identityIndex.resolve(q,{lang,type:i.type}):null);
    const [web,indexed]=await Promise.all([m?.mode==='title'?{rows:[]}:discoverWeb(m?canon(m,i.type):q,lang),m?discoveries().search(q,m):{rows:[]}]);
    return json(res,{...web,actor:m?.mode==='actor'||web.actor,identity:m?{canonical:m.canonical,aliases:m.aliases}:null,rows:[...indexed.rows,...web.rows]});
  }
  if(req.method==='GET'&&path==='/api/ai/wake')return json(res,await assistant.called());
  if(req.method==='GET'&&path==='/api/search/names'){const q=(reqUrl.searchParams.get('q')||'').trim();if(!q||q.length>200)return fail(res,'Invalid query',400);return json(res,await searchNames(q));}
  if(req.method==='GET' && path==='/api/search/story'){const q=reqUrl.searchParams.get('q')||'';if(!q.trim()||q.length>800)return fail(res,'Invalid query',400);return json(res,await discoveries().search(q,undefined,{typed:true}));}
  if (req.method === 'GET' && path === '/api/ratings') {
    const title=reqUrl.searchParams.get('title')||'';
    const type=reqUrl.searchParams.get('type')||'movie';
    const year=reqUrl.searchParams.get('year')||'';
    if(!['movie','series'].includes(type)||title.length<2||title.length>150)throw new Error('طلب التقييم غير صالح');
    const lang=String(reqUrl.searchParams.get('lang')||'ar').slice(0,2);
    const light=reqUrl.searchParams.get('light')==='1',work=await knownWork({profile:reqUrl.searchParams.get('profile'),id:reqUrl.searchParams.get('id'),type},!light);
    // Cards need one number, and the scan already has it.
    if(work&&(light||work.unknown||!work.imdb&&!work.tmdb)){const known=mergeScores(work.sources);return json(res,{configured:ratings.getKeys(),unknown:work.unknown,state:work.state,cast:light?[]:work.cast||[],plot:light?'':work.plot||'',credit:work.credit||'',year:work.year||'',genre:work.genre||'',url:/^\d+$/.test(work.elcinema||'')?'https://elcinema.com/work/'+work.elcinema+'/':'',sources:known,average:known[0]?.rating??null});}
    if(light&&libraryWorks().progress().total)libraryWorks().hurry(reqUrl.searchParams.get('profile'),type,[reqUrl.searchParams.get('id')]);
    const args=lookupArgs({title,year,type,lang,imdb:reqUrl.searchParams.get('imdb')||'',tmdb:reqUrl.searchParams.get('tmdb')||''},work);
    const [configured,publicData,extra]=await Promise.all([ratings.lookup(args).catch(()=>({sources:[]})),enrichment.lookup(args).catch(()=>({})),allRatings().score(args).catch(()=>[])]);
    const synopsis=bestStory([configured,publicData,...(work?.plot?[{plot:work.plot,credit:work.credit}]:[])],lang);
    const sources=mergeScores(configured.sources,extra,publicData.sources,work?.sources);
    return json(res,{...configured,...publicData,state:work?.state||'',year:work?.year||'',genre:work?.genre||'',cast:castNames(work?.state==='fixed'&&work.cast?.length?work.cast:[...castNames(configured.cast),...castNames(publicData.cast),...castNames(work?.cast)]),plotLang:synopsis.plotLang,plot:synopsis.plot||'',credit:synopsis.credit,url:synopsis.url,sources,average:sources[0]?.rating??null});
  }
  if(req.method==='GET'&&path==='/api/artwork'){
    const type=reqUrl.searchParams.get('type')==='series'?'series':'movie',given=reqUrl.searchParams.get('imdb')||'';
    const work=given?null:await knownWork({profile:reqUrl.searchParams.get('profile'),id:reqUrl.searchParams.get('id'),type});
    return json(res,{...await artwork.find(given||(work&&!work.unknown?work.imdb:'')).catch(()=>({})),fixed:work?.state==='fixed',later:!given&&!work});
  }
  // Arab actors are written in Arabic and the others in Latin letters, whatever the seller wrote.
  if(req.method==='GET'&&path==='/api/actor-names'){
    const names=reqUrl.searchParams.getAll('name').slice(0,40).map(n=>n.slice(0,100));
    return json(res,{names:names.length?await written(names,{arab:/[\u0600-\u06ff]/.test(reqUrl.searchParams.get('title')||'')}).catch(()=>({})):{}});
  }
  if(req.method==='GET'&&path==='/api/cast-photos'){
    const names=reqUrl.searchParams.getAll('name').slice(0,40).map(n=>n.slice(0,100));
    const title=workTitle(reqUrl.searchParams.get('title')||'',reqUrl.searchParams.get('type')),type=reqUrl.searchParams.get('type')==='series'?'series':'movie';
    const work=title&&await knownWork({profile:reqUrl.searchParams.get('profile'),id:reqUrl.searchParams.get('id'),type});
    if(work?.unknown)return json(res,{photos:{}});
    if(title)return json(res,{photos:await faces.fromWork(names,{title,type,elcinema:work?.elcinema||'',year:work?.year||String(`${reqUrl.searchParams.get('year')||''} ${reqUrl.searchParams.get('title')||''}`).match(/\b(?:19|20)\d{2}\b/)?.[0]||''})});
    return json(res,{photos:await faces.lookup(names)});
  }
  if (req.method === 'GET' && path === '/api/status') return json(res, { name: 'Infinity Studio', version: '6.5.5-windows', providers: profiles.length, platform: 'node', indexedCatalog:Boolean(catalogIndex) });
  if(req.method==='POST' && path==='/api/catalog/index/clear'){
    const body=await readJson(req);
    const ids=body.profile ? [findProfile(body.profile).id] : profiles.map(p=>p.id);
    for(const id of ids){
      catalogIndex?.forget(id);clearUnified(id);
      for(const cacheKey of cache.keys())if(cacheKey.startsWith(id+':'))cache.delete(cacheKey);
    }
    return json(res,{ok:true,clearedProfiles:ids.length,indexed:Boolean(catalogIndex)});
  }

  if(req.method==='POST'&&path==='/api/library/probe')return json(res,await probeCatalogSource(await readJson(req)));
  if(req.method==='GET'&&path==='/api/library/works'){
    const data=await browseWorks(profiles,reqUrl.searchParams,catalogFor,(profile,type)=>libraryWorks().facts(profile,type));
    if(data.health){const s=libraryWorks().progress();data.health.indexed=s.total?s.checked/s.total:0;}
    return json(res,data);
  }
  if (req.method === 'GET' && path === '/api/library/search') return json(res, await unifiedLibrarySearch(reqUrl.searchParams));
  if(req.method==='POST'&&path==='/api/subscriptions/refresh'){const {id}=await readJson(req);return json(res,id?await refreshAccount(findProfile(id),true):await refreshSubscriptions());}
  if (req.method === 'GET' && path === '/api/profiles') return json(res, profiles.map(publicProfile));
  if (req.method === 'POST' && path === '/api/profiles/test') {
    // Checks a subscription before it is saved. Blank credentials while editing reuse the saved ones.
    const body = await readJson(req);
    const old = body.profile ? profiles.find(x => x.id === String(body.profile)) : null;
    const kind = old?.kind || (String(body.kind || 'xtream') === 'm3u' ? 'm3u' : 'xtream');
    const url = body.url ? normalizeUrl(body.url, kind === 'm3u') : old?.url;
    if (!url) throw new Error('اكتب رابط السيرفر أولًا');
    const p = { id: 'connection-test', kind, url, username: String(body.username || '').trim() || old?.username || '', password: String(body.password || '') || old?.password || '' };
    const started = Date.now();
    const reach = (target, address, timeout) => safeFetch(target, address, { timeout }).catch(error => {
      const reason = String(error?.message) + ' ' + String(error?.cause?.code || '');
      throw new Error(error?.name === 'TimeoutError' ? 'السيرفر ما ردش في الوقت المحدد'
        : /fetch failed|ENOTFOUND|ECONNREFUSED|EAI_AGAIN|ECONNRESET/i.test(reason) ? 'تعذّر الوصول للسيرفر؛ راجع الرابط والبورت واتصال الإنترنت' : error.message);
    });
    if (kind === 'xtream') {
      if (!p.username || !p.password) throw new Error('أدخل اسم المستخدم وكلمة المرور');
      const address = new URL(makeXtreamUrl(p, '')); address.searchParams.delete('action');
      const { response } = await reach(p, address.href, 12000);
      if (!response.ok) { await response.body?.cancel(); throw new Error('السيرفر رد بـ HTTP ' + response.status); }
      let data; try { data = JSON.parse(await boundedUtf8(response, 1000000)); } catch { throw new Error('السيرفر رد بصيغة غير متوقعة؛ راجع الرابط'); }
      if (String(data?.user_info?.auth) === '0') return json(res, { ok: false, message: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
      const account = readAccount(data);
      return json(res, { ok: true, kind, ms: Date.now() - started, ...account });
    }
    const { response } = await reach(p, url, 15000);
    if (!response.ok) { await response.body?.cancel(); throw new Error('الرابط رد بـ HTTP ' + response.status); }
    const reader = response.body.getReader(); let text = '';
    try { while (text.length < 262144) { const { value, done } = await reader.read(); if (done) break; text += Buffer.from(value).toString('utf8'); } }
    finally { await reader.cancel().catch(() => {}); }
    if (!text.includes('#EXTM3U')) return json(res, { ok: false, message: 'الرابط لا يعرض قائمة M3U صالحة' });
    return json(res, { ok: true, kind, ms: Date.now() - started, entries: (text.match(/#EXTINF/g) || []).length, partial: text.length >= 262144 });
  }
  if (req.method === 'POST' && path === '/api/profiles') {
    if (profiles.length >= 20) throw new Error('الحد الأقصى 20 اشتراكًا');
    const body = await readJson(req);
    const kind = String(body.kind || 'xtream');
    if (!['xtream', 'm3u'].includes(kind)) throw new Error('نوع الاشتراك غير مدعوم');
    const name = String(body.name || '').trim().slice(0, 60);
    if (!name) throw new Error('اكتب اسمًا للاشتراك');
    const url = normalizeUrl(body.url, kind === 'm3u');
    const username = kind === 'xtream' ? String(body.username || '').trim() : '';
    const password = kind === 'xtream' ? String(body.password || '') : '';
    if (kind === 'xtream' && (!username || !password)) throw new Error('أدخل اسم المستخدم وكلمة المرور');
    const p = { id: makeId(), name, kind, url, username, password,...editable(body), ...(kind === 'm3u' ? { epgUrl: guideAddress(body.epgUrl) } : {}) };
    // Connection check is separate: some providers block automatic validation but work for streams.
    profiles.push(p);
    await saveProfiles();
    return json(res, publicProfile(p), 201);
  }
  if (req.method==='PUT' && /^\/api\/profiles\/[^/]+$/.test(path)) {
    const old=findProfile(path.split('/')[3]);
    const body=await readJson(req);
    if(body.kind && body.kind!==old.kind) throw new Error('نوع الاشتراك لا يمكن تغييره أثناء التعديل');
    const name=String(body.name??old.name).trim().slice(0,60);
    if(!name) throw new Error('اكتب اسم الاشتراك');
    const next={...old,...editable(body,old),name,url:body.url?normalizeUrl(body.url,old.kind==='m3u'):old.url,
      username:old.kind==='xtream'?(String(body.username||'').trim()||old.username):'',
      password:old.kind==='xtream'?(String(body.password||'')||old.password):'',
      ...(old.kind==='m3u'?{epgUrl:body.epgUrl===undefined?old.epgUrl||'':guideAddress(body.epgUrl)}:{})};
    if(next.url!==old.url||next.username!==old.username||next.password!==old.password){delete next.accountInfo;delete next.lastCheck;delete next.remindedFor;}profiles=profiles.map(x=>x.id===old.id?next:x);
    await saveProfiles();
    catalogIndex?.forget(old.id);clearUnified(old.id);
    await episodeIndex.remove(old.id);
    for(const k of cache.keys())if(k.startsWith(old.id+':'))cache.delete(k);
    return json(res,publicProfile(next));
  }
  if (req.method === 'DELETE' && path.startsWith('/api/profiles/')) {
    const id = path.split('/')[3];
    const before = profiles.length;
    profiles = profiles.filter(x => x.id !== id);
    if (before === profiles.length) return fail(res, 'Not found', 404);
    await episodeIndex.remove(id);
    await saveProfiles(); cache.clear();
    catalogIndex?.forget(id);clearUnified(id);
    return json(res, { ok: true });
  }
  if(req.method==='GET'&&path==='/api/search/media'){
    const p=findProfile(reqUrl.searchParams.get('profile')),type=reqUrl.searchParams.get('type'),q=normalizeSearchText((reqUrl.searchParams.get('q')||'').slice(0,160));
    if(!validType(type)||!q)return json(res,[]);
    const plan=compileSearch(q),rows=await catalogFor(p,type,'');
    const found=plan.search(rows,type,600).map(({row,matchedCast})=>{
      const {url,...safe}=row;
      return matchedCast?{...safe,matchedCast}:safe;
    });
    return json(res,found);
  }
  if (req.method === 'GET' && path === '/api/categories') {
    const p = findProfile(reqUrl.searchParams.get('profile'));
    const type = reqUrl.searchParams.get('type');
    if (!validType(type)) throw new Error('القسم غير صالح');
    return json(res, await categoriesFor(p, type));
  }
  if(req.method==='GET' && path==='/api/catalog/page'){
    const p=findProfile(reqUrl.searchParams.get('profile'));
    const type=reqUrl.searchParams.get('type');
    if(!validType(type))throw new Error('القسم غير صالح');
    const page=await indexedCatalogPage(p,type,reqUrl.searchParams);
    if(!page)return json(res,{indexed:false});
    return json(res,page);
  }
  if (req.method === 'GET' && path === '/api/catalog') {
    const p = findProfile(reqUrl.searchParams.get('profile'));
    const type = reqUrl.searchParams.get('type');
    if (!validType(type)) throw new Error('القسم غير صالح');
    const category = reqUrl.searchParams.get('category') || '';
    return json(res, await catalogFor(p, type, category));
  }
  if(path.startsWith('/api/sports')){
    if(req.method==='POST'&&path==='/api/sports/interests'){const mine=await sports.choose(await readJson(req,40000));sports.renew().catch(()=>{});return json(res,mine);}
    if(req.method==='POST'&&path==='/api/sports/remind')return json(res,await remind.set(await readJson(req,2000)));
    if(req.method==='POST'&&path==='/api/sports/fix')return json(res,await sports.fix(await readJson(req,4000)));
    if(req.method==='GET'&&path==='/api/sports/menu'){const menu=await sports.menu();if(!menu.busy)sports.renew().catch(()=>{});return json(res,{...menu,remind:await remind.view()});}
    if(req.method==='GET'&&path==='/api/sports/table')return json(res,await tables.table(reqUrl.searchParams.get('league')||''));
    if(req.method==='GET'&&path==='/api/sports/team')return json(res,await tables.results(reqUrl.searchParams.get('league')||'',reqUrl.searchParams.get('team')||''));
    if(req.method==='GET'&&path==='/api/sports/live'){const id=reqUrl.searchParams.get('league');return json(res,await sports.live(id?m=>sports.follows(m)||m.league===id:undefined));}
    if(req.method==='GET'&&path==='/api/sports/matches'){const got=await sports.matches({everything:reqUrl.searchParams.get('all')==='1',...(reqUrl.searchParams.get('past')==='1'?{from:Date.now()-48*36e5}:{})});return json(res,{...got,matches:await remind.mark(got.matches)});}
    if(req.method==='GET'&&path==='/api/sports/crest'){try{const {data,type}=await crest(reqUrl.searchParams.get('u')||'');res.writeHead(200,{'Content-Type':type,'Cache-Control':'private, max-age=86400','X-Content-Type-Options':'nosniff'});return res.end(data);}catch{res.writeHead(204,{'Cache-Control':'no-store'});return res.end();}}
  }
  if(path==='/api/episode-search'&&req.method==='GET')return json(res,await episodeIndex.query(String(reqUrl.searchParams.get('q')||'').slice(0,150),profiles));
  if(path==='/api/episode-index'&&req.method==='POST'){
    episodeIndex.start([...profiles],catalogFor,providerJson,p=>profiles.includes(p));return json(res,episodeIndex.status());
  }
  if(path==='/api/episode-index'&&req.method==='GET')return json(res,episodeIndex.status());
  if (req.method === 'GET' && path === '/api/info') {
    const p = findProfile(reqUrl.searchParams.get('profile'));
    const type = reqUrl.searchParams.get('type');
    if (!['movie', 'series'].includes(type)) throw new Error('المعلومات غير مدعومة لهذا القسم');
    if (p.kind === 'm3u') return json(res, { info: {}, episodes: {} });
    const id = vId(reqUrl.searchParams.get('id'));
    const result=type==='series'&&reqUrl.searchParams.get('family')==='1'?await seriesFamily(p,id,catalogFor,providerJson):await providerJson(p,type==='movie'?'get_vod_info':'get_series_info',type==='movie'?{vod_id:id}:{series_id:id});
    if(type==='series'){const name=String(result.info?.name||reqUrl.searchParams.get('title')||'').slice(0,350);if(name)await episodeIndex.put(p.id,id,name,result.episodes);}
    if(type==='movie')rememberFilm(p,id,result);
    return json(res,result);
  }
  // Catch-up (Xtream TV archive). Past programmes come from get_simple_data_table, where the
  // provider marks each recorded one with has_archive. "start" is the provider's own local
  // wall-clock time, which is exactly what the timeshift URL expects, so no timezone maths.
  if (req.method === 'POST' && path === '/api/catchup/programs') {
    const body = await readJson(req);
    const p = findProfile(body.profile);
    if (p.kind !== 'xtream') return json(res, { supported: false, programs: [] });
    const id = vId(String(body.id || ''));
    const result = await providerJson(p, 'get_simple_data_table', { stream_id: id });
    const rows = Array.isArray(result?.epg_listings) ? result.epg_listings : [];
    const now = Date.now() / 1000, oldest = now - 8 * 86400;
    const programs = rows.filter(r => r && String(r.has_archive) === '1').map(r => {
      const startTs = Number(r.start_timestamp), stopTs = Number(r.stop_timestamp ?? r.end_timestamp);
      const local = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})/.exec(String(r.start || ''));
      if (!local || !Number.isFinite(startTs) || !Number.isFinite(stopTs) || stopTs <= startTs) return null;
      return { title: String(r.title || '').slice(0, 500), description: String(r.description || '').slice(0, 2000), start_timestamp: String(startTs), stop_timestamp: String(stopTs), start: `${local[1]}:${local[2]}-${local[3]}`, duration: Math.min(600, Math.max(1, Math.ceil((stopTs - startTs) / 60))) };
    }).filter(r => r && Number(r.stop_timestamp) <= now + 60 && Number(r.start_timestamp) >= oldest)
      .sort((a, b) => Number(b.start_timestamp) - Number(a.start_timestamp)).slice(0, 400);
    return json(res, { supported: true, programs });
  }
  if (req.method === 'GET' && path === '/api/catchup/play') {
    const p = findProfile(reqUrl.searchParams.get('profile'));
    if (p.kind !== 'xtream') throw new Error('الأرشيف متاح لاشتراكات Xtream فقط');
    const id = vId(String(reqUrl.searchParams.get('id') || ''));
    const start = String(reqUrl.searchParams.get('start') || ''), duration = Number(reqUrl.searchParams.get('duration'));
    if (!/^\d{4}-\d{2}-\d{2}:\d{2}-\d{2}$/.test(start)) throw new Error('وقت بداية غير صالح');
    if (!Number.isInteger(duration) || duration < 1 || duration > 600) throw new Error('مدة غير صالحة');
    const remote = `${p.url}/timeshift/${encodeURIComponent(p.username)}/${encodeURIComponent(p.password)}/${duration}/${start}/${id}.m3u8`;
    return await streamToClient(req, res, await mediaProvider(p, id), remote, false, '', null, true);
  }
  if (req.method === 'POST' && path === '/api/epg/batch') {
    const body = await readJson(req);
    const p = findProfile(body.profile);
    if (p.kind === 'm3u') return json(res, await m3uGuideBatch(p, body.ids));
    if (p.kind !== 'xtream') return json(res, { supported: false, channels: [] });
    const input = body.ids;
    if (!Array.isArray(input) || input.length < 1 || input.length > 30) throw new Error('عدد القنوات في طلب EPG يجب أن يكون بين 1 و30');
    const ids = [...new Set(input.map(vId))];
    if (body.refresh === true) {
      for (const id of ids) cache.delete(`${p.id}:api:get_short_epg:${JSON.stringify({ stream_id:id,limit:'6' })}`);
    }
    const channels = new Array(ids.length);
    let cursor = 0;
    const workers = Array.from({ length: Math.min(4,ids.length) }, async () => {
      while (cursor < ids.length) {
        const i = cursor++;
        try {
          const result = await providerJson(p, 'get_short_epg', { stream_id: ids[i], limit: '6' });
          channels[i] = { id: ids[i], listings: publicEpgListings(result) };
        } catch {
          channels[i] = { id: ids[i], listings: [], unavailable: true };
        }
      }
    });
    await Promise.all(workers);
    return json(res, { supported: true, channels });
  }
  if (req.method === 'POST' && path === '/api/playlist-export') {
    const body = await readJson(req);
    const p = findProfile(body.profile);
    const type = String(body.type || 'movie');
    if (!validType(type)) throw new Error('نوع القائمة غير معروف');
    const format = body.format === 'txt' ? 'txt' : 'm3u';
    const category = String(body.category || '').slice(0,150);
    const query = String(body.query || '').trim().toLowerCase().slice(0,150);
    const maxEntries = Math.min(3000, Math.max(1, Math.floor(Number(body.limit || 500))));
    let catalog = await catalogFor(p,type,category);
    if (query) catalog = catalog.filter(x => x.name.toLowerCase().includes(query));
    if (Array.isArray(body.ids)) {
      // Ordered selection mode: preserve the caller's order and never fall back to the whole catalog.
      const idIndex = new Map(catalog.map(item => [String(item.id), item]));
      catalog = [...new Set(body.ids.slice(0,3000).map(String))]
        .map(id => idIndex.get(id)).filter(Boolean);
    }
    if (!catalog.length) throw new Error('لا يوجد محتوى مطابق للاختيار');
    const entries = [];
    const errors = [];
    if (type === 'series' && p.kind === 'xtream') {
      // The exported playlist contains individual episodes, not non-playable series IDs.
      const shows = catalog.slice(0,Math.min(3000,Math.max(1,Number(body.maxShows||20))));
      for (let start=0;start<shows.length && entries.length<maxEntries;start+=4) {
        const batch = await Promise.allSettled(shows.slice(start,start+4).map(show => body.family&&shows.length===1?seriesFamily(p,vId(show.id),catalogFor,providerJson):providerJson(p,'get_series_info',{series_id:vId(show.id)})));
        for (let j=0;j<batch.length && entries.length<maxEntries;j++) {
          const show = shows[start+j]; const result=batch[j];
          if (result.status!=='fulfilled') { errors.push(show.name); continue; }
          for (const ep of flattenEpisodes(result.value.episodes||{}).sort((a,b) => Number(a.season)-Number(b.season) || Number(a.episode_num||a.episode||0)-Number(b.episode_num||b.episode||0))) {
            if (body.season && String(ep.season)!==String(body.season)) continue;
            const ext=String(ep.container_extension||'mp4').toLowerCase();
            if (!/^[a-z0-9]{2,5}$/.test(ext)) continue;
            if (entries.length>=maxEntries) break;
            entries.push({parentId:String(show.id),episodeId:String(ep.id),season:String(ep.season),name:episodeFilename(show.name,ep).replace(/\.[^.]+$/,''),group:`${show.name} / Season ${ep.season}`,url:makeStreamUrl(p,'series',ep.id,ext),logo:show.logo});
          }
        }
      }
    } else {
      for (const item of catalog.slice(0,maxEntries)) {
        const url = p.kind === 'm3u' ? (await resolveItemRemote(p,type,item.id,item.extension)) : makeStreamUrl(p,type,item.id,item.extension);
        entries.push({ parentId:String(item.id),name:item.name,group:String(item.category||item.categoryId||type),logo:item.logo, tvgId:item.epgId,url });
      }
    }
    if (!entries.length) throw new Error('لم يتم العثور على روابط تشغيل قابلة للتصدير');
    return json(res, { text:playlistText(entries,format),
      // Only ordered exports need structured entries for interleaving across sources.
      ...(body.includeEntries === true ? {entries} : {}),
      count:entries.length,errors:errors.slice(0,15),truncated:entries.length>=maxEntries,credentialsIncluded:p.kind==='xtream',format });
  }
  if (req.method === 'POST' && path === '/api/external-link') {
    const body = await readJson(req);
    const p = body.profile==='offline'?{id:'offline',kind:'offline'}:findProfile(body.profile);
    const type = String(body.type || '');
    const id = String(body.id || '');
    const ext = String(body.ext || '');
    if(p.kind==='offline'&&!(await offlineLibrary.list()).some(row=>row.id===id))throw Error('ملف غير معروف');
    // Verify the M3U entry exists before issuing a playback grant.
    if (p.kind === 'm3u') await resolveItemRemote(p, type, id, ext);
    return json(res, { url: grantExternalPlayback(p, type, id, ext), expiresSeconds: EXTERNAL_PLAY_TTL_MS / 1000 });
  }
  if (req.method === 'POST' && path === '/api/download-link') {
    const body = await readJson(req);
    const p = findProfile(body.profile);
    const type = String(body.type || '');
    const id = String(body.id || '');
    let ext = String(body.ext || '').toLowerCase();
    if (!['movie','series'].includes(type)) throw new Error('لا يمكن تحميل القنوات المباشرة كملف');
    if (p.kind === 'm3u') {
      const list = await getM3u(p);
      const item = list.find(x => x.id === id && x.type === type);
      if (!item) throw new Error('العنصر غير موجود بالقائمة');
      ext = new URL(item.url).pathname.match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase() || ext;
    }
    if (!/^[a-z0-9]{2,5}$/.test(ext)) throw new Error('صيغة الفيديو غير معروفة؛ افحص معلومات المصدر');
    // Probe headers; some Xtream servers advertise mp4 but redirect to a HLS manifest.
    // Do not download the media here: cancel the tiny probe immediately.
    let mode = ['m3u8','m3u'].includes(ext) ? 'hls' : 'direct';
    try {
      const remote = await resolveItemRemote(p,type,id,ext);
      const {response,url} = await safeFetch(p,remote,{headers:{Range:'bytes=0-0'},timeout:8500});
      const contentType = String(response.headers.get('content-type') || '');
      if (/mpegurl/i.test(contentType) || /\.m3u8(?:\?|$)/i.test(url)) mode='hls';
      await response.body?.cancel().catch(()=>{});
    } catch { /* Provider may forbid small range probes; actual download will report any failure. */ }
    if (mode === 'hls') return json(res,{mode:'hls',format:'hls',url:grantExternalPlayback(p,type,id,ext),name:safeFilename(body.name || 'NOVA-video')+'.mp4',expiresSeconds:EXTERNAL_PLAY_TTL_MS/1000});
    if (!isDirectDownloadExtension(ext)) throw new Error('هذا الملف ليس صيغة مباشرة معروفة؛ استخدم مشغل MPV أو تحقق من امتداد المصدر');
    return json(res,{mode:'direct',format:'direct',url:grantDownload(p,type,id,ext,`${safeFilename(body.name || 'NOVA-video')}.${ext}`),name:`${safeFilename(body.name || 'NOVA-video')}.${ext}`,expiresSeconds:GRANT_TTL_MS/1000});
  }
  if (req.method === 'POST' && path === '/api/download-batch') {
    const body = await readJson(req);
    const p = findProfile(body.profile);
    if (p.kind !== 'xtream') throw new Error('تحميل المواسم يتطلب اشتراك Xtream يحتوي على معلومات الحلقات');
    const seriesId = vId(body.seriesId);
    const info = body.family?await seriesFamily(p,seriesId,catalogFor,providerJson):await providerJson(p, 'get_series_info', { series_id: seriesId });
    const all = flattenEpisodes(info.episodes || {});
    const picked = all.filter(ep => !body.season || String(body.season) === String(ep.season));
    if (!picked.length) throw new Error('لا توجد حلقات متاحة');
    if (picked.length > 3000) throw new Error('الدفعة أكبر من 3000 حلقة. اختر موسمًا محددًا.');
    const name = safeFilename(body.name || 'Series');
    const links = picked.map(ep => {
      const ext = String(ep.container_extension || 'mp4').toLowerCase();
      const filename = episodeFilename(name, ep);
      const place = {season:Number(ep.season||ep.season_number)||1,episode:Number(ep.episode_num)||1};
      if (['m3u8','m3u'].includes(ext)) return {name:filename.replace(/\.[^.]+$/i,'.mp4'),url:grantExternalPlayback(p,'series',ep.id,ext),format:'hls',...place};
      if (!isDirectDownloadExtension(ext)) return null;
      return { name: filename, url: grantDownload(p,'series',ep.id,ext,filename,BATCH_GRANT_TTL_MS),format:'direct',...place };
    }).filter(Boolean);
    if (!links.length) throw new Error('الحلقات المتاحة ليست بصيغ يمكن تنزيلها');
    return json(res, { links, skipped: picked.length - links.length, expiresSeconds: BATCH_GRANT_TTL_MS / 1000 });
  }
  if (req.method === 'GET' && (path === '/api/play' || path === '/api/proxy')) {
    const p = findProfile(reqUrl.searchParams.get('profile'));
    if (path === '/api/proxy') {
      const u = reqUrl.searchParams.get('u');
      if (!u || u.length > 8000) throw new Error('رابط تشغيل غير صالح');
      return await streamToClient(req,res,await mediaProvider(p,reqUrl.searchParams.get('item')),u,false,'',null,reqUrl.searchParams.get('playlist')==='1');
    }
    const type = reqUrl.searchParams.get('type');
    if (!validType(type)) throw new Error('نوع المحتوى غير مدعوم');
    const id = reqUrl.searchParams.get('id');
    const target = await resolveItemRemote(p, type, id, reqUrl.searchParams.get('ext')); 
    return await streamToClient(req,res,await mediaProvider(p,id),target, reqUrl.searchParams.get('download') === '1');
  }
  return fail(res, 'Route not found', 404);
}
await initStore();
// Reclaim disk space from seek-cache folders a crashed session left in %TEMP%.
sweepStaleSeekCaches().catch(()=>{});
try{catalogIndex=await createCatalogIndex(INDEX_DIR);}catch(err){console.warn('NOVA indexed catalogs unavailable:',err.message);}
const server = http.createServer(async (req, res) => {
  try { await route(req, res); }
  catch (error) {
    if (error?.name === 'AbortError' || String(error?.message).includes('aborted')) return;
    const reason = error?.message || 'حدث خطأ غير متوقع';
    if (!res.headersSent) fail(res, reason, Number(error.status)||400);
    else if (!res.writableEnded) res.destroy();
  }
});
async function listenOn(port) {
  return await new Promise((resolveListen, rejectListen) => {
    const onError = (err) => { server.removeListener('listening', onListening); rejectListen(err); };
    const onListening = () => { server.removeListener('error', onError); resolveListen(); };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, HOST);
  });
}
async function startServer() {
  if (!Number.isInteger(PREFERRED_PORT) || PREFERRED_PORT < 1 || PREFERRED_PORT > 65535) {
    throw new Error('Invalid PORT: choose a number from 1 to 65535');
  }
  let connected = false;
  // Try the preferred port, then up to twenty neighboring ones (if available).
  for (let offset = 0; offset <= 20 && PREFERRED_PORT + offset <= 65535; offset++) {
    const candidate = PREFERRED_PORT + offset;
    try {
      await listenOn(candidate);
      connected = true;
      break;
    } catch (error) {
      if (process.platform === 'win32' && error?.code === 'EACCES') {
        // Windows can reserve a whole range. Let the OS choose an available port.
        break;
      }
      if (error?.code !== 'EADDRINUSE') throw error;
      console.log(`Port ${candidate} is occupied, trying another port...`);
    }
  }
  // The OS chooses a free port if every nearby port is taken.
  if (!connected) await listenOn(0);
  PORT = server.address().port;
  const address = `http://${HOST}:${PORT}`;
  console.log(`Infinity Studio started at ${address}`);
  console.log(`OPEN PLAYER: ${address}`);
  if (process.platform === 'win32' && process.env.NOVA_OPEN_BROWSER === '1') {
    // Only enabled by START_WINDOWS.bat; tests and service mode won't open a browser.
    const browser = spawn('cmd.exe', ['/d', '/s', '/c', `start "" "${address}"`], {
      detached: true, stdio: 'ignore', windowsHide: true
    });
    browser.on('error', err => console.warn('Could not launch browser:', err.message));
    browser.unref();
  }
  // The SQLite handle must be released before temporary profile directories can
  // be removed on Windows. POSIX may allow unlinking an open database, masking
  // leaked handles in tests. This close method is also used by Electron shutdown.
  let closing = null;
  const close = () => {
    if (closing) return closing;
    closing = (async () => {
      try {
        if(party&&!party.closed)party.handle({token:party.owner,action:'stop'});
        await television.stop().catch(()=>{});
        await new Promise((resolveClose, rejectClose) => {
          server.close(err => err && err.code !== 'ERR_SERVER_NOT_RUNNING' ? rejectClose(err) : resolveClose());
        });
      } finally {
        if(seekFiles){const current=seekFiles;seekFiles=null;await current.close();}
        if(workStore){workStore.close();workStore=null;}
        if(library){const works=library;library=null;await works.close();}
        if(ratingDb){ratingDb.close();ratingDb=null;}
        if(discovery){const index=discovery;discovery=null;await index.close();}
        const activeIndex = catalogIndex;
        catalogIndex = null;
        activeIndex?.close();
        cache.clear();clearUnified();
        providerInflight.clear();
        catalogInflight.clear();
        providerDnsCache.clear();
        downloadGrants.clear();
        externalPlayGrants.clear();
      }
    })();
    return closing;
  };
  return {url: address, port: PORT, close, sessionToken};
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const running = await startServer();
  let stopping = false;
  const shutdown = () => {
    if (stopping) return;
    stopping = true;
    running.close().then(() => { process.exitCode = 0; }, error => {
      console.error('NOVA shutdown error:', error.message);
      process.exitCode = 1;
    });
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
export { startServer, m3uItems, rewriteM3u, normalizeUrl, normalizedItems, describeDownloadGrant, renewDownloadSource };
