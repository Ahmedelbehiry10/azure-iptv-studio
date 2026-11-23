// Pure video routing rules, without streaming URL or credentials.
const nativeFormats=new Set(['mkv','avi','flv','wmv','mov','ts','mpeg','mpg','m2ts']);
export function decidePlayerEngine(preference='auto',extension='',desktop=false){
 if(!desktop||preference==='web')return 'web';
 if(preference==='native')return 'native';
 return nativeFormats.has(String(extension||'').toLowerCase().replace(/^\./,''))?'native':'web';
}
export function canFallbackToNative({preference='auto',desktop=false,reason=''}){
 return desktop&&preference==='auto'&&['decoder','unsupported','media-fatal'].includes(reason);
}
export function retryDelay(attempt,kind='network'){
 const max=kind==='media'?2:3;return Number.isInteger(attempt)&&attempt>0&&attempt<=max?[0,750,1750,3500][attempt]:null;
}
