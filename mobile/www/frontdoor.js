/* What the assistant may do with the first screen of the television: its apps, their order, its look, its sounds, its sleep.
 * It locks nothing open: an app behind the secret number asks for that number on the television itself. */
import {shell} from './shell.js';
import {onTv} from './set.js';
const flat=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0652\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\p{L}\p{N}]+/gu,'');
/** The names that people say, for apps that write theirs otherwise. */
const SAID={youtube:['يوتيوب'],netflix:['نتفليكس','نتفلكس'],shahid:['شاهد'],downloader:['داونلودر','داون لودر'],spotify:['سبوتيفاي'],primevideo:['برايم','امازون برايم'],disney:['ديزني'],twitch:['تويتش'],chrome:['كروم']};
export function appNamed(list,said){const w=flat(said);if(!w)return null;const names=a=>{const n=flat(a.name);return [n,...Object.entries(SAID).filter(([k])=>n.includes(k)).flatMap(([,v])=>v.map(flat))];};return list.find(a=>names(a).includes(w))||list.find(a=>names(a).some(n=>n.length>2&&(n.includes(w)&&w.length>2||w.includes(n))))||null;}
const FLAG={contrast:['sharp',false],motion:['motion',true],sounds:['ticks',true],start_tone:['greet',true],assistant_mark:['mind-bar',true],row_continue:['row-begun',true],row_matches:['row-games',true],row_inputs:['row-inputs',true]};
export const SETTINGS=['look',...Object.keys(FLAG),'clock','language'],ACTIONS=['state','open_app','move_app','hide_app','show_app','lock_app','set','sleep_timer','volume','open_settings','open_apps','open_controls','open_inputs','turn_off'];
const yes=v=>/^(on|true|yes|1|show)$/i.test(v);
export async function frontDoor({action,app='',name='',value='',number=0},soon=go=>go()){
 if(!onTv)return {ok:false,error:'This works only on the television. On a phone, open the remote and speak to the television from there.'};
 const apps=await shell.apps().catch(()=>[]);let own={};try{own=JSON.parse(await shell.homeOwn()||'{}');}catch{}
 const save=async x=>{Object.assign(own,x);await shell.homeOwn(JSON.stringify(own));return {ok:true,now:x};},shut=own.pinned===true&&own['lock-set']===true;
 if(action==='state')return {ok:true,apps:apps.filter(a=>!a.hidden).map(a=>a.name),hidden:apps.filter(a=>a.hidden).map(a=>a.name),look:own.follow?'studio':own.auto?'auto':own.look||'night',...Object.fromEntries(Object.entries(FLAG).map(([k,[key,d]])=>[k,own[key]??d])),clock:own.clock||'tv',language:own.tongue||'studio',settings_locked:shut};
 if(action.endsWith('_app')){
  const a=appNamed(apps,app);if(!a)return {ok:false,error:'No app has this name.',apps:apps.map(a=>a.name)};
  if(action==='open_app'){soon(()=>shell.launch(a.id));return {ok:true,opening:a.name};}
  if(shut)return {ok:false,error:'The settings of the first screen are locked with a secret number. The person opens them on the television.'};
  if(action==='lock_app'){if(!own.pinned)return {ok:false,error:'There is no secret number yet. It is set under Settings, Lock.'};let l=[];try{l=JSON.parse(own.locked||'[]');}catch{}return (await save({locked:JSON.stringify([...new Set([...l,a.id])])}),{ok:true,locked:a.name});}
  const shown=apps.filter(x=>!x.hidden).map(x=>x.id),away=apps.filter(x=>x.hidden).map(x=>x.id);
  if(action==='move_app'){const l=shown.filter(i=>i!==a.id),at=Math.max(1,Math.min(l.length+1,number||1));l.splice(at-1,0,a.id);shell.order(l,away.filter(i=>i!==a.id));return {ok:true,app:a.name,place:at};}
  shell.order(shown.concat(action==='show_app'&&a.hidden?[a.id]:[]),action==='hide_app'?[...new Set([...away,a.id])]:away.filter(i=>i!==a.id));return {ok:true,[action==='hide_app'?'hidden':'shown']:a.name};
 }
 if(action==='set'){
  if(shut)return {ok:false,error:'The settings of the first screen are locked with a secret number. The person opens them on the television.'};
  if(name==='look'){const v={night:'night',dark:'night',black:'night',light:'light',day:'light',white:'light'}[value];if(v)return save({look:v,auto:false,follow:false});if(value==='auto')return save({auto:true,follow:false});if(value==='studio')return save({follow:true,auto:false});return {ok:false,error:'look is night, light, auto or studio.'};}
  if(FLAG[name])return save({[FLAG[name][0]]:yes(value)});
  if(name==='clock')return save({clock:{12:'12',24:'24'}[value]||''});
  if(name==='language')return save({tongue:['ar','en','fr','it','es'].includes(value)?value:''});
  return {ok:false,error:'Unknown setting.',settings:SETTINGS};
 }
 if(action==='sleep_timer'){const m=Math.max(0,Math.min(720,Math.round(number)));return await shell.rest(m).catch(()=>false)?{ok:true,minutes:m}:{ok:false,error:'The person has to allow Infinity Studio under Accessibility on the television first.'};}
 if(action==='volume'){const v=Math.max(0,Math.min(100,number))/100,now=await shell.level('sound',0);if(now===null)return {ok:false,error:'This television keeps its volume to itself.'};await shell.level('sound',v-now);return {ok:true,volume:Math.round(v*100)};}
 const door={open_settings:'control',open_apps:'apps',open_controls:'panel',open_inputs:'inputs'}[action];if(door){soon(()=>shell.door(door));return {ok:true};}
 if(action==='turn_off'){soon(()=>shell.power());return {ok:true};}
 return {ok:false,error:'Unknown action.'};
}
