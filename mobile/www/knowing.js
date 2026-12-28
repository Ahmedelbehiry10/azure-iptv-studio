/* What the open internet knows of a title: its story, its ratings, and the faces of its actors. The parts that ask are the ones of the Windows app. */
import './node/buffer.js';
import {publicMetadata} from './desktop/public-metadata.mjs';
import {localizedStories} from './desktop/localized-story.mjs';
import {castPhotos} from './desktop/cast-photos.mjs';
import {identities} from './desktop/title-identity.mjs';
import {webDiscovery} from './desktop/web-discovery.mjs';
import {filmCredits} from './desktop/film-credits.mjs';
import {actorNames} from './desktop/actor-names.mjs';
import {net as fetchImpl} from './net.js';
const who=identities({fetchImpl,file:'names'}),meta=publicMetadata({fetchImpl,file:'titles',resolveIdentity:(n,o)=>who.resolve(n,o)}),stories=localizedStories({fetchImpl,file:'stories'});
const faces=castPhotos({fetchImpl,file:'faces',identify:({title,type,year})=>who.resolve(title,{type,year,exact:true,lang:/[\u0600-\u06ff]/.test(title)?'ar':'en'})}),works=webDiscovery({fetchImpl}),credits=filmCredits({fetchImpl,file:'credits'}),written=actorNames({fetchImpl,file:'actors'});
const arabic=s=>/[\u0600-\u06ff]/.test(s);
/** Tells each thing as soon as it is known. `cast` are the names that the seller gave. */
export async function know({title,year='',type},cast,each){
 const ask={title,year:String(year||''),type,lang:'ar'},about=meta.lookup(ask).catch(()=>({}));
 const names=about.then(async m=>{const all=(cast.length?cast:m.cast||[]).slice(0,16);each({cast:all,scores:m.sources||[],plot:m.plot||'',credit:m.credit||'',faces:m.photos||{},director:m.director||'',genre:m.genre||[],minutes:m.minutes||0,year:m.year||'',wide:m.wide||''});return all;});
 // Arab actors in Arabic, the others in Latin letters.
 const spelled=names.then(async all=>{const shown=all.length?await written(all,{arab:arabic(title)}):{};if(Object.keys(shown).length)each({names:shown});});
 const pictures=names.then(async all=>{if(!all.length)return;const had=(await about).photos||{},known={...(all.some(n=>!had[n])?await faces.fromWork(all.filter(n=>!had[n]),ask).catch(()=>({})):{}),...had};if(Object.keys(known).length)each({faces:known});const left=all.filter(n=>!known[n]);// The first ones in sight come first.
  for(const some of [left.slice(0,5),left.slice(5)])if(some.length){const more=await faces.lookup(some).catch(()=>({}));if(Object.keys(more).length)each({faces:more});}});
 const story=stories.story(ask,async()=>{const m=await about;return m.plot?{plot:m.plot,credit:m.credit,url:m.url,lang:arabic(m.plot)?'ar':'en'}:null;}).then(s=>{if(s?.plot)each({story:s});}).catch(()=>{});
 const tomato=stories.tomato(ask).then(t=>{if(t)each({tomato:t});}).catch(()=>{});
 await Promise.allSettled([names,spelled,pictures,story,tomato]);
}
export const episodeScores=(title,year)=>meta.episodeRatings(title,year).catch(()=>({}));
/** The films and shows of an actor or a director, by every name that they have. */
export const played=async name=>{const c=await credits(name).catch(()=>null);if(c?.rows.length)return c.rows;const r=await works(name,arabic(name)?'ar':'en').catch(()=>null);return r?.actor?r.rows:[];};
