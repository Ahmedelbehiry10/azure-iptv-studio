/* What the assistant is told on a phone, and what it may do here. Its character and its rules are the ones of the Windows app. */
import {spokenRules,typedRules,spokenTools,briefSchema,callStep,readStep,chatInput} from './desktop/assistant-chat.mjs';
import {genreKeys} from './desktop/smart-search.mjs';
/** Lines that speak of things which only the Windows app has. */
export const ELSEWHERE=['Playlists: ','news is ','fill completes ','app actions: ','Settings and their values: ','Search conditions for find: ','The posters are yours to work: '];
export const PAGES=['home','movies','series','live','sports','picks','evening','search','me'],ACTIONS=['back','follow','unfollow','follow_sport','unfollow_sport','remind_match','forget_match','scroll_down','scroll_up','top','bottom'],LOOKS=['cinema','gold','stark','gate','grid','gallery','day'],SORTS=['match','newest','rating'];
const PHONE=`You are on the person's phone or tablet, and they touch the screen.
Search conditions for find: the library here knows only the names of its titles, their year, rating, genre and shelf. It knows no actors, stories or moods, but you do. So when the person asks for a mood, a story, an actor, a director, a country or something like another work, think of ten to fifteen real works that fit and put them in "titles", each by its usual name with the year in brackets, such as "Inception (2010)"; an Arabic work by its Arabic name. The result has only those that are in the library, and "not_here" names the others: speak only of what came back. If too few came back, try once with other works. For one work that the person names, give its Arabic and English names. For plain wishes such as the newest or the best rated comedies, leave titles empty and use genres, year_from, year_to, rating_min and sort. "قديم" means year_to 1990. type live is a TV channel, by its name in titles.
cards: next or previous turns to the poster beside the one in front.
Pages: evening is where a watch party with friends begins, picks is where the followed teams and competitions are chosen, me holds the looks and the subscriptions.
app actions: back closes what is on top; follow and unfollow take the "ref" of a series and tell the person of its new episodes; follow_sport and unfollow_sport take the name of a team or a competition in "text"; remind_match and forget_match take the "ref" of a match.
look changes the look of the app: cinema is a private cinema hall, gold is the golden night, stark is the Iron Man workshop, gate is the Egyptian temple with the Stargate, grid is space, gallery is a sunlit gallery, day is bright. Only when the person asks for it.
Player values small_window is a small picture over other apps, and television opens the list of televisions.`;
const here=text=>text.split('\n').filter(l=>!ELSEWHERE.some(x=>l.startsWith(x))).join('\n').replace('a Windows player for','a player on Android for').replace('a mouse, a keyboard or a remote','to touch the screen').replace('page, setting, app','page, theme, app')+'\n'+PHONE;
export const rules=(now,how)=>here(spokenRules(new Date().getFullYear(),{...how,now})),written=(now,speaker)=>here(typedRules(new Date().getFullYear(),'',now,speaker));

const SAME=['show','recent','matches','play','details','player','look','press','write','end','favorite'],list=of=>({type:'ARRAY',items:{type:'STRING',...(of?{enum:of}:{})}}),one=(of,description)=>({type:'STRING',...(of?{enum:of}:{}),...(description?{description}:{})}),int={type:'INTEGER'};
const FIND={type:one(['movie','series','live','all']),titles:{...list(),description:'Works that fit, each with its year in brackets, or the name that the person said'},genres:list(genreKeys),year_from:int,year_to:int,rating_min:{type:'NUMBER'},sort:one(SORTS)};
const OWN=[['find','Search the library on this phone. Returns numbered titles, which also appear on screen.',FIND,['type']],['cards','Turn to the next or the previous poster.',{move:one(['next','previous'])},['move']],['page','Open a page of the app.',{page:one(PAGES)},['page']],['app','Do one of the app actions.',{action:one(ACTIONS),ref:int,text:one()},['action']],['theme','Change the look of the app.',{look:one(LOOKS)},['look']]];
export const tools=[{functionDeclarations:[...OWN.map(([name,description,properties,required])=>({name,description,behavior:'BLOCKING',parameters:{type:'OBJECT',properties,required}})),...spokenTools[0].functionDeclarations.filter(f=>SAME.includes(f.name))]}];
const small=s=>s.type==='ARRAY'?{type:'array',items:small(s.items)}:{type:s.type.toLowerCase(),...(s.enum?{enum:s.enum}:{})},shape=p=>({type:'object',properties:p,required:Object.keys(p),additionalProperties:false});
export const schema=shape({say:{type:'string'},do:{anyOf:[...briefSchema.properties.do.anyOf.filter(x=>['none',...SAME].includes(x.properties.tool.enum[0])),...OWN.map(([name,,p])=>shape({tool:{type:'string',enum:[name]},...Object.fromEntries(Object.entries(p).map(([k,v])=>[k,small(v)]))}))]}});

const texts=(v,most)=>(Array.isArray(v)?v:[]).map(x=>String(x??'').replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,90)).filter(Boolean).slice(0,most),num=(v,a,b)=>{const n=Number(v);return n>=a&&n<=b?n:0;},among=(v,all,d)=>all.includes(v)?v:d;
/** The parts of a step that only the phone has. */
function mine(step,tool,a){
 if(tool==='find')return {...step,tool,find:{type:among(a.type,['movie','series','live'],'all'),titles:texts(a.titles,18),genres:texts(a.genres,5).filter(g=>genreKeys.includes(g)),from:num(a.year_from,1880,2100),to:num(a.year_to,1880,2100),rating:num(a.rating_min,1,10),sort:{newest:'new',rating:'best'}[a.sort]||''}};
 if(tool==='page')return {...step,tool,page:among(a.page,PAGES,'home')};if(tool==='app')return {...step,tool,action:among(a.action,ACTIONS,'')};if(tool==='theme')return {...step,tool,look:among(a.look,LOOKS,'')};return step;
}
export const stepOf=(name,args)=>mine(callStep(name,args),name,args);
export function stepIn(data){const step=readStep(data),a=data?.do&&typeof data.do==='object'?data.do:{};return mine(step,a.tool,a);}
export {chatInput};
