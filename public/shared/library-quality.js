export const fields={'صورة':'logo','تقييم':'rating','نبذة':'plot'};
export function coverage(total,rows){
  const counts={'مكتمل':total};
  for(const k of Object.keys(fields))counts[k]=total;
  for(const row of rows){
    if(row.missing.length)counts['مكتمل']--;
    for(const k of row.missing)counts[k]--;
  }
  return Object.entries(counts).map(([name,count])=>({name,count,percent:total?Math.floor(count*100/total):null}));
}
export async function fillQueue(job,fetchPatch,save,update,delay){
  job.running=true;
  try{
    while(job.done<job.rows.length&&!job.stop){
      const row=job.rows[job.done];
      let patch;
      try{patch=await fetchPatch(row);}catch{job.errors++;}
      if(job.stop)break;
      if(patch&&Object.keys(patch).length){
        try{await save(row,patch);}catch{job.storageError=true;break;}
        row.missing=row.missing.filter(k=>!patch[fields[k]]);
        job.changed++;
      }
      job.done++;
      update();
      if(job.done<job.rows.length&&!job.stop)await delay();
    }
  }finally{job.running=false;update();}
}
