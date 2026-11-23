'use strict';
/** Disk-backed watch progress independent of the Electron HTTP port/origin.
 * No subscription URLs, tokens or credentials are accepted in this file. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const LIMIT = 3000;
const KEY = /^[a-zA-Z0-9:_-]{1,180}$/;
const MAX_TIME = 90 * 24 * 60 * 60; // sanity limit, seconds
const numeric = (value, maximum = MAX_TIME) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= maximum ? n : null;
};
function records(obj, convert){
  const rows = {};
  if(!obj || typeof obj !== 'object' || Array.isArray(obj)) return rows;
  for(const [key,value] of Object.entries(obj).slice(0,LIMIT)){
    if (!KEY.test(key) || ['__proto__','constructor','prototype'].includes(key)) continue;
    const result = convert(value);
    if(result !== null) rows[key] = result;
  }
  return rows;
}
function sanitize(input){
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  return {
    progress:records(source.progress,v=>numeric(v)),
    progressMeta:records(source.progressMeta,v=>{
      if(!v || typeof v !== 'object') return null;
      const position=numeric(v.position), duration=numeric(v.duration);
      if(position===null || duration===null || duration<=0) return null;
      return {position,duration,completed:v.completed===true,updated:numeric(v.updated,Number.MAX_SAFE_INTEGER)??0};
    }),
    recent:(Array.isArray(source.recent)?source.recent:[]).slice(0,100).map(row=>{
      if(!row||!KEY.test(String(row.key||''))||!KEY.test(String(row.profile||''))||!['movie','series','live'].includes(row.type)||!row.item||typeof row.item!=='object')return null;
      const id=String(row.item.id??'');
      if(!/^[a-zA-Z0-9_-]{1,80}$/.test(id))return null;
      const clean=x=>String(x??'').replace(/[<>\r\n]/g,' ').slice(0,180);
      return {key:row.key,profile:row.profile,type:row.type,ts:numeric(row.ts,Number.MAX_SAFE_INTEGER)??0,
        item:{id,name:clean(row.item.name),year:clean(row.item.year).slice(0,16),rating:clean(row.item.rating).slice(0,16),genre:clean(row.item.genre).slice(0,160),extension:/^[a-z0-9]{1,8}$/i.test(row.item.extension||'')?row.item.extension:undefined}};
    }).filter(Boolean),
    seriesProgress:records(source.seriesProgress,v=>{
      if(!v || typeof v !== 'object' || Array.isArray(v)) return null;
      const clean=s=>String(s??'').replace(/[\r\n<>]/g,' ').slice(0,120);
      const episodes={};
      const rawEpisodes=v.episodes&&typeof v.episodes==='object'&&!Array.isArray(v.episodes)?v.episodes:{};
      for(const [rawId,row] of Object.entries(rawEpisodes).slice(0,10000)){
        const id=String(rawId||'');
        if(!/^(?:\d{1,12}|[a-f0-9]{20})$/i.test(id)||!row||typeof row!=='object'||Array.isArray(row))continue;
        const epPosition=numeric(row.position),epDuration=numeric(row.duration);
        if(epPosition===null||epDuration===null||epDuration<=0)continue;
        episodes[id]={position:Math.min(epPosition,epDuration),duration:epDuration,completed:Boolean(row.completed)||epPosition>=epDuration-15,season:clean(row.season).slice(0,12),episode:clean(row.episode).slice(0,12),title:clean(row.title),updated:numeric(row.updated,Number.MAX_SAFE_INTEGER)??0};
      }
      const totalEpisodes=Math.max(0,Math.min(10000,Math.floor(numeric(v.totalEpisodes,10000)??0)),Object.keys(episodes).length);
      const position=numeric(v.position), duration=numeric(v.duration);
      const episodeId=String(v.episodeId??'');
      const currentValid=position!==null&&duration!==null&&duration>0&&/^(?:\d{1,12}|[a-f0-9]{20})$/i.test(episodeId);
      if(!currentValid&&!totalEpisodes&&!Object.keys(episodes).length)return null;
      const out={totalEpisodes,episodes};
      if(currentValid)Object.assign(out,{episodeId,ext:clean(v.ext).slice(0,12),season:clean(v.season).slice(0,12),episode:clean(v.episode).slice(0,12),title:clean(v.title),position:Math.min(position,duration),duration,completed:Boolean(v.completed)||position>=duration-15,updated:numeric(v.updated,Number.MAX_SAFE_INTEGER)??0});
      return out;
    })
  };
}
class WatchProgressStore {
  constructor(filePath){this.filePath=filePath;}
  load(){
    try{
      const json=fs.readFileSync(this.filePath,'utf8');
      if(json.length>2_000_000) return null;
      const data=JSON.parse(json);
      return data?.version===1 ? sanitize(data) : null;
    }catch{return null;}
  }
  patch(changes){
    const value=this.load() || sanitize({});
    const clean=sanitize(changes);
    Object.assign(value.progress,clean.progress);
    Object.assign(value.progressMeta,clean.progressMeta);
    for(const [key,series] of Object.entries(clean.seriesProgress)){
      value.seriesProgress[key]={...value.seriesProgress[key],...series,episodes:{...value.seriesProgress[key]?.episodes,...series.episodes}};
    }
    return this.save(value);
  }
  save(value){
    const normalized=sanitize(value);
    const body=JSON.stringify({version:1,...normalized});
    if(Buffer.byteLength(body,'utf8')>1_500_000) throw new Error('Watch history exceeds the safe size limit');
    fs.mkdirSync(path.dirname(this.filePath),{recursive:true});
    const tmp=`${this.filePath}.${process.pid}.${crypto.randomBytes(5).toString('hex')}.tmp`;
    try{
      fs.writeFileSync(tmp,body,{encoding:'utf8',mode:0o600});
      fs.renameSync(tmp,this.filePath);
    }finally{try{fs.unlinkSync(tmp);}catch{}}
    return normalized;
  }
}
module.exports={WatchProgressStore,sanitize};
