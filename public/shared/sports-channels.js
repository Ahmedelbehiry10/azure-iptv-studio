// Which of the person's own live channels shows a match. Match pages write "بى ان سبورت 3 HD"; every provider has its own
// way: "BEIN SPORT 3 H265 FHD 4M", "|AR| beIN SPORTS HD3", "★ QA: beIN 3 ᶠᴴᴰ". All come down to one key, "bein:3", and
// what is left of the name is the quality. Nothing here depends on one provider's list.
const fold=s=>String(s||'').normalize('NFKC').normalize('NFKD').replace(/[\u064b-\u065f\u0670\u0640\u0300-\u036f\u200e\u200f]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632).toLowerCase().replace(/\+/g,' plus ').replace(/[^\p{L}\p{N}/]+/gu,' ').replace(/\s+/g,' ').trim();
export const BRANDS={bein:'beIN SPORTS',on:'ON Sport',thmanyah:'ثمانية',ssc:'SSC',ad:'أبوظبي الرياضية',dubai:'دبي الرياضية',sharjah:'الشارقة الرياضية',starz:'STARZPLAY Sports',kass:'الكأس',ksa:'السعودية الرياضية',kuwait:'الكويت الرياضية',jordan:'الأردن الرياضية',iraq:'العراقية الرياضية',bahrain:'البحرين الرياضية',oman:'عُمان الرياضية',libya:'ليبيا الرياضية',arryadia:'الرياضية المغربية',shahid:'شاهد الرياضية',nile:'النيل للرياضة',rabiaa:'الرابعة الرياضية',alwan:'ألوان الرياضية'};
const SP='(?:sports?|سبورتس?|سبورتز)',AR='(?:ال)?رياضيه',RULES=[
  ['bein',new RegExp(`^(?:be ?in|بي ?ان|بين) ?${SP}`)],['bein',/^(?:be ?in|بي ?ان|بين) ?(?=(?:(?:ar|arabic|hd|fhd|uhd|4k) ?)*(?:max|ماكس|xtra|extra|اكسترا|afc|news|premium|\d{1,2}(?:\s|$|[fu]?hd|sd)))/],
  ['on',new RegExp(`^(?:on|اون) ?(?:time|تايم)? ?${SP}`)],['thmanyah',/^(?:tha?ma+n(?:ya|ia|iya|yya|eya)h?|ثمانيه)/],['ssc',/^(?:ssc|اس اس سي)/],
  ['ad',new RegExp(`^(?:ad ?${SP}|abu ?dhabi ?${SP}|ابو ?ظبي ${AR})`)],['dubai',new RegExp(`^(?:dubai ?${SP}|دبي ${AR})`)],['sharjah',new RegExp(`^(?:sharjah ?${SP}|الشارقه ${AR})`)],
  ['starz',/^(?:starz ?play|ستارز ?بلاي)/],['kass',/^(?:al ?kass?|kass|الكاس الرياضيه|الكاس|الكاس)(?=\s|\d|$)/],['ksa',new RegExp(`^(?:ksa ?${SP}|saudia? ?(?:tv )?${SP}|السعوديه ${AR})`)],
  ['kuwait',new RegExp(`^(?:kuwait ?(?:tv )?${SP}|ktv ?${SP}|الكويت ${AR})`)],['jordan',new RegExp(`^(?:jordan ?${SP}|الاردن ${AR})`)],['iraq',new RegExp(`^(?:(?:al ?)?iraq(?:ia|iya|iyah)? ?${SP}|العراقيه ${AR})`)],['bahrain',new RegExp(`^(?:bahrain ?${SP}|البحرين ${AR})`)],['oman',new RegExp(`^(?:oman ?${SP}|عمان ${AR})`)],['libya',new RegExp(`^(?:libya ?${SP}|ليبيا ${AR})`)],
  ['arryadia',/^(?:(?:al ?)?arr?i?yadh?ia|المغربيه الرياضيه|الرياضيه المغربيه)/],['shahid',new RegExp(`^(?:shahid ?${SP}|شاهد(?: ${AR})?$)`)],['nile',new RegExp(`^(?:nile ?${SP}|النيل (?:لل)?رياض)`)],['rabiaa',new RegExp(`^(?:al ?rabiaa ?${SP}|الرابعه ${AR})`)],['alwan',new RegExp(`^(?:al ?wan ?${SP}|الوان ${AR})`)]];
const WORDS={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9},KINDS=[['max',/\b(?:max)\b|ماكس/],['plus',/\bplus\b|بلس/],['afc',/\bafc\b/],['xtra',/\bxtra\b|\bextra\b|اكسترا/],['news',/\bnews\b|الاخباريه/],['asia',/\basia\b|اسيا/],['en',/\benglish\b|\ben\b|الانجليزيه/],['premium',/\bpremium\b/]];
const QUALITY=/\b(?:full hd|ultra hd|uhd|fhd|hd|sd|hq|lq|low|mini|nano|pure|power|raw|vip|4k|8k|hevc|h ?26[45]|x26[45]|720p?|1080[pi]?|2160p?|50fps|60fps|\d+(?:\/\d+)?(?: ?[mk])(?:bps)?)\b/g;
// What providers put before a name: the country or language, a number, a mark.
const PREFIX=/^(?:ar|arb|ara|arab|arabic|arabe|mena|uae|ae|ksa|sa|sau|egy?|egypt|qa|qat|qatar|kw|kuw|jo|jor|iq|irq|ma|mar|bh|bhr|om|omn|ly|lby|tn|dz|sy|lb|sd|ps|sports?|vip|live|tv|new|hd|fhd|uhd|4k|8k|hevc|h26[45]|raw|\d{1,4}|قناه|قنوات|عربي|رياضه|مباشر) /;
const FOREIGN=/\b(?:tr|tur|turk\w*|fr|fra|france|french|de|ger|germany|german|es|esp|spain|spanish|it|ita|italy|italia\w*|pt|por|portugal|uk|gb|usa?|america\w*|ca|can|canada|gr|greece|il|israel|nl|netherlands|pl|poland|ro|romania|al|albania|in|india|au|aus|australia|nz|zealand|sg|singapore|my|malaysia|id|indonesia|th|thai\w*|hk|hong|ph|philippines|be|belgium|latino|espanol)\b|تركي|فرنس|الماني|اسباني|ايطالي|برتغال|بريطاني|امريك|اسرائيل/,ARAB=/\b(?:ar|arab\w*|mena|qa|qatar|eg|egypt)\b|عرب|بي ان|مصر/;
/** {key:'bein:3', brand, kind, no, quality:'H265 FHD 4M'} or null when the name is not one of the sports channels known here. */
export function readChannel(name){
  let text=fold(name),brand='',rest='';
  // "KSA SPORT 1" is a channel and "KSA | SSC 1" is not, so a prefix is only taken off when nothing is recognised with it.
  for(let i=0;i<5&&!brand;i++){for(const [id,re] of RULES){const m=text.match(re);if(m){brand=id;rest=text.slice(m[0].length);break;}}if(!brand){const cut=text.replace(PREFIX,'');if(cut===text)break;text=cut;}}
  if(!brand||/movie|drama|series|cinema|kids|افلام|مسلسل|دراما/.test(rest)||FOREIGN.test(rest)&&!ARAB.test(rest))return null;
  // "HD1" and "1HD" are the first channel in high definition.
  rest=(' '+rest+' ').replace(/([fu]?hd|sd|hevc)(\d{1,2})(?=\s)/g,' $1 $2 ').replace(/(\s\d{1,2})([fu]?hd|sd|hevc)(?=\s)/g,'$1 $2').replace(/(^|\s)(max|plus|xtra|extra|afc|premium)(\d)/g,' $2 $3');
  const kind=KINDS.find(([,re])=>re.test(rest))?.[0]||'',tags=(rest.replace('h 26','h26').match(QUALITY)||[]).map(x=>x.toUpperCase().replace(' ','')),bare=rest.replace(QUALITY,' ').replace(/\b(one|two|three|four|five|six|seven|eight|nine)\b/g,w=>WORDS[w]),no=Number(bare.match(/(?:^|\s)(\d{1,2})(?=\s|$)/)?.[1])||0;
  return {key:`${brand}:${kind}${no||''}`,brand,kind,no,quality:tags.join(' ')};
}
export const channelTitle=c=>[BRANDS[c.brand],{max:'MAX',plus:'Plus',afc:'AFC',xtra:'XTRA',news:'News',asia:'Asia',en:'English',premium:'Premium'}[c.kind],c.no||''].filter(Boolean).join(' ');
/** A name without its prefix and quality, to compare channels that have no rule of their own. */
export function bareName(name){let t=fold(name).replace(QUALITY,' ').replace(/\s+/g,' ').trim();for(let i=0;i<4;i++)t=t.replace(PREFIX,'');return t.length>2?t:'';}
/** Better pictures first, by what the name says; a name without a mark stands in the middle. */
export function weight(q){const rate=q.match(/(\d+)(?:\/(\d+))?M|(\d{3,})K/),mb=rate?rate[3]?rate[3]/1000:Number(rate[2]||rate[1]):0,hevc=/26|HEVC/.test(q)?1.7:1,size=/4K|UHD|2160/.test(q)?16:/FHD|1080/.test(q)?8:/\bHQ|\bHD|720/.test(q)?5:/SD|LOW/.test(q)?2:/MINI|NANO/.test(q)?1:4;return mb?mb*hevc+size/100:size*.8;}
/** The person's channels under their keys: Map key → {key,brand,name,options:[{profile,item,quality}]}. */
export function sortChannels(lists){
  const box=new Map(),spaced=new Set(),others=new Map();
  for(const {profile,items,categories=[]} of lists){
    const names=new Map(categories.map(c=>[String(c.id),fold(c.name)]));
    for(const item of items){
      if(!item.id)continue;const c=readChannel(item.name),from=names.get(String(item.categoryId))||fold(item.category);
      if(!c){const k=bareName(item.name);if(k){if(!others.has(k))others.set(k,{key:'name:'+k,brand:'',kind:'',no:0,name:item.name,options:[]});others.get(k).options.push({profile,item,quality:fold(item.name).match(QUALITY)?.join(' ').toUpperCase()||''});}continue;}
      if(FOREIGN.test(from)&&!ARAB.test(from))continue;const glued=c.brand==='bein'&&/be ?in[\s.]*sports?\.?(?:max\.?)?\d/i.test(item.name)&&!/be ?in\s*sports? \d/i.test(item.name);if(c.brand==='bein'&&c.no&&!c.kind&&!glued)spaced.add(profile);
     
      if(!box.has(c.key))box.set(c.key,{key:c.key,brand:c.brand,kind:c.kind,no:c.no,name:channelTitle(c),options:[]});box.get(c.key).options.push({profile,item,quality:c.quality,glued});}
  }
  for(const g of box.values()){
    // Turkey and France have their own beIN 1, written in one word in lists that hold several countries.
    // A list that writes every name in one word has only the one kind, and keeps it.
    g.options=g.options.filter(o=>!o.glued||!spaced.has(o.profile)).map(({glued,...o})=>o).sort((a,b)=>weight(b.quality)-weight(a.quality));
  }
  return Object.assign(new Map([...box].filter(x=>x[1].options.length).sort((a,b)=>a[1].brand.localeCompare(b[1].brand)||a[1].kind.localeCompare(b[1].kind)||a[1].no-b[1].no)),{others});
}
/** The quality to begin with: the one chosen last time, otherwise the best high definition that every computer plays. */
export function firstChoice(options,liked=''){return options.find(o=>o.quality===liked)||options.find(o=>!/4K|UHD|2160|26|HEVC|POWER|PURE/.test(o.quality)&&weight(o.quality)>=3)||options.find(o=>!/4K|UHD|2160|POWER|PURE/.test(o.quality))||options[0]||null;}
// Who usually shows a competition in the Arab world. It is a guess until the channel is announced, and is always called one.
const USUAL={egy1:'on',egy2:'on',egycup:'on',egyleague:'on',egysuper:'on',ksa1:'thmanyah',ksacup:'thmanyah',ksasuper:'thmanyah',uae1:'ad dubai sharjah starz',uaecup:'ad dubai sharjah',uaeleague:'ad dubai sharjah',uaesuper:'ad dubai',qat1:'kass',qatcup:'kass',kuw1:'kuwait',jor1:'jordan',jorcup:'jordan',bhr1:'bahrain',omn1:'oman',mar1:'arryadia',ita1:'starz',itacup:'starz',itasuper:'starz',ufc:'starz',
  ...Object.fromEntries('eng1 engfa englc engcs esp1 ger1 gercup gersuper fra1 ucl uel uecl uefasuper cafcl cafcc cafsuper afcon acl acl2 asian asianq wc cwc euro euroq unl uclq uelq ueclq cafclq cafccq aclq afconq chan copa wcqcaf wcqafc wcquefa wcqsa wcqca wcqofc wcqpo u20wc u17wc engfaq nba atp wta'.split(' ').map(k=>[k,'bein']))};
/** What the pages announced before for the same competition leads; once it is more than a match or two, the table is not asked. */
export function usualBrands(league,seen={}){const own=Object.entries(seen[league]||{}).sort((a,b)=>b[1]-a[1]).map(x=>x[0]).filter(b=>BRANDS[b]);const table=(USUAL[league]||'').split(' ').filter(Boolean),count=Object.values(seen[league]||{}).reduce((n,x)=>n+x,0);return (count>=5?own:[...new Set([...own,...table])]).slice(0,4);}
/** For one match: announced channels with the person's own beside them, or the usual ones as a guess.
 *  → [{name,sure,group,choices,fix}]: `group` is the one channel to play, `choices` those to pick from. */
// These have numbered channels: the bare name does not say which.
const NUMBERED=new Set(['bein','ad','starz','kass','ssc','thmanyah','dubai']);
export function channelsFor(match,own,{fixes={},seen={},find=()=>null}={}){
  const asia=/^(?:acl2?|asian)$/.test(match.league),rank=g=>g.kind==='afc'?(asia?0:3):g.kind===''&&g.no?1:g.kind==='xtra'?4:2,ofBrands=list=>[...own.values()].filter(g=>list.includes(g.brand)&&g.kind!=='news').sort((a,b)=>rank(a)-rank(b));
  const pinned=k=>{const f=fixes[k];if(!f)return null;for(const g of own.values()){const o=g.options.find(o=>o.profile===f.profile&&String(o.item.id)===f.id);if(o)return {...g,options:[o,...g.options.filter(x=>x!==o)]};}const item=find(f);return item?{key:'fix',brand:'',name:item.name,options:[{profile:f.profile,item,quality:''}]}:null;};
  if(match.channels.length)return match.channels.slice(0,3).map((name,i)=>{
    // A name without its number stands for another channel at every match, so what is chosen for it holds for this match alone.
    const c=readChannel(name),vague=c&&!c.no&&!c.kind&&NUMBERED.has(c.brand),fixKey=vague?`m:${match.id}${i?':'+i:''}`:'tv:'+(c?.key||fold(name)),fixed=pinned(fixKey);if(fixed)return {name,sure:true,group:fixed,choices:[],fix:fixKey,fixed:true};
    // "beIN SPORTS" alone, or a channel that the subscription lacks: the brand is known, the number is not.
    const only=c&&!vague?own.get(c.key)||(c.no===1&&!c.kind?own.get(c.brand+':'):null):null,group=only||(c?null:own.others?.get(bareName(name)))||null,choices=c&&!group&&!c.no&&!c.kind?ofBrands([c.brand]):[];return {name,sure:true,group:group||(choices.length===1?choices[0]:null),choices,fix:fixKey};});
  const fixKey='m:'+match.id,fixed=pinned(fixKey);if(fixed)return [{name:fixed.name,sure:false,group:fixed,choices:[],fix:fixKey,fixed:true}];
  const brands=usualBrands(match.league,seen);if(!brands.length)return [];
  const choices=ofBrands(brands);return [{name:brands.slice(0,2).map(b=>BRANDS[b]).join(' / '),sure:false,group:choices.length===1?choices[0]:null,choices,fix:fixKey}];
}
/** Searching by hand: a number is a whole number, so "bein 1" is not "bein 2 512K". */
export function nameHas(name,typed){const text=' '+fold(name)+' ',words=fold(typed).split(' ').filter(Boolean);return words.length>0&&words.every(w=>/^\d+$/.test(w)?new RegExp(`\\D${w}\\D`).test(text):text.includes(w));}
