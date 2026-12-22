export function createCardReconciler(box,pending){
 const cardsByKey=new Map();
 function reconcile(rows,busy,markup,more=''){
   const template=document.createElement('template');
   template.innerHTML=markup;
   const next=new Map();
   const buttons=Array.from(template.content.children);
   for(let i=0;i<buttons.length;i++){
     const fresh=buttons[i],key=rows[i].key;
     const current=cardsByKey.get(key)||fresh;
     if(current!==fresh){
       current.dataset.globalChoice=String(i);
       current.id=fresh.id;
       for(const selector of ['.discovery-art','.discovery-copy']){
         const old=current.querySelector(selector),updated=fresh.querySelector(selector);
         if(!old.isEqualNode(updated))old.replaceWith(updated);
       }
     }
     if(box.children[i]!==current)box.insertBefore(current,box.children[i]||null);
     next.set(key,current);
   }
   while(box.children.length>buttons.length)box.lastElementChild.remove();
   if(more)box.insertAdjacentHTML('beforeend',more);
   if(busy)box.insertAdjacentHTML('beforeend',pending());
   cardsByKey.clear();
   for(const [key,el] of next)cardsByKey.set(key,el);
 }
 return reconcile;
}
