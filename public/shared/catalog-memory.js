// Both disk hits and network responses must obey the same retention budget.
export class CatalogMemory {
  #entries=new Map();
  #count=0;
  constructor(maxLists=30,maxRows=100000){
    this.maxLists=maxLists;
    this.maxRows=maxRows;
  }
  get size(){return this.#entries.size;}
  get rows(){return this.#count;}
  get(key){
    const entry=this.#entries.get(key);
    if(entry){
      this.#entries.delete(key);
      this.#entries.set(key,entry);
    }
    return entry;
  }
  delete(key){
    const entry=this.#entries.get(key);
    if(!entry)return false;
    this.#count-=entry.items.length;
    return this.#entries.delete(key);
  }
  set(key,entry){
    this.delete(key);
    if(entry.items.length>this.maxRows)return this;
    this.#entries.set(key,entry);
    this.#count+=entry.items.length;
    while(this.size>this.maxLists||this.rows>this.maxRows)this.delete(this.#entries.keys().next().value);
    return this;
  }
  clear(){this.#entries.clear();this.#count=0;}
}
