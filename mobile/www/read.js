/* The shell answers with a first line that says how it went, and then with what the server sent, as it comes. */
export async function open(path,each){
 let r;try{r=await fetch(path);}catch{throw Error('line');}if(!r.ok||!r.body)throw Error('line');
 const from=r.body.pipeThrough(new TextDecoderStream()).getReader();let head='',said=null,any=false;
 for(;;){
  let part;try{part=await from.read();}catch{throw Error('line');}if(part.done)break;let text=part.value;
  if(!said){head+=text;const k=head.indexOf('\n');if(k<0)continue;said=JSON.parse(head.slice(0,k));if(said.status!==200){from.cancel().catch(()=>{});throw Error([401,403].includes(said.status)?'refused':said.why||'server');}text=head.slice(k+1);}
  if(text){any=true;each(text);}
 }
 if(!said)throw Error('line');if(!any)throw Error('empty');
}
export async function answer(path){let all='';await open(path,t=>{all+=t;});try{return JSON.parse(all);}catch{throw Error('server');}}
