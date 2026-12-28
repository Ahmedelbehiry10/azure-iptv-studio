/* The choices of the app in the hands of the assistant. What asks for a secret number is left to the person, and the names of the subscriptions stay on the device. */
import {shell} from './shell.js';
import {lib} from './library.js';
import {watch} from './watch.js';
import {own,lock} from './choices.js';
import {refresh} from './pages.js';
import {tongue} from './tongue.js';
import {onTv} from './set.js';
const yes=v=>/^(?:on|true|yes|1|dark)$/.test(v),bad=(...can)=>({ok:false,error:'This value is not possible.',values:can}),flat=s=>String(s||'').toLowerCase().replace(/[\s\-_.]+/g,'');
const FILM={audio:{original:'',ar:'ar',en:'en'},subtitles:{original:'',ar:'ar',en:'en',off:'off'},quality:{best:'',2160:'2160',1080:'1080',720:'720'},subtitle_size:{small:.8,normal:1,big:1.35},subtitle_background:{off:false,on:true},resume:{on:true,off:false}},KEYS={subtitles:'subs',subtitle_size:'words',subtitle_background:'plate'};
const back=(all,v)=>Object.keys(all).find(k=>all[k]===v)||'';
export const now=app=>({...Object.fromEntries(Object.entries(FILM).map(([k,all])=>[k,back(all,own.all[KEYS[k]||k])])),picture:app.pref.fit==='crop'?'fill':'whole',text_size:app.pref.text,language:tongue.now,look:app.pref.look,subscriptions:lib.accounts.length,subscription:lib.accounts.findIndex(a=>a.id===lib.now?.id)+1,children_lock:lock.on?'on':'off',...(onTv?{}:{download_quality:app.pref.saves,small_window:app.pref.small})});
/** One choice. `soon` puts off what would end the talk, such as a page that starts anew. */
export async function setting(app,key,value,soon=go=>go()){
 const v=String(value??'').trim().toLowerCase(),keep=(k,x)=>{app.pref[k]=x;app.save('pref',app.pref);};
 if(key==='state')return {ok:true,...now(app)};
 if(FILM[key]){
  const all=FILM[key],k=KEYS[key]||key;let x=v;if(key==='subtitle_size'&&/^(?:bigger|smaller)$/.test(v)){const s=Object.values(all),i=s.indexOf(own.all.words)+(v==='bigger'?1:-1);x=Object.keys(all)[Math.max(0,Math.min(s.length-1,i))];}
  if(!Object.hasOwn(all,x))return bad(...Object.keys(all));own.take(k,all[x]);if(['words','plate'].includes(k))shell.film('words',{v:own.all.words,plate:own.all.plate});if(watch.seen&&['audio','subs','quality'].includes(k))own.tracks(watch.seen.tracks,(kind,k)=>shell.film('track',{kind,k}));return {ok:true,[key]:x};}
 if(key==='picture'){const x={fill:'crop',whole:'whole'}[v];if(!x)return bad('fill','whole');keep('fit',x);app.fit();return {ok:true};}
 if(key==='text_size'){if(!['normal','big'].includes(v))return bad('normal','big');keep('text',v);app.fit();return {ok:true};}
 if(key==='language'){if(!['ar','en','fr','it','es'].includes(v))return bad('ar','en','fr','it','es');if(v!==tongue.now){soon(()=>{tongue.set(v);location.reload();});}return {ok:true,language:v};}
 if(key==='download_quality'&&!onTv){if(!['ask','best','1080','720','480'].includes(v))return bad('ask','best','1080','720','480');keep('saves',v);return {ok:true};}
 if(key==='small_window'&&!onTv){keep('small',yes(v)?'on':'off');app.tellFloat?.();return {ok:true};}
 if(key==='sleep_timer'){if(!onTv)return {ok:false,error:'Only a television has a sleep timer.'};const m=Math.max(0,Math.min(720,Math.round(+v||0)));if(await shell.rest(m).catch(()=>false))return {ok:true,minutes:m};return {ok:false,permission:true,error:'The person has to allow Infinity Studio under Accessibility on the television first. The page for it is under "television" in the settings.'};}
 if(key==='account'){
  const all=lib.accounts,at=all.findIndex(a=>a.id===lib.now?.id),n=+v,to=v==='next'?all[(at+1)%all.length]:n?all[n-1]:all.find(a=>flat(a.name)===flat(v))||all.find(a=>flat(a.name).includes(flat(v)));if(all.length<2)return {ok:false,error:'There is only one subscription.'};if(!to)return {ok:false,error:'No subscription has this name or number.',subscriptions:all.length};
  if(to!==lib.now){watch.stop();await lib.use(to);app.home();if(!lib.full||lib.old)void refresh();}return {ok:true,subscription:all.indexOf(to)+1};}
 if(key==='children_lock'){app.go('me');return {ok:false,error:'The lock needs the secret number, which the person types by hand. The settings are open: the row is called «قفل الأطفال».'};}
 return {ok:false,error:'Unknown setting.',settings:Object.keys(now(app))};
}
export const SETTINGS=['state','audio','subtitles','subtitle_size','subtitle_background','quality','resume','picture','text_size','language','download_quality','small_window','sleep_timer','account','children_lock'];
