/* What a person means, found on the phone itself: for the moments in which the model does not answer. No page in here. */
import {normalizeSearchText as plain} from './shared/nova-search.js';
import {mediaFilters} from './shared/discovery-intent.js';
import {genresOf} from './desktop/smart-search.mjs';
const PAGES=[['home','رئيسيه|home'],['movies','افلام|movies|films'],['series','مسلسلات|series'],['live','قنوات|التليفزيون|channels|live tv'],['sports','رياضه|ماتشات|sports'],['downloads','تنزيلات|تحميلات|downloads'],['me','اعدادات|حسابي|انا|settings'],['search','بحث|search'],['evening','سهره|مشاهده جماعيه|watch party']];
const OPEN=/^(?:افتح|افتحلي|روح|روحلي|وديني|ادخل|open|go to)(?: علي| الي)?(?: (?:صفحه|قسم|قايمه))? /,PLAY=/^(?:شغل|شغلي|شغللي|شغلهولي|اود مشاهده|اريد مشاهده|عاوز اتفرج على|عاوز اتفرج علي|عايز اتفرج علي|play|watch) /;
const ORDERS=[[/^(?:وقف|وقفه|استنى|استني|pause(?: it)?|stop|بوز)$/,'pause'],[/^(?:كمل|كمله|resume|continue|play|بلاي)$/,'resume'],[/^(?:قدم|قدام|forward)(?: شويه)?$/,'forward'],[/^(?:رجع|ارجع)(?: شويه)?$|^rewind$/,'back'],[/^(?:علي|عل|زود)(?: ال)? ?صوت$|^louder$|^(?:turn it|volume|turn up the volume|turn the volume) ?(?:up)?$/,'louder'],[/^(?:وطي|قلل)(?: ال)? ?صوت$|^quieter$|^(?:turn it|volume|turn the volume) down$|^turn down the volume$/,'quieter'],[/^(?:الحلقه|حلقه) (?:الجايه|التاليه|اللي بعدها)$|^next(?: episode)?$/,'next'],[/^(?:اقفل|سكر) (?:الفيلم|المسلسل|القناه|الفيديو)$/,'close']];
const FILL=new Set('ما ماذا مشاهده اشاهد هي هذا هذه اريد اود ارني اخبرني ابدا الان اليوم لدي لديك شيئا مناسبا يناسب لنا لو سمحت من فضلك ممكن عاوز عاوزه عايز عايزه عوز نفسي محتاج هات هاتلي هاتي جيب جيبلي وريني ورينى فرجني دور دورلي ابحث ابحثلي بحث بدور لي ليا عن على علي في فيه اللي الي بتاع بتاعت بتوع يا انا اشوف اتفرج حاجه شي كده بقى بقا طيب كل جميع اسمه اسمها اسم شغل شغلي شغللي افتح افتحلي عندك عندنا تعرف ليه ايه رشح رشحلي اقترح اقترحلي لليله الليله النهارده دلوقتي تجيب تجيبلي تجيبلى تشغل تشغلي تشغللي تفتح تفتحلي توريني اعرض اعرضلي سمعت اشوفه اشوفها اتفرجه نتفرج هل موجود موجوده الاقي القى لقيلي فين ل ب و او بس يلا اللي حد اي شوفلي طلع طلعلي please find me show some the a an i want to watch play for of with search about any got what s are is there do does you have can could would like us we our give get bring put on let look looking tonight now something anything called named in and or whats im m d ll need lets my which who that مين بطل ابطال'.split(' ').map(plain));
const MANY=/^(?:ال)?(?:افلام|مسلسلات|اعمال|movies|films|works)$/,ONE=/^(?:ال)?(?:فيلم|فلم|مسلسل|movie|film|series|show)$/,TV=/^(?:ال)?(?:قناه|قنوات|channel|channels)$/,BY=/^(?:بطوله|تمثيل|للممثل|للممثله|الممثل|الممثله|للنجم|النجم|الفنان|للفنان|اخراج|المخرج|للمخرج|starring|by|actor|actress|director|directed)$/;
/** Arabic that is typed in Latin letters. */
const FRANCO=new Map(Object.entries({'عاوز':'3ayez 3awez 3ayz 3awz 3yz 3wz 3ayza 3awza ayez awez aayez aawez','افلام':'aflam afllam','فيلم':'film felm flm','مسلسل':'mosalsal mosalsl moslsal musalsal mslsl','مسلسلات':'mosalsalat mosalslat musalsalat','هات':'hat haat hatly hatli hatlii','شغل':'sha8al sha8ll shaghal sha3\'al sha8aly sha8ali shaghaly shaghali 4a8al','افتح':'efta7 ifta7 afta7','قناه':'2anat qanat kanat 2naa','رشحلي':'rasha7ly rashahli','جديد':'gded gedid gdid gedeed','احسن':'a7san ahsan','حاجه':'7aga haga','علي':'3ala 3la','وريني':'warini wareni werini','ازيك':'ezayak ezayek izayak ezayk ezzayak','اهلا':'ahlan','شكرا':'shokran shukran','رعب':'ro3b','كوميدي':'komedi komedy comedi','اكشن':'akshn akshen','وقف':'wa2af wa2f wa2ef','كمل':'kamel kammel','بطوله':'botolet botola','للممثل':'lel lil'}).flatMap(([ar,all])=>all.split(' ').map(w=>[plain(w).replace(/ /g,''),ar])));
/** A mood is a kind of film too. */
const MOODS=[['comedy',/^(?:ي|ت|بي|بت)?ضحك(?:ني|نا|وا)?$|^مضحك(?:ه)?$|^funny$|^laugh$|^نكد$/],['drama',/^حزين(?:ه)?$|^sad$|^مؤثر$|^موثر$/],['horror',/^(?:ي|ت|بي|بت)خوف$|^مرعب(?:ه)?$|^scary$/],['romance',/^حب$|^love$|^romantic$/],['mystery',/^لغز$|^الغاز$/],['family',/^للاطفال$|^للعيله$|^العيله$/]].map(([g,re])=>[g,g==='comedy'?new RegExp(re.source.replace('|^نكد$','')):re]);
/** The country of a work, as the names of the seller's shelves tell it. */
const LANDS=[['tr',/^(?:ال)?ترك(?:ي|يه|يا)$|^turkish$/],['eg',/^(?:ال)?مصري(?:ه|ين)?$|^egyptian$/],['ar',/^(?:ال)?عربي(?:ه)?$|^arabic?$/],['in',/^(?:ال)?هندي(?:ه)?$|^indian$|^bollywood$/],['kr',/^(?:ال)?كوري(?:ه)?$|^korean$/],['en',/^(?:ال)?اجنبي(?:ه)?$|^(?:ال)?امريكي(?:ه)?$|^american$|^foreign$|^english$|^hollywood$/],['fr',/^(?:ال)?فرنسي(?:ه)?$|^french$/],['es',/^(?:ال)?اسباني(?:ه)?$|^spanish$/],['gulf',/^(?:ال)?خليجي(?:ه)?$|^gulf$/],['sy',/^(?:ال)?سوري(?:ه)?$|^syrian$/]];
const NEW=/^(?:جديد|جديده|الجديده|الجديد|جداد|احدث|اخر|new|newest|latest|recent)$/,BEST=/^(?:احسن|افضل|اعلي|اعلى|اجمد|حلو|حلوه|كويس|كويسه|جامد|جامده|تحفه|جامدين|حلوين|تقييم|تقييما|تقييمات|top|best|good|great|nice|rated|rating)$/;
const HELLO=/^(?:اهلا|اهلين|هاي|هاى|السلام عليكم|سلام عليكم|صباح الخير|مساء الخير|ازيك|ازيك عامل ايه|عامل ايه|hello|hi|hey)(?: (?:يا )?\S+)?$/,THANKS=/^(?:شكرا|متشكر|متشكره|تسلم|تسلمي|thanks|thank you)(?: .*)?$/;
/** null when nothing is left to go on. `find` holds what the library is asked, `as` says how the words that are left may be meant, the likeliest first. */
export function sense(words){
 words=String(words??'').replace(/(?<![\u0621-\u064a])(فيلم|مسلسل)ا(?![\u0621-\u064a])/g,'$1');
 let q=plain(words);if(!q)return null;
 // "3ayez film": told by the words that only Arabic has. Names in Latin letters stay as they are.
 {const w=String(words).toLowerCase().split(/[^\p{L}\p{N}']+/u).filter(Boolean);if(w.some(x=>/^[a-z0-9']+$/.test(x)&&FRANCO.has(plain(x).replace(/ /g,'')))){words=w.map(x=>FRANCO.get(plain(x).replace(/ /g,''))||x).join(' ');q=plain(words);}}
 const as_=/^(?:who are you|what can you do|help|انت مين|انتي مين|بتعمل ايه|تعرف تعمل ايه|مساعده)$/;if(as_.test(q))return {who:true};
 if(HELLO.test(q))return {hello:true};if(THANKS.test(q))return {thanks:true};
 for(const [re,player] of ORDERS)if(re.test(q))return {player};
 const page=OPEN.test(q+' ')&&PAGES.find(([,w])=>w.split('|').some(x=>q.replace(OPEN,'').replace(/^ال/,'')===x));if(page)return {page:page[0]};
 if(/(?:كمل|اكمل|تابع|اتابع) (?:اللي|الي|ما)|كنت اشاهد|كنت بتفرج|كنت بشوف|continue watching/.test(q))return {recent:true};
 const moods=[],lands=[],filters=mediaFilters(words),play=PLAY.test(q),left=[],genres=new Set();let type='all',many=false,by=false,sort='',live=false;
 for(const w of q.split(' ')){
  if(MANY.test(w)){many=true;type=/مسلسل/.test(w)?'series':/اعمال|works/.test(w)?type:'movie';continue;}if(ONE.test(w)){if(type==='all')type=/مسلسل|series|show/.test(w)?'series':'movie';continue;}if(TV.test(w)){type='live';live=true;continue;}
  const mood=!live&&MOODS.find(([,re])=>re.test(w)),land=LANDS.find(([,re])=>re.test(w));if(mood){moods.push([mood[0],w]);left.push(w);continue;}if(land){lands.push([land[0],w]);left.push(w);continue;}
  if(BY.test(w)){by=true;continue;}if(NEW.test(w)){sort='new';continue;}if(BEST.test(w)){sort=sort||'best';continue;}if(FILL.has(w))continue;left.push(w);
 }
 // "حزين" or "تركي" with nothing but fillers and kinds beside it is a wish; beside other words it is part of a name.
 const odd=new Set([...moods,...lands].map(x=>x[1])),other=left.filter(w=>!odd.has(w)&&!genresOf(w).length&&!/^(?:19|20)\d\d$/.test(w));let land='';if(!other.length&&odd.size){for(const [g] of moods)genres.add(g);land=lands[0]?.[0]||'';for(let k=left.length;k--;)if(odd.has(left[k]))left.splice(k,1);}
 const like=/(?:^| )(?:زي|شبه|مثل|like|similar to)(?: فيلم| مسلسل)? (\S.*)$/.exec(q);if(like&&!/^(?:i )?(?:would|d|id) like /.test(q)&&!/^(?:دي|ده|كده|to|a|the|some)(?: |$)/.test(like[1]))return {like:like[1],type};
 let rest=left.join(' ');const from=filters.from,to=filters.to<9999?filters.to:0;
 if(from||to)rest=rest.replace(/(?:^| )(?:(?:من|سنه|عام|بعد|قبل|since|after|before|in|from) )*(?:19|20)\d\d(?= |$)/g,'').replace(/(?:^| )(?:ال)?(?:تسعينات|تسعينيات|تمانينات|ثمانينات|ثمانينيات|سبعينات)(?= |$)/g,'').trim();
 if(/^(?:ال)?قديم(?:ه)?$/.test(rest))return {find:{type,titles:[],people:[],genres:[],from:0,to:1990,rating:0,sort:'best'},words:'',as:[],play:false};
 // "فيلم كوميدي" is a wish, while "رعب في المدينة" may be a name.
 const kinds=!live&&rest&&rest.split(' ').every(w=>genresOf(w).length||/^(?:مصري|مصريه|عربي|عربيه|اجنبي|اجنبيه|و)$/.test(w))?genresOf(rest):[];for(const g of kinds)genres.add(g);if(kinds.length)rest='';
 if(!rest&&!genres.size&&!land&&!sort&&!from&&!to&&type==='all')return /رشح|اقترح|اتفرج|suggest|recommend/.test(q)?{find:{type:'movie',titles:[],people:[],genres:[],from:0,to:0,rating:7,sort:'best'},words:'',as:[],play:false}:null;
 const as=!rest?[]:by||many&&!live?['people','titles']:rest.includes(' ')&&!live?['titles','people']:['titles'];
 return {find:{type,titles:[],people:[],genres:[...genres],from,to,rating:0,sort:sort||(rest?'':'best'),...(land&&{land})},words:rest,as,play:play&&!!rest,whole:q.replace(PLAY,'').trim()};
}
