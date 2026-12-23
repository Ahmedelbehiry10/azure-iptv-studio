/** Which real work is this library entry? Name alone is not proof: every other fact the
 *  provider gives (year, the file's own length, director, cast) is weighed as well. */
import {cleanTitle} from '../public/shared/media-identity.js';
import {seasonParts} from '../public/shared/series-seasons.js';
import {castNames} from '../public/shared/cast-search.js';

const TAG='(?:[A-Z]{1,4}|[A-Z]{2}-[A-Z]{2,3}|4K|HD|FHD|UHD|SD|HEVC|HDR|MULTI|DUB|SUB|3D|IMAX|CAM|TS|1080p|720p|2160p|480p)';
const LANG='(?:AR|ARA|EN|ENG|FR|DE|ES|TR|NL|PL|PT|RU|SE|DK|NO|FI|GR|RO|AL|BG|HU|CZ|IR|PK|UK|USA?|KSA|UAE|EGY?|LAT|EX-YU|NF|AMZN|VIP|TOP|4K|UHD|FHD|HD|SD|OSN|SHAHID)';
const QUALITY='(?:4k|uhd|fhd|full hd|hd|sd|hevc|h\\.?26[45]|x26[45]|hdr(?:10\\+?)?|1080p|720p|2160p|480p|bluray|blu-ray|web-?dl|web-?rip|dvdrip|brrip|hdrip|hdcam)';
const ARABIC='(?:كاميرا|نسخة كاميرا|مدبلجة?|مدبلجه|مترجمة?|مترجمه|بالعربي|دبلجة|كامل)';
const TONGUE='(?:FR|EN|AR|DE|ES|TR|PL|NL|SE|DK|SP|IT|RU|PT|GR|HE|EGY|CAM|cam|Cam|NOSUB|Nosub|nosub)';
const LATEST=()=>new Date().getFullYear()+1;
const plain=value=>cleanTitle(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
export const nameKey=value=>plain(value).replace(/^(?:the|a|an) /,'').replaceAll(' ','');
const fullKey=value=>plain(value).replaceAll(' ','');
const yearOf=value=>String(value||'').match(/(?:18|19|20)\d{2}/)?.[0]||'';

/** The name without the subscription's own marks. `variants` holds the readings to try, best first:
 *  a year at the end may be the release year ("Brazil 1985") or part of the name ("Blade Runner 2049"). */
export function titleParts(raw,type='movie',year=''){
  let name=String(raw||'').normalize('NFKC').replace(/[\u200e\u200f\u202a-\u202e]/g,'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\s+/g,' ').trim();
  const whole=name;
  // "The.Kerala.Story.2.2026": dots in place of spaces.
  if(!/\s/.test(name)&&/[^.\s]{2,}\.[^.\s]+\.[^.\s]{2,}/.test(name))name=name.replaceAll('.',' ').trim();
  let found=yearOf(year);
  name=name.replace(/[(\[]\s*((?:19|20)\d{2})\s*[)\]]/g,(_,y)=>{found||=y;return ' ';});
  for(let i=0;i<6;i++){
    const before=name;
    name=name.trim()
      .replace(new RegExp('^[\\[(|]\\s*'+TAG+'\\s*[\\])|]\\s*'),'').replace(new RegExp('\\s*[\\[(|]\\s*'+TAG+'\\s*[\\])|]$'),'')
      .replace(new RegExp('^'+LANG+'\\s*[-|:•]+\\s+'),'').replace(new RegExp('\\s+[-|•]\\s*'+LANG+'$'),'')
      .replace(new RegExp('^'+QUALITY+'\\s+(?=\\S)','i'),'').replace(new RegExp('\\s+'+QUALITY+'$','i'),'')
      .replace(new RegExp('[\\s\\[(-]+'+ARABIC+'[\\])]*$'),'')
      .replace(/^(?:فيلم|مسلسل|برنامج|مدبلجة?|مترجمة?)\s+(?=\S{2})/,'').replace(/^[\s\-|:•.]+|[\s\-|•]+$/g,'');
    if(!/^\[REC\]/i.test(name))name=name.replace(/^\[[a-z]{1,3}\]\s*(?=\S)/i,'').replace(/(\S)\s*[\[(][a-z]{1,2}[\])]$/,'$1');
    name=name.replace(/(\S{2})\s+SP$/,'$1');
    // A language code after a mixed-case name ("E.T. the Extra-Terrestrial FR").
    if(/[a-z]/.test(name))name=name.replace(new RegExp('\\s+'+TONGUE+'$'),'');
    if(name===before)break;
  }
  if(!cleanTitle(name))name=whole;
  if(type==='series')name=seasonParts(name).name||name;
  const variants=[{title:name,year:found}],tail=name.match(/^(.{2,}?)[\s\-–,]+((?:19|20)\d{2})$/);
  if(tail&&Number(tail[2])<=LATEST()&&Number(tail[2])>=1920&&(!found||found===tail[2]))variants.push({title:tail[1].trim(),year:tail[2]});
  return {title:name,year:found,variants};
}

/** Some lists spell names with a letter doubled or lost ("The Bearr", "Django Unchaine"). */
export function mended(title){
  const out=new Set(),words=String(title);
  if(!/[a-z]/i.test(words))return [];
  for(const m of words.matchAll(/([a-z])\1/gi)){const fixed=words.slice(0,m.index)+words.slice(m.index+1);if(fixed.replace(/[^a-z]/gi,'').length>=3)out.add(fixed);}
  return [...out].slice(0,3);
}
/** The same word but for one letter; a different number is a different work. */
export function oneOff(a,b){
  if(a===b||Math.min(a.length,b.length)<7||Math.abs(a.length-b.length)>1)return false;
  let i=0;while(a[i]===b[i])i++;let j=0;while(j<Math.min(a.length,b.length)-i&&a.at(-1-j)===b.at(-1-j))j++;
  const x=a.slice(i,a.length-j),y=b.slice(i,b.length-j);return x.length<=1&&y.length<=1&&!/\d/.test(x+y);
}
const person=name=>cleanTitle(name).replaceAll(' ','');
const script=name=>/[\u0600-\u06ff]/.test(name)?'ar':/[a-z]/i.test(name)?'en':'';
/** Shared names, or null when the two lists cannot be compared (one missing, or in different scripts). */
function shared(one,two){
  const a=castNames(one),b=castNames(two),seen=new Set(b.map(person)),scripts=new Set(b.map(script));
  const comparable=a.filter(n=>scripts.has(script(n)));
  return comparable.length&&b.length?comparable.filter(n=>seen.has(person(n))).length:null;
}

/** 0–100+; `no` marks a contradiction that a matching name cannot outweigh. */
export function weighWork(item,work){
  const wanted=item.variants||[{title:item.title,year:item.year}],titles=(work.names||[]).filter(Boolean),names=titles.map(nameKey),whole=titles.map(fullKey);
  let best={score:-1,no:true,exact:false,why:[]};
  for(const v of wanted){
    const key=nameKey(v.title),exact=whole.includes(fullKey(v.title)),close=!exact&&names.includes(key),typo=!exact&&!close&&names.some(n=>oneOff(n,key)),near=typo||!exact&&!close&&key.length>=5&&names.some(n=>n.startsWith(key)||key.startsWith(n)&&n.length>=5);
    const why=[];let score=0,no=false;
    if(exact){score+=50;why.push('name');}else if(close){score+=42;why.push('name');}else if(near){score+=25;why.push('part-name');}if(typo)why.push('typo');
    if(work.byId){score+=40;why.push('id');}
    const year=v.year||item.year,theirs=yearOf(work.year),people=shared(item.cast,work.cast),directors=shared(item.director,work.director);
    if(year&&theirs){
      const gap=Math.abs(year-theirs);
      if(gap<=1){score+=gap?20:30;why.push('year');}
      else if(item.type==='series'&&(people>0||Number(year)>Number(theirs)&&work.byId))score-=5;
      else no=true;
    }
    const mine=Number(item.minutes)||0,length=Number(work.minutes)||0;
    if(item.type!=='series'&&mine>=30&&length>=30){
      const gap=Math.abs(mine-length);
      if(gap<=5){score+=25;why.push('length');}else if(gap<=10)score+=10;else if(gap>Math.max(20,length*.22)){score-=40;why.push('other-length');}
    }
    if(people>=2){score+=30;why.push('cast');}else if(people===1){score+=18;why.push('cast');}else if(people===0&&castNames(item.cast).length>=3)score-=20;
    if(directors>0){score+=25;why.push('director');}
    if(work.samePoster){score+=45;why.push('poster');}
    if(!exact&&!close&&!near&&!why.includes('year'))no=true;
    if(score>best.score||best.no&&!no)best={score,no,exact,why};
  }
  return best;
}

/** sure: at least one fact besides the name agrees. likely: the only work of that name, or by far the best known.
 *  weak: several works fit and nothing tells them apart, so nothing is shown as fact. */
export function chooseWork(item,works){
  const rows=[...new Map(works.map(w=>[w.key,w])).values()].map(work=>({work,...weighWork(item,work)})).filter(r=>!r.no&&r.score>0).sort((a,b)=>b.score-a.score||(b.work.votes||0)-(a.work.votes||0));
  if(!rows.length)return {state:'none'};
  const [first,second]=rows,lead=first.score-(second?.score||0);
  const proof=first.why.some(w=>['year','length','cast','director','id','poster'].includes(w));
  const exact=rows.filter(r=>r.exact),votes=r=>r.work.votes||0;
  // A longer cut, or a film sold in one file with another: still the only well known work of that name.
  if(rows.every(r=>r.why.includes('other-length')||!r.exact)&&exact.length===1&&votes(exact[0])>=1000&&/\s/.test(item.title.trim()))return {state:'likely',...exact[0],rows};
  if(first.why.includes('other-length'))return {state:'weak',rows};
  if(first.score>=70&&proof&&(lead>=15||second&&nearSame(first.work,second.work)))return {state:'sure',...first,rows};
  // Remakes of the same year and length do not exist in practice; equal scores mean equal ignorance.
  const known=(first.work.votes||0)>=500&&(first.work.votes||0)>=20*Math.max(1,...rows.slice(1).filter(r=>r.score>=first.score-10).map(r=>r.work.votes||0));
  if(first.score>=70&&proof&&known)return {state:'sure',...first,rows};
  if(first.score>=70&&proof&&votes(first)>=50&&votes(first)>=5*Math.max(1,...rows.slice(1).filter(r=>r.score>=first.score-10).map(votes)))return {state:'likely',...first,rows};
  // One wrong letter, the same length, and nothing else of that name.
  if(!exact.length&&first.why.includes('typo')&&proof&&lead>=10&&votes(first)>=20)return {state:'likely',...first,rows};
  // One common word is a poor name to go by, unless the work is a known one.
  const telling=/\s/.test(item.title.trim())||(first.work.votes||0)>=200||proof;
  if(first.exact&&first.score>=50&&telling&&(rows.filter(r=>r.exact).length===1||known))return {state:'likely',...first,rows};
  return {state:'weak',rows};
}
const nearSame=(a,b)=>Boolean(a.imdb&&a.imdb===b.imdb);
