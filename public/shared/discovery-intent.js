import {normalizeSearchText} from './nova-search.js';

const filler=/^(?:(?:هاتلي|هات لي|هات|جيبلي|جيب لي|وريني|عاوز اشوف|عايز اشوف|ممكن|لو سمحت|من فضلك|عاوز|عايز|عاوزه|عايزه|اريد|انا|بتدور|بدور|بادور|دورلي|دور لي|ابحث|بتكلم|رشحلي|رشح لي|رشح|ترشحلي|اقترحلي|اقترح لي|اقترح|شيء|حاجه|عن|علي|لي|ليا|فيلك|فيلم|افلام|مسلسل|مسلسلات|اعمال|بيحكي|يحكي|بيتكلم|بتتكلم|بتدور احداثه|قصته|قصتها|بتحكي|بيكون|كده|انه|فيه|please|can|you|suggest|recommend|me|a|an|the|movies?|films?|series|shows?|about|where|looking for)\s+)+/iu;
const actorPrefix=/^(?:من\s+بطوله|بطوله|من تمثيل|تمثيل|للممثل(?:ه)?|الممثل(?:ه)?|starring|with|featuring|acted in by|works by)\s+/iu;
export function discoveryIntent(input){
  const norm=normalizeSearchText(input),cleaned=norm.replace(filler,'');
  const asks=/(?:رشح|اقترح|توصي|recommend|suggest|recomiend|recommand|conseill|consigli)/i.test(norm);
  const type=/(مسلسل|سلسله|\bseries\b|\bsérie\b|\bshows?\b)/i.test(norm)?'series':/(فيلم|فيلك|افلام|\bmovies?\b|\bfilms?\b|película)/i.test(norm)?'movie':'all';
  const attached=/(?:فيلم|فيلك|افلام|مسلسل|مسلسلات|اعمال)(?:\s+(?:كوميدي|اكشن|مصري|رعب|درامي|رومانسي)){0,3}\s+ل(?:ـ\s*)?([^\s].{2,80})$/u.exec(norm);
  if(attached)attached[1]=attached[1].split(/\s+(?:من (?:ال|سنه|عام)|بعد |قبل |في (?:سنه|عام)|(?:سنه|عام)\s+\d)/u)[0];
  const actor=actorPrefix.test(cleaned)||Boolean(attached);
  const text=(attached?attached[1].replace(/^(?:لممثل(?:ه)?|لنجم(?:ه)?)\s+/,''):cleaned.replace(actorPrefix,'')).trim()||norm;
  const filters=mediaFilters(norm);
  return {text,type,recommend:asks,actor,filters,descriptive:!actor&&(asks||text.split(' ').length>=2||type!=='all')};
}
const genreWords=[['كوميد','comedy'],['مضحك','comedy'],['رعب','horror'],['رومان','romance'],['اكشن','action'],['خيال علمي','science fiction'],['وثائقي','documentary'],['crime','جريمه'],['thriller','اثاره']];
export function mediaFilters(query){
 const q=normalizeSearchText(query).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c));
 const genres=[],exclude=[];for(const pair of genreWords){const word=pair.find(x=>q.includes(x));if(word)(/(?:مش|بدون|بلاش|غير|without|no|not)\s*$/.test(q.slice(0,q.indexOf(word)))?exclude:genres).push(pair);}
 const year=/\b(19\d\d|20\d\d)\b/.exec(q);
 const decade=/التسعين|التسعينات|التسعينيات|90s|1990s/.test(q)?1990:/الثمانين|80s|1980s/.test(q)?1980:/السبعين|70s/.test(q)?1970:null;
 return {genres,exclude,from:decade??(year&&!/(?:قبل|before)\s*$/.test(q.slice(0,year.index))?Number(year[1])+(/(?:بعد|after)\s*$/.test(q.slice(0,year.index))?1:0):0),to:decade?decade+9:year&&!/(?:بعد|after)\s*$/.test(q.slice(0,year.index))?Number(year[1])-Number(/(?:قبل|before)\s*$/.test(q.slice(0,year.index))):9999};
}
export function allowsWork(filters,row){
 const year=Number(String(row.year||'').match(/(?:19|20)\d{2}/)?.[0]||0);
 if((filters.from||filters.to!==9999)&&(!year||year<filters.from||year>filters.to))return false;
 const g=normalizeSearchText(row.genre||''),all=g+' '+normalizeSearchText(row.plot||'');
 return filters.exclude.every(pair=>!pair.some(w=>all.includes(w)))&&filters.genres.every(pair=>pair.some(w=>all.includes(w)));
}
const topics=[
 ['سفر عبر الزمن','السفر عبر الزمن','سفر زمني','بيرجع بالزمن','يسافر عبر الزمن','time travel','travels back in time'],
 ['رواد فضاء','رائد فضاء','الفضاء','كوكب','كواكب','astronaut','outer space','planet','space mission'],
 ['سرقة بنك','سرقه بنك','بنك','سطو','يسرقوا بنك','bank robbery','bank heist','rob a bank','bank robbers'],
 ['قاتل متسلسل','سفاح','serial killer','serial murderer'],
 ['فقدان الذاكرة','فاقد الذاكرة','فقد ذاكرته','amnesia','memory loss','lost his memory'],
 ['حلم','الأحلام','احلام','dream','subconscious'],
 ['سجن','السجن','prison','jail'],['هروب','يهرب','بيهرب','escape','breakout'],
 ['محقق','تحقيق','detective','investigation'],['جزيرة','جزيره','island'],
 ['نهاية العالم','انقراض','apocalypse','extinction'],['روبوت','آلي','robot','android'],
 ['كرة قدم','كوره','football','soccer'],['اختفاء','مختفي','disappearance','goes missing']
].map(row=>row.map(normalizeSearchText));
const stop=new Set(normalizeSearchText('عشان علشان على بيدور بيدوروا اللي وفي واحد واحدة بيحاول بيحاولوا أحداث قصة عن في من مع into that this who with and for his her are has they their when tries the where').split(' '));
export function plotMatcher(term){
  const query=normalizeSearchText(term),words=[...new Set(query.split(' ').filter(w=>w.length>=3&&!stop.has(w)))];
  const relevant=topics.filter(group=>group.some(w=>query.includes(w)));
  const judge=plot=>{
    const found=words.filter(w=>plot.includes(w)).length;
    const clues=relevant.filter(group=>group.some(w=>plot.includes(w))).length;
    return Math.max(words.length?found/words.length*.78:0,clues?(.32+.43*clues/relevant.length+Math.min(.10,.04*(clues-1))):0);
  };
  // `ready` takes a text that was normalized before.
  return Object.assign(raw=>judge(normalizeSearchText(raw)),{ready:judge});
}
