import {cleanTitle,titleYear} from './media-identity.js';
const ordinals=['','الاول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر','الحادي عشر','الثاني عشر'];
const digits=s=>String(s||'').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c>='۰'?1776:1632)));
export function seasonParts(title){
  const name=digits(title).replace(/\s*[(\[](?:19|20)\d{2}[)\]]/g,' ').trim().replace(/\s*[|·-]?\s*(?:4k|uhd|fhd|hd|1080p|720p|2160p)$/i,'').trim();
  const match=name.match(/(?:\s+(?:[-–|:]\s*)?|\s*[(\[])(?:(?:season|saison|temporada|stagione|s)\s*(\d{1,3})|(?:الموسم|موسم)\s+([\u0600-\u06ff\d ]+))\s*[)\]]?$/i);
  if(!match)return {name,number:null};
  const val=(match[1]||match[2]).trim().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي');
  const number=/^\d{1,3}$/.test(val)?Number(val):ordinals.indexOf(val);
  return number>=0?{name:name.slice(0,match.index).trim(),number}:{name,number:null};
}
export function seasonKey(item){
  const part=seasonParts(item.name);
  return [cleanTitle(part.name),titleYear(item)].join('|');
}
// Some providers date every season separately and some repeat the premiere year.
export function groupSeasonCards(rows){
  const families=new Map(),outputs=new Map();
  for(const row of rows){
    const part=seasonParts(row.name),base=cleanTitle(part.name);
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
