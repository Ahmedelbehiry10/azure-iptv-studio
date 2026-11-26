import {cleanTitle,titleYear} from './media-identity.js';
const digits=s=>String(s||'').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c>='۰'?1776:1632)));
const ar=s=>s.normalize('NFKC').replace(/[\u064b-\u065f\u0670ـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').trim();
const ordinals=['','الاول|الاولي','الثاني|الثانيه|التاني|التانيه','الثالث|الثالثه|التالت|التالته','الرابع|الرابعه','الخامس|الخامسه','السادس|السادسه','السابع|السابعه','الثامن|الثامنه','التاسع|التاسعه','العاشر|العاشره','الحادي عشر','الثاني عشر','الثالث عشر','الرابع عشر','الخامس عشر','السادس عشر','السابع عشر','الثامن عشر','التاسع عشر','العشرون|العشرين'];
const values=new Map(ordinals.flatMap((str,i)=>str.split('|').filter(Boolean).map(s=>[s,i])));
const words=[...values.keys()].sort((a,b)=>b.length-a.length).join('|');
const edges=/^[\s|:·./_\-–—()[\]]+|[\s|:·./_\-–—()[\]]+$/g;
const tag=/^(?:ar|ara|en|eng|tr|fr|multi|arabic|english|dubbed|subbed|مترجم(?:ه|ة)?|مدبلج(?:ه|ة)?|عربي|مسلسلات|4k|uhd|fhd|hd|sd|hdr|hevc|x26[45]|(?:480|720|1080|2160)[pi]|web[- .]?dl)$/i;
function stripTags(value){
 let s=digits(value).normalize('NFKC').replace(/[\u064b-\u065f\u0670ـ]/g,'').replace(/[(\[](?:19|20)\d{2}[)\]]/g,' ')
   .replace(/[[(]([^\])]+)[\])]/g,(all,x)=>tag.test(x.trim())?' ':all).replace(/_/g,' ').trim();
 for(let i=0;i<8;i++){const before=s;s=s.replace(edges,'').trim();const chunks=s.split(/\s*[|·]\s*/);if(chunks.length>1&&tag.test(chunks[0]))s=chunks.slice(1).join(' | ');else if(chunks.length>1&&tag.test(chunks.at(-1)))s=chunks.slice(0,-1).join(' | ');
   const token=s.match(/(?:\s+|[-·|])([a-z\u0600-\u06ff\d]+)$/i);if(token&&tag.test(token[1]))s=s.slice(0,token.index);if(s===before)break;}
 return s.replace(edges,'').trim();
}
export function seasonParts(title){
 const name=stripTags(title),normalized=ar(name);
 const marker='(?:season|saison|stagione|temporada|sezon|s|الموسم|موسم|الجزء|جزء|ج|م)';
 const value='(\\d{1,3}|'+words+')';
 const re=new RegExp('(?:^|[\\s|:.·_\\-–—(\\[/])'+marker+'\\s*[.\\-:#]?\\s*'+value+'(?=$|[\\s|:.·_\\-–—)\\]/])','giu');
 const matches=[...normalized.matchAll(re)];if(matches.length!==1)return {name,number:null};
 const match=matches[0],num=/^\d+$/.test(match[1])?Number(match[1]):values.get(match[1]);
 const before=name.slice(0,match.index).replace(edges,'').trim(),after=name.slice(match.index+match[0].length).replace(edges,'').trim();
 if(num==null||(!before&&!after))return {name,number:null};return {name:stripTags([before,after].filter(Boolean).join(' ')),number:num};
}
function familyName(name){return cleanTitle(name).replace(/^مسلسل\s+/,'').replace(/\s+/g,' ').trim();}
export function seasonKey(item){
  const part=seasonParts(item.name);
  return [cleanTitle(part.name),titleYear(item)].join('|');
}
// Some providers date every season separately and some repeat the premiere year.
export function groupSeasonCards(rows){
  const families=new Map(),outputs=new Map();
  for(const row of rows){
    const part=seasonParts(row.name),base=familyName(part.name);
    const key=JSON.stringify([row.profile||'',base]);
    if(!families.has(key))families.set(key,[]);
    families.get(key).push({row,part,year:titleYear(row)});
  }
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
      const key=!premiere&&anchors.length>1?'ambiguous-'+m.row.id:premiere;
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
