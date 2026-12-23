import {cleanTitle,titleYear} from './media-identity.js';
import {remembered} from './nova-search.js';
const digits=s=>String(s||'').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c>='۰'?1776:1632)));
const ar=s=>s.normalize('NFKC').replace(/[\u064b-\u065f\u0670ـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').trim();
const ordinals=['','الاول|الاولي','الثاني|الثانيه|التاني|التانيه','الثالث|الثالثه|التالت|التالته','الرابع|الرابعه','الخامس|الخامسه','السادس|السادسه','السابع|السابعه','الثامن|الثامنه','التاسع|التاسعه','العاشر|العاشره','الحادي عشر','الثاني عشر','الثالث عشر','الرابع عشر','الخامس عشر','السادس عشر','السابع عشر','الثامن عشر','التاسع عشر','العشرون|العشرين'];
const values=new Map(ordinals.flatMap((str,i)=>str.split('|').filter(Boolean).map(s=>[s,i])));
const roman='I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX'.toLowerCase().split(' ');
const enWords='first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth'.split(' ');
const cn='一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四 十五 十六 十七 十八 十九 二十'.split(' ');
for(const list of [roman,enWords,cn])list.forEach((s,i)=>values.set(s,i+1));
const words=[...values.keys()].sort((a,b)=>b.length-a.length).join('|');
const edges=/^[\s|:·./_\-–—()[\]]+|[\s|:·./_\-–—()[\]]+$/g;
const tag=/^(?:ar|ara|en|eng|tr|fr|us|uk|de|es|ita|multi|arabic|english|dubbed|subbed|مترجم(?:ه|ة)?|مدبلج(?:ه|ة)?|عربي|مسلسلات|4k|uhd|fhd|hd|sd|hdr|hevc|x26[45]|(?:480|720|1080|2160)[pi]|web[- .]?dl)$/i;
function stripTags(value){
 let s=digits(value).normalize('NFKC').replace(/[\u064b-\u065f\u0670ـ]/g,'').replace(/[(\[](?:19|20)\d{2}[)\]]/g,' ')
   .replace(/[[(]([^\])]+)[\])]/g,(all,x)=>tag.test(x.trim())?' ':all).replace(/_/g,' ').trim();
 for(let i=0;i<8;i++){const before=s;s=s.replace(edges,'').trim();const chunks=s.split(/\s*[|·]\s*/);if(chunks.length>1&&tag.test(chunks[0]))s=chunks.slice(1).join(' | ');else if(chunks.length>1&&tag.test(chunks.at(-1)))s=chunks.slice(0,-1).join(' | ');
   const token=s.match(/(?:\s+|[-·|])([a-z\u0600-\u06ff\d]+)$/i);if(token&&tag.test(token[1]))s=s.slice(0,token.index);if(s===before)break;}
 return s.replace(edges,'').trim();
}
const partsOf=remembered(title=>Object.freeze(splitSeason(title)));
export const seasonParts=title=>({...partsOf(title)});
function splitSeason(title){
 const name=stripTags(title),normalized=ar(name);
 const marker='(?:season|series|saison|staffel|stagione|temporada|sezon|temporada|сезон|الموسم|موسم|الجزء|جزء|ج|م|s)';
 const val='(\\d{1,3}|'+words+')',gap='[\\s|:·._\\-–—()\\[\\]/]*',sep='(?:^|[\\s|:.·_\\-–—(\\[/])',end='(?=$|[\\s|:.·_\\-–—)\\]/])';
 const patterns=[sep+'s(\\d{1,3})\\s*e\\d{1,4}'+end,sep+'(\\d{1,2})x\\d{1,3}'+end,'第'+val+'季',sep+marker+gap+val+end,sep+val+'(?:st|nd|rd|th)?\\s+(?:season|saison|staffel|temporada|сезон)'+end];
 for(const pattern of patterns){
   const found=[...normalized.matchAll(new RegExp(pattern,'giu'))];if(found.length!==1)continue;
   const m=found[0],word=m[1].toLowerCase(),num=/^\d+$/.test(word)?Number(word):values.get(word);
   const base=stripTags([name.slice(0,m.index).replace(edges,''),name.slice(m.index+m[0].length).replace(edges,'')].filter(Boolean).join(' '));
   if(num!=null&&base)return {name:base,number:num};
 }
 return {name,number:null};
}
function familyName(name){
 const base=cleanTitle(name).replace(/^مسلسل\s+/,'').replace(/\s+/g,' ').trim();
 if(/^(?:(?:the )?lord of the rings(?: the rings of power| rings of power)?|(?:the )?rings of power|lotr(?: the rings of power| rings of power)?|سيد الخواتم(?: خواتم القوه| حلقات القوه| خواتم القوة| حلقات القوة)?|(?:حلقات|خواتم) القو[هة])$/u.test(base))return 'lord of the rings the rings of power';
 return base;
}
function showIds(row){return [/^tt\d{5,12}$/i.test(row.imdb||row.imdb_id||'')?'imdb:'+String(row.imdb||row.imdb_id).toLowerCase():'',/^[1-9]\d{0,9}$/.test(row.tmdb||row.tmdb_id||'')?'tmdb:'+String(row.tmdb||row.tmdb_id):''].filter(Boolean);}
export function seasonKey(item){
  const part=seasonParts(item.name);
  return [familyName(part.name),titleYear(item)].join('|');
}
// Some providers date every season separately and some repeat the premiere year.
export function groupSeasonCards(rows){
  const families=new Map(),outputs=new Map(),labels=new Map(),aliases=new Map();
  const prepared=rows.map(row=>({row,part:seasonParts(row.name),year:titleYear(row),ids:showIds(row)}));
  for(const {row,ids} of prepared){if(ids.length===2)aliases.set(JSON.stringify([row.profile||'',ids[1]]),ids[0]);}
  for(const m of prepared){
    const scope=m.row.profile||'';m.label=JSON.stringify([scope,familyName(m.part.name)]);
    m.id=m.ids[0]&&(aliases.get(JSON.stringify([scope,m.ids[0]]))||m.ids[0]);
    if(m.id){if(!labels.has(m.label))labels.set(m.label,new Set());labels.get(m.label).add(m.id);}
  }
  for(const m of prepared){const known=labels.get(m.label),id=m.id||(known?.size===1?[...known][0]:'');
    const key=id?JSON.stringify([m.row.profile||'',id]):m.label;if(!families.has(key))families.set(key,[]);families.get(key).push(m);}
  for(const members of families.values()){
    if(!members.some(m=>m.part.number!==null)){for(const m of members)outputs.set(m.row,m.row);continue;}
    const anchors=[...new Set(members.filter(m=>m.part.number===1||m.part.number===null).map(m=>m.year).filter(Boolean))].sort();
    const byPremiere=new Map();
    for(const m of members){
      let premiere=m.year;
      if(m.part.number>1){
        const possible=anchors.filter(y=>!m.year||y<=m.year);
        if(m.year&&possible.length)premiere=possible.at(-1);
        else if(!m.year&&anchors.length===1)premiere=anchors[0];
        else if(!anchors.length)premiere='';
      }
      // Undated seasons stay independent when more than one dated remake exists.
      const key=members.some(x=>x.id)?(anchors[0]||''):!premiere&&anchors.length>1?'ambiguous-'+m.row.id:premiere;
      if(!byPremiere.has(key))byPremiere.set(key,[]);
      byPremiere.get(key).push(m);
    }
    for(const [premiere,group] of byPremiere){
      const sorted=[...group].sort((a,b)=>(a.part.number??1)-(b.part.number??1)),first=sorted[0];
      if(first.part.number===null&&group.length===1){outputs.set(first.row,first.row);continue;}
      const card={...first.row,name:first.part.name,originalName:first.row.name,year:/^[0-9]{4}$/.test(premiere)?premiere:first.year,seasonVariants:sorted.map(m=>({...m.row,seasonNumber:m.part.number??1}))};
      outputs.set(group[0].row,card);
    }
  }
  return rows.filter(row=>outputs.has(row)).map(row=>outputs.get(row));
}
