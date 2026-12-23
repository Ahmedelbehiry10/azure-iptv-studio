/** Long work shares its thread with the window: it stops for a moment every few milliseconds, so that nothing waits for it. */
import {setImmediate as tick} from 'node:timers/promises';
export async function eased(rows,each,{slice=8}={}){
  let from=performance.now();
  for(let i=0;i<rows.length;i++){each(rows[i],i);if(performance.now()-from>slice){await tick();from=performance.now();}}
}
