/* Plain orders, understood on the device itself: at once, without Google and without using any of its free share. One sentence may hold several of them.
 * Only what is clear in every part is taken from here. Anything else is left to the model. No page in here. */
import {normalizeSearchText as plain} from './shared/nova-search.js';
const ONES={واحد:1,واحده:1,دقيقه:1,ثانيه:1,ساعه:60,اتنين:2,اثنين:2,دقيقتين:2,تلاته:3,تلات:3,ثلاث:3,ثلاثه:3,اربعه:4,اربع:4,خمسه:5,خمس:5,سته:6,ست:6,سبعه:7,سبع:7,تمانيه:8,تمن:8,ثمانيه:8,ثمان:8,تسعه:9,تسع:9,عشره:10,عشر:10,عشرين:20,عشرون:20,تلاتين:30,ثلاثين:30,اربعين:40,خمسين:50,ستين:60,سبعين:70,تمانين:80,ثمانين:80,تسعين:90,ميه:100,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twenty:20,thirty:30,forty:40,fifty:50,sixty:60};
const NTH=[/^(?:ال)?(?:اول|اولي|اولاني|اولانيه|first)$/,/^(?:ال)?(?:تاني|تانيه|ثاني|ثانيه|second)$/,/^(?:ال)?(?:تالت|تالته|ثالث|ثالثه|third)$/,/^(?:ال)?(?:رابع|رابعه|fourth)$/,/^(?:ال)?(?:خامس|خامسه|fifth)$/,/^(?:ال)?(?:سادس|سادسه|sixth)$/];
const count=s=>{const d=/\d+/.exec(s);if(d)return +d[0];let n=0;for(const w of s.split(' ')){const v=ONES[w.replace(/^و(?=\S{3})/,'')]??ONES[w];if(v)n+=v;}return n;};
/** Minutes in words: half an hour, an hour and a half, two hours. */
const minutes=s=>{let n=0;if(/ساعتين/.test(s))n+=120;else if(/ساعه|hour/.test(s)&&!/(?:نص|نصف|ربع|تلت|ثلث|half an?|quarter) (?:ساعه|hour)/.test(s)){const k=/(\d+|\S+) (?:ساعات|ساعه|hours?)/.exec(s);n+=60*(k&&count(k[1])&&!/ساعه/.test(k[1])?count(k[1]):1);}else if(/ساعات|hours/.test(s))n+=60*count(s);
 if(/(?:^| )و?(?:نص|نصف|half)/.test(s))n+=30;else if(/(?:^| )و?(?:ربع|quarter)/.test(s))n+=15;else if(/(?:^| )و?(?:تلت|ثلث)/.test(s))n+=20;return n||count(s);};
const seconds=s=>/ثاني|ثواني|second|sec/.test(s)&&!/دقيق|minute/.test(s)?count(s):Math.round(60*minutes(s));
const POLITE=/^(?:(?:من فضلك|لو سمحت|لو سمحتي|ممكن|يا ريت|ياريت|عاوزك|عايزك|عاوز|عايز|عاوزه|عايزه|اريد|اريدك|اريدك ان|ارجوك|بقي|بقا|طيب|طب|يلا|دلوقتي|ثم|بعدين|بعد كده|كمان|please|can you|could you|i want you to|i want to|now|then|and|also) )+/,TAIL=/(?: (?:من فضلك|لو سمحت|لو سمحتي|دلوقتي|بقي|بقا|شويه|كده|يا ريت|please|now|a bit|a little))+$/;
const LANG=s=>/عرب|arab/.test(s)?'ar':/نجليز|انجلش|engl/.test(s)?'en':/فرنس|fren/.test(s)?'fr':/ايطال|ital/.test(s)?'it':/اسبان|span/.test(s)?'es':'';
const MAKE='(?:خلي|خليلي|خليه|خليها|اجعل|غير|حول|حط|اضبط|ظبط|افتح|شغل|فعل|وريني|make|set|change|turn|switch|use)',OFF='(?:اقفل|سكر|شيل|الغي|بلاش|اطفي|وقف|اخفي|عطل|من غير|بدون|turn off|remove|hide|disable|no)';
const TURN='(?:خلي|خليه|خليها|اجعل|غير|حول|make it|switch to|turn on)',LOOKS_='مظهر|ثيم|شكل|تطبيق|وضع|الوان|خلفيه|theme|look|mode|app';
const p=(player,value=0,text='')=>({tool:'player',player,value,text}),set=(key,value)=>({tool:'setting',key,value:String(value)}),app=(action,text='')=>({tool:'app',action,text}),page=x=>({tool:'page',page:x});
const PAGES=[['home','رئيسيه|صفحه رئيسيه|صفحه الرئيسيه|شاشه رئيسيه|البدايه|home|home page'],['movies','افلام|movies|films'],['series','مسلسلات|series|shows'],['live','قنوات|تلفزيون|تليفزيون|بث مباشر|بث|channels|live|live tv'],['sports','رياضه|ماتشات|مباريات|كوره|sports|matches|football'],['downloads','تنزيلات|تحميلات|downloads'],['lists','قوايم|قوايمي|قائمتي|قايمتي|مفضله|قوايم التشغيل|playlists|favorites|favourites|my list|my lists'],['me','اعدادات|ضبط|مركز التحكم|حسابي|settings|control center'],['search','بحث|سيرش|search'],['evening','سهره|مشاهده جماعيه|واتش بارتي|watch party'],['nights','سهراتي|my nights'],['pair','ربط الهاتف|ربط الموبايل|ربط التليفون|ربط تليفوني|ربط موبايلي|pair phone|pair my phone'],['picks','فرقي|فرق المتابعه|بطولاتي|my teams']];
const bare=s=>s.replace(/^(?:ال|the )/,'').replace(/ ال/g,' ');
/** Every order: what it sounds like, and what is to be done. The first that fits is taken. */
const ORDERS=[
 [new RegExp(`^(?:وقف|اوقف|اقفل|اطفي|سكر|نيم|turn off|stop|shut down)(?: ال| the | )?(?:تليفزيون|تلفزيون|تلفاز|شاشه|tv|television|فيلم|film)?(?: \\S+)? ?(?:بعد|كمان|خلال|in|after) (.+)$`),m=>{const n=minutes(m[1]);return n&&set('sleep_timer',n);}],
 [/^(?:مؤقت|موقت|تايمر|sleep timer|timer)(?: ال)? ?(?:نوم|سكون|sleep)?(?: ل| بعد| for)? ?(.+)$/,m=>/الغ|وقف|off|cancel/.test(m[1])?set('sleep_timer',0):minutes(m[1])&&set('sleep_timer',minutes(m[1]))],[/^(?:الغي|وقف|شيل|cancel)(?: ال| the | )?(?:مؤقت|موقت|تايمر|sleep timer|timer)(?: .*)?$/,()=>set('sleep_timer',0)],
 [/^(?:اقفل|اطفي|سكر|turn off)(?: ال| the | )(?:تليفزيون|تلفزيون|تلفاز|شاشه|tv|television|screen)$/,()=>({tool:'launcher',door:{action:'turn_off',app:'',name:'',value:'',number:0}})],
 [new RegExp(`^${OFF}(?: ال| the | )?(?:ترجمه|سبتايتل|subtitles?|captions?)$`),()=>p('captions',0,'off')],
 [/^(?:كبر|زود|enlarge|bigger)(?: ال| the | )?(?:ترجمه|حجم الترجمه|subtitles?)$|^(?:خلي )?(?:الترجمه اكبر|bigger subtitles)$/,()=>set('subtitle_size','bigger')],[/^(?:صغر|قلل|smaller)(?: ال| the | )?(?:ترجمه|حجم الترجمه|subtitles?)$/,()=>set('subtitle_size','smaller')],
 [new RegExp(`^${MAKE}(?: ال| the | )?(?:ترجمه|سبتايتل|subtitles?|captions?)(?: .*)?$`),(m,s)=>p('captions',0,{ar:'عربي',en:'english',fr:'french'}[LANG(s)]||'any')],
 [new RegExp(`^${MAKE}(?: ال| the | )?(?:صوت|دبلجه|لغه الصوت|لغه الفيلم|audio|sound|dub)(?: ل| الي| to| in)? ?(?:ال)?(?:عربي|انجليزي|انجلش|فرنسي|arabic|english|french)\\S*$`),(m,s)=>p('audio',0,{ar:'عربي',en:'english',fr:'french'}[LANG(s)])],
 [new RegExp(`^${MAKE}(?: ال| the | )?(?:تطبيق|برنامج|لغه|لغه التطبيق|app|language|app language)(?: ل| الي| to| in)? ?(?:ل|ال|لل)?(?:لغه )?(?:ل|ال|لل)?(?:عربي|انجليزي|انجلش|فرنسي|ايطالي|اسباني|arabic|english|french|italian|spanish)\\S*$`),(m,s)=>set('language',LANG(s))],
 [new RegExp(`^(?:${TURN}(?: ال| )?(?:${LOOKS_})?|(?:${MAKE} )?(?:ال|the )?(?:${LOOKS_}))(?: التطبيق| الي| علي| to)? ?(?:ل|ال|لل)?(?:ليلي|اسود|غامق|داكن|dark|night|black)\\S*(?: mode| theme| look)?$|^(?:ال)?ليلي$|^(?:dark|night) (?:mode|theme)$`),()=>({tool:'theme',look:'gold'})],
 [new RegExp(`^(?:${TURN}(?: ال| )?(?:${LOOKS_})?|(?:${MAKE} )?(?:ال|the )?(?:${LOOKS_}))(?: التطبيق| الي| علي| to)? ?(?:ل|ال|لل)?(?:نهاري|ابيض|فاتح|light|day|white)\\S*(?: mode| theme| look)?$|^(?:ال)?نهاري$|^(?:light|day) (?:mode|theme)$`),()=>({tool:'theme',look:'day'})],
 [/^(?:كبر|zoom in|bigger)(?: ال| the | )?(?:خط|كلام|كتابه|نص|text|font)$/,()=>set('text_size','big')],[/^(?:صغر|smaller|رجع)(?: ال| the | )?(?:خط|كلام|كتابه|نص|text|font)(?: عادي)?$/,()=>set('text_size','normal')],
 [/(?:جوده|دقه|quality|resolution).*(?:اعلي|احسن|best|highest|max)|^(?:اعلي|احسن|best|highest) (?:جوده|quality)$/,()=>set('quality','best')],[/^(?:\S+ )?(?:ال)?(?:جوده|دقه|quality)(?: \S+)? (4k|2160|1080|720)p?$/,m=>set('quality',m[1]==='4k'?'2160':m[1])],[/^(?:توفير|وفر)(?: ال| )?(?:نت|باقه|انترنت|بيانات)$/,()=>set('quality','720')],
 [/^(?:املا|املي|fill)(?: ال| the )?(?:شاشه|screen)$/,()=>set('picture','fill')],[/^(?:وريني|خلي|show)(?: ال| the )?(?:صوره|picture)(?: ال)?(?: كامله| كلها| whole)$/,()=>set('picture','whole')],
 [/^(?:خلي|اضبط|حط|ظبط|علي|وطي|زود|قلل|set|turn)?(?: ?ال| the )?(?:صوت|volume|sound)(?: علي| ل| to| at)? (.+?)(?: في الميه|%| percent)?$/,m=>/^(?:\d+|نص|نصف|half|اخر حاجه|الاخر|max|full)$/.test(m[1])||ONES[m[1]]?p('volume',/نص|half/.test(m[1])?50:/اخر|max|full/.test(m[1])?100:count(m[1])):null],
 [/^(?:اكتم|كتم|اقفل|اسكت|mute)(?: ال| the | )?(?:صوت|sound|volume|it)?$/,(m,s)=>/^اسكت$|^اقفل$/.test(s)?null:p('mute')],[/^(?:رجع|شغل|افتح|unmute)(?: ال| the | )?(?:صوت|sound|it)?$/,(m,s)=>/صوت|unmute/.test(s)?p('unmute'):null],
 [/^(?:علي|عل|علي لي|زود|ارفع|louder|turn up|raise)(?: ال| the | )?(?:صوت|volume|sound)?$/,(m,s)=>/^(?:علي|زود|ارفع|raise)$/.test(s)?null:p('louder')],[/^(?:وطي|قلل|اخفض|خفض|هدي|quieter|turn down|lower)(?: ال| the | )?(?:صوت|volume|sound)?$/,(m,s)=>/^(?:قلل|هدي|lower)$/.test(s)?null:p('quieter')],
 [/^(?:رجع|ارجع|رجعه|شغل|شغله|شغلها|ابدا|ابداه|عيد|عيده)(?: ?ال(?:فيلم|حلقه))? من (?:ال)?(?:اول|اوله|اولها|بدايه|جديد)$|^(?:start|play)(?: it)? (?:over|again|from the beginning|from the start)$|^restart$/,()=>p('restart')],
 [/^(?:روح|انقل|وديني|نط|go|jump|skip)(?: ل| الي| علي| to)? ?(?:ال|لل)?(?:دقيقه|minute) (.+)$/,m=>count(m[1])&&p('seek',count(m[1]))],
 [/^(?:قدم|قدمه|قدام|نط|forward|skip|skip forward|fast forward)(?: ل?قدام)? (.+)$/,m=>seconds(m[1])&&p('forward',seconds(m[1]))],[/^(?:رجع|ارجع|رجعه|rewind|go back|back)(?: ل?ورا)? (.+)$/,m=>/\d|دقيق|ثاني|ثواني|minute|second/.test(m[1])&&seconds(m[1])?p('back',seconds(m[1])):null],[/^(?:قدم|قدمه|forward)$/,()=>p('forward',30)],
 [/^(?:ال)?(?:سرعه|speed)(?: ال\S+)? ?(.+)$|^(?:خلي )?(?:ال)?(?:سرعه) (.+)$/,m=>{const s=m[1]||m[2],n=/عادي|normal/.test(s)?1:+(/\d(?:[. ]\d+)?/.exec(s)?.[0].replace(' ','.')||0);return n>=.5&&n<=2&&p('speed',n);}],
 [/^(?:ال)?(?:حلقه|episode) (?:ال)?(?:جايه|تاليه|اللي بعدها|اللي بعد كده)$|^(?:شغل |play )?(?:ال|the )?(?:حلقه|next) (?:اللي بعدها|الجايه|التاليه|episode)$/,()=>p('next')],[/^(?:شغل |play )?(?:ال|the )?(?:حلقه|previous) (?:اللي قبلها|اللي فاتت|السابقه|episode)$/,()=>p('previous')],
 [/^(?:ال)?(?:قناه|channel) (?:اللي بعدها|الجايه|التاليه|up)$|^next channel$/,()=>p('next_channel')],[/^(?:ال)?(?:قناه|channel) (?:اللي قبلها|اللي فاتت|السابقه|down)$|^previous channel$/,()=>p('previous_channel')],
 [/^(?:شغل |شغلي |هات |play )?(?:ال)?(?:حلقه|episode) (?:رقم )?(\S+)(?: (?:من )?(?:ال)?(?:موسم|season) (?:رقم )?(\S+))?(?: (?:من|of) (?:مسلسل )?(.+))?$/,m=>{const nth=w=>w?NTH.findIndex(re=>re.test(w))+1||count(w):0,e=nth(m[1]);return e&&{tool:'episode',episode:e,season:nth(m[2]),name:m[3]||''};}],
 [/^(?:شغل |شغلي |play |افتح |open )(?:لي )?(?:ال|the )?(?:فيلم |مسلسل |ماتش |رقم |number )?(\S+)(?: one| فيلم| واحد)?$/,(m,s)=>{const k=NTH.findIndex(re=>re.test(m[1]))+1||(/رقم|number/.test(s)?count(m[1]):0);return k&&{tool:/^(?:افتح|open)/.test(s)?'details':'play',nth:k};}],
 [/^(?:شغله|شغلها|شغلهولي|شغلهالي|شغل ده|شغل دي|شغل الفيلم ده|شغل هذا|play it|play this|play this one|play that)$/,()=>({tool:'play',nth:0})],[/^(?:افتحه|افتحها|تفاصيله|التفاصيل|تفاصيل|وريني تفاصيله|احكيلي عنه|open it|details|show details)$/,(m,s)=>/احكيلي/.test(s)?null:({tool:'details',nth:0})],
 [/^(?:ضيفه|ضيفها|ضيف ده|حطه|حطها|سيفه|احفظه|اضفه|add it|add this|save it)(?: (?:الي|في|لل|ل|علي|to|to my)?(?: ?(?:ال)?(?:مفضله|قايمتي|قائمتي|قوايمي|favorites|favourites|list|my list|my favorites))?)?$/,()=>({tool:'love',on:true})],[/^(?:شيله|شيلها|امسحه|remove it|take it out) (?:من|from)(?: my)? ?(?:ال)?(?:مفضله|قايمتي|قائمتي|قوايمي|favorites|favourites|list)$/,()=>({tool:'love',on:false})],
 [/^(?:هات |وريني |show |the )?(?:اللي بعده|اللي بعدها|اللي بعد كده|غيره|واحد تاني|التالي|التاليه|next|next one)$/,()=>({tool:'turn',move:'next'})],[/^(?:هات |وريني |show |the )?(?:اللي قبله|اللي قبلها|اللي فات|السابق|السابقه|previous|previous one)$/,()=>({tool:'turn',move:'previous'})],
 [/^(?:انزل|انزلي|انزل تحت|scroll down)$/,()=>app('scroll_down')],[/^(?:اطلع|اطلع فوق|scroll up)$/,()=>app('scroll_up')],
 [/^(?:ارجع|رجوع|ارجع ورا|ورا|اخرج|اطلع بره|رجعني|go back|back|exit)$/,()=>({tool:'leave'})],[/^(?:اقفل|سكر|اخرج من|اطلع من|close|stop)(?: ال| the | )(?:فيلم|مسلسل|قناه|فيديو|حلقه|ماتش|مباراه|movie|film|video|channel|show)$/,()=>p('close')],
 [/^(?:حدث|جدد|refresh|update)(?: ال| the | )(?:مكتبه|افلام|محتوي|قنوات|قوايم|library|content)$/,()=>app('refresh_library')],[/^(?:دور علي|ابحث عن|شوف في|check for|look for)(?: ال| the | )?(?:تحديث|تحديثات|update|updates)(?: .*)?$|^(?:حدث|update)(?: ال| the | )(?:تطبيق|برنامج|app)$/,()=>app('open_updates')],
 [/^(?:غير|بدل|حول|شغل|switch|change|use)(?: ال| the | )?(?:اشتراك|subscription|account)(?: (?:ل|الي|رقم|to|number))*(?: (.+))?$/,m=>set('account',m[1]||'next')],
 [/^(?:فعل|شغل|turn on|enable)(?: ال| )?(?:متابعه من حيث توقف|resume)$/,()=>set('resume','on')]
];
/** "عاوزك تكبر", "ممكن تفتح": the verb of a wish becomes the verb of an order. */
const plainly=s=>s.replace(/^(?:انك )?ت(?=(?:كبر|صغر|شغل|غير|خلي|حول|علي|وطي|قدم|رجع|حط|شيل|زود|قلل|ضيف|جدد|حدث|دور|هات|بدل|ظبط)(?:لي)?(?: |$))/,'').replace(/^ت(?=(?:فتح|قفل|وقف|طفي|كتم|رفع|خفض|لغي|ضبط|نزل|طلع|روح)(?:لي)?(?: |$))/,'ا').replace(/^اوقف/,'وقف').replace(/^اروح/,'روح').replace(/^الغي/,'الغي').replace(/^(كبر|صغر|شغل|غير|افتح|اقفل|علي|وطي|قدم|رجع|شيل)لي(?= )/,'$1');
const one=s=>{
 s=plainly(s);
 for(const [re,go] of ORDERS){const m=re.exec(s),r=m&&go(m,s);if(r)return r;}
 const open=/^(?:افتح|افتحلي|روح|روحلي|وديني|وديني علي|ادخل|ادخلي|هات|اعرض|open|go to|show me|show|take me to)(?: علي| الي| ل| لل)?(?: (?:ال)?(?:صفحه|قسم|شاشه))? (.+)$/.exec(s),to=bare(open?open[1]:s),hit=PAGES.find(([k,w])=>w.split('|').some(x=>bare(x)===to||bare(x)===to.replace(/^(?:ل|لل)/,'')||bare(x)+' page'===to));
 // A bare word such as "افلام" may be the start of a wish. It is an order only with a verb, or when nothing else can be meant.
 return hit&&(open||['home','me','pair'].includes(hit[0]))?page(hit[0]):open&&/^(?:افتح|open)/.test(s)&&!/(?:^| )(?:ال)?(?:قناه|فيلم|مسلسل|ماتش|مباراه|channel|movie|film|series|match)(?: |$)/.test(s)?{tool:'launch',app:open[1]}:null;
};
/** The steps that a sentence asks for, or null when any part of it is not plainly an order. */
export function orders(words){
 let q=plain(words).replace(POLITE,'').replace(TAIL,'').trim();if(!q||q.length>160)return null;
 // "شغل الترجمة ووطي الصوت": every part has to be an order by itself.
 const parts=q.split(/ (?:و بعدين|وبعدين|وبعد كده|ثم|and then|then|and|و) | و(?=(?:افتح|شغل|وقف|علي|وطي|خلي|اقفل|غير|قدم|رجع|كبر|صغر|شيل|حط|ضيف|اطفي|زود|قلل|اكتم|روح|ارفع|اخفض|اجعل)\S* ?)/).map(x=>x.replace(POLITE,'').replace(TAIL,'').trim()).filter(Boolean);
 if(parts.length>1&&parts.length<6){const all=parts.map(one);if(all.every(x=>x&&x.tool!=='launch'))return all;}
 const alone=one(q);return alone?[alone]:null;
}
