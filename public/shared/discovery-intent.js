import {normalizeSearchText} from './nova-search.js';

const filler=/^(?:(?:ممكن|لو سمحت|من فضلك|عاوز|عايز|عاوزه|عايزه|اريد|انا|بتدور|بدور|بادور|دورلي|دور لي|ابحث|بتكلم|رشحلي|رشح لي|رشح|ترشحلي|اقترحلي|اقترح لي|اقترح|شيء|حاجه|عن|علي|لي|ليا|فيلك|فيلم|افلام|مسلسل|مسلسلات|اعمال|بيحكي|يحكي|بيتكلم|بتتكلم|بتدور احداثه|قصته|قصتها|بتحكي|بيكون|كده|انه|فيه|please|can|you|suggest|recommend|me|a|an|the|movies?|films?|series|shows?|about|where|looking for)\s+)+/iu;
const actorPrefix=/^(?:من\s+بطوله|بطوله|من تمثيل|تمثيل|للممثل(?:ه)?|الممثل(?:ه)?|starring|with|featuring|acted in by|works by)\s+/iu;
export function discoveryIntent(input){
  const norm=normalizeSearchText(input),cleaned=norm.replace(filler,'');
  const asks=/(?:رشح|اقترح|توصي|recommend|suggest|recomiend|recommand|conseill|consigli)/i.test(norm);
  const type=/(مسلسل|سلسله|\bseries\b|\bsérie\b|\bshows?\b)/i.test(norm)?'series':/(فيلم|فيلك|افلام|\bmovies?\b|\bfilms?\b|película)/i.test(norm)?'movie':'all';
  const actor=actorPrefix.test(cleaned),text=cleaned.replace(actorPrefix,'').trim()||norm;
  return {text,type,recommend:asks,actor,descriptive:!actor&&(asks||text.split(' ').length>=2||type!=='all')};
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
  return raw=>{
    const plot=normalizeSearchText(raw),found=words.filter(w=>plot.includes(w)).length;
    const clues=relevant.filter(group=>group.some(w=>plot.includes(w))).length;
    return Math.max(words.length?found/words.length*.78:0,clues?(.32+.43*clues/relevant.length+Math.min(.10,.04*(clues-1))):0);
  };
}
