/* A picture of the library as a small JPEG that can be kept or sent. */
export async function drawn(src,width,most=120000){
 const r=await fetch(src);if(!r.ok)throw Error('picture');const i=await createImageBitmap(await r.blob()),k=Math.min(1,width/i.width),c=new OffscreenCanvas(Math.max(1,Math.round(i.width*k)),Math.max(1,Math.round(i.height*k)));
 const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);i.close();
 for(const quality of [.72,.55,.4]){const b=await c.convertToBlob({type:'image/jpeg',quality}),u=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(b);});if(u.length<=most)return u;}
 throw Error('size');
}
