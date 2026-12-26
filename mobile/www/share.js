/* Sends the link of a work to a friend, through the list of the phone itself. */
import {shell} from './shell.js';
import {say} from './tongue.js';
import {linkOf} from './shared/share-link.js';
export async function send(r,ep){
 const c=await shell.cloud('state').catch(()=>null),link=linkOf({type:r.k,name:r.t,year:r.y,season:ep?.s,episode:ep?.e},c?.ready?c.address:''),name=ep?`${r.t} · الموسم ${ep.s} الحلقة ${ep.e}`:r.t+(r.y?` (${r.y})`:'');
 shell.send(say(`${r.k==='live'?'اتفرج على قناة':'شوف'} ${name} على Infinity Studio`)+'\n'+link);return {ok:true};
}
