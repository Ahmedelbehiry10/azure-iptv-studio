const supported = new Set(['http:', 'https:']);
export function providerAddress(value,base,stage='عنوان القناة'){
  let raw=String(value??'').trim().replace(/^[<"']|[>"']$/g,'').replace(/&amp;/gi,'&');
  if(!raw||/[\r\n\0]/.test(raw))throw Error(stage+' غير صالح');
  // Some lists escape a complete URL as one field or repeat the same port in a redirect.
  if(/^https?%3a%2f%2f/i.test(raw)){try{raw=decodeURIComponent(raw);}catch{throw Error(stage+' غير صالح');}}
  raw=raw.replace(/^(https?:\/\/[^/?#:]+:\d+)(:\d+)(?=[/?#]|$)/i,(all,host,port)=>host.endsWith(port)?host:all);
  if(/^[\w.-]+:\d+(?:\/|$)/.test(raw))raw=(base?new URL(base).protocol:'http:')+'//'+raw;
  if(!base&&!/^[a-z][a-z\d+.-]*:/i.test(raw)&&/^[\w.-]+(?:\/|$)/.test(raw))raw='http://'+raw;
  let url;try{url=new URL(raw,base||undefined);}catch{throw Error(stage+' غير صالح');}
  if(!supported.has(url.protocol)||!url.hostname||url.username||url.password)throw Error(stage+' غير صالح');
  return url.href;
}
export function playlistAddress(line,base){
  const [raw,...options]=String(line).split('|'),headers=new URLSearchParams(options.join('|'));
  const attr=name=>[...headers].find(([key])=>key.toLowerCase()===name)?.[1]?.replace(/[\r\n]/g,'').slice(0,500);
  const referer=attr('referer')||attr('referrer'),userAgent=attr('user-agent');
  return {url:providerAddress(raw,base),...(referer?{referer:providerAddress(referer,base)}:{}),...(userAgent?{userAgent}:{})};
}
export function xtreamBase(value){
  const u=new URL(providerAddress(value,undefined,'عنوان الاشتراك'));
  u.pathname=u.pathname.replace(/\/(?:player_api|get|xmltv|panel_api)\.php\/?$/i,'').replace(/\/+$/,'');return u.origin+u.pathname.replace(/\/+$/,'');
}
