import {readFile,writeFile,rename} from 'node:fs/promises';
import {normalizeSearchText} from '../public/shared/nova-search.js';

// Search display metadata only. Provider changes invalidate the old local entries.
export function episodeSearch(file){
  let shows=new Map(),dirty=0,timer,writer=Promise.resolve(),run=null;
  let progress={active:false,done:0,total:0,failed:0};
  const ready=readFile(file,'utf8').then(s=>{shows=new Map(JSON.parse(s));}).catch(()=>{});
  async function flush(){
    clearTimeout(timer);if(!dirty)return writer;dirty=0;
    writer=writer.catch(()=>{}).then(async()=>{await writeFile(file+'.tmp',JSON.stringify([...shows]),{mode:0o600});await rename(file+'.tmp',file);});return writer;
  }
  function schedule(){dirty++;if(dirty>=24){flush().catch(()=>{});return;}clearTimeout(timer);timer=setTimeout(()=>flush().catch(()=>{}),800);timer.unref?.();}
  async function put(profile,id,name,groups){
    await ready;const rows=[];
    for(const [season,list] of Object.entries(groups||{})){if(!Array.isArray(list))continue;
      for(const ep of list){if(!ep?.id)continue;
        const title=String(ep.title||ep.name||'').slice(0,350),n=String(ep.episode_num||ep.episode||'');
        rows.push({id:String(ep.id),ext:String(ep.container_extension||'mp4'),label:[name,'S'+String(ep.season||season).padStart(2,'0')+'E'+n.padStart(2,'0'),title].filter(Boolean).join(' · '),season:String(ep.season||season),episode:n});
      }
    }
    shows.set(profile+'|'+id,{profile,parentId:String(id),series:name,at:Date.now(),rows});schedule();
  }
  async function remove(profile){await ready;for(const [k,x] of shows)if(x.profile===profile)shows.delete(k);schedule();}
  async function query(text,profiles){
    await ready;const terms=normalizeSearchText(text).split(' ').filter(Boolean),out=[];
    if(!terms.length)return out;
    for(const entry of shows.values()){if(!profiles.some(p=>p.id===entry.profile))continue;
      for(const row of entry.rows){const text=normalizeSearchText(row.label);if(terms.every(t=>text.includes(t)))out.push({...row,profile:entry.profile,parentId:entry.parentId,series:entry.series});if(out.length>=60)return out;}
    }return out;
  }
  function start(profiles,catalog,info,current){
    if(run)return;
    progress={active:true,done:0,total:0,failed:0};
    run=(async()=>{await ready;
      for(const p of profiles.filter(p=>p.kind==='xtream')){
        let list;try{list=await catalog(p,'series','');}catch{progress.failed++;continue;}
        const pending=list.filter(s=>Date.now()-(shows.get(p.id+'|'+s.id)?.at||0)>7*86400000);
        progress.total+=pending.length;
        for(const show of pending){if(!current(p))break;
          try{const data=await info(p,'get_series_info',{series_id:String(show.id)});
            if(current(p))await put(p.id,show.id,show.name,data.episodes);
          }catch{progress.failed++;}progress.done++;
          await new Promise(resolve=>{const t=setTimeout(resolve,160);t.unref?.();});
        }
      }
    })().catch(()=>{progress.failed++;}).finally(async()=>{progress.active=false;run=null;await flush().catch(()=>{});});
  }
  return {put,remove,query,start,flush,status:()=>({...progress})};
}
