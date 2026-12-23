// Makes public/azure-space.css: the gold rules of azure-royal.css with their fixed colours and round corners turned into
// light on glass, followed by the hand-written part in scripts/space-theme.css. Run it after either of them has changed.
import {readFileSync,writeFileSync} from 'node:fs';import {fileURLToPath} from 'node:url';
const at=p=>fileURLToPath(new URL('../'+p,import.meta.url)),read=p=>readFileSync(at(p),'utf8').replace(/\r/g,'');
const WORLD='html[data-world=grid]';
export function cool(r,g,b){
  const max=Math.max(r,g,b),min=Math.min(r,g,b),l=(max+min)/510,d=(max-min)/255;if(!d)return null;
  const h=max===r?60*(((g-b)/(max-min))%6):max===g?60*((b-r)/(max-min)+2):60*((r-g)/(max-min)+4);if(h<18||h>62)return null;
  const s=Math.min(1,l<.12?.7:l>.9?1:(d/(1-Math.abs(2*l-1)))*1.25),c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(((191/60)%2)-1)),m=l-c/2;
  return [0,x,c].map(v=>Math.round((v+m)*255));
}
const hex=v=>v.toString(16).padStart(2,'0');
export function recolour(value){
  return value.replace(/#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})\b/gi,(all,h)=>{const f=h.length===3?[...h].map(c=>c+c).join(''):h,c=cool(...[0,2,4].map(i=>parseInt(f.slice(i,i+2),16)));return c?'#'+c.map(hex).join('')+f.slice(6):all;})
    .replace(/rgba\((\d+),\s*(\d+),\s*(\d+),/g,(all,...v)=>{const c=cool(...v.slice(0,3).map(Number));return c?`rgba(${c.join(',')},`:all;});
}
const ROUND=/orb|knob|switch|avatar|spinner|spin|loading|dot|scrub|range|thumb|progress|person-face|core|ring/i;
function parse(css){
  const out=[];let i=0;
  for(;;){const open=css.indexOf('{',i);if(open<0)return out;const head=css.slice(i,open).trim();let depth=1,j=open+1;while(depth&&j<css.length){if(css[j]==='{')depth++;else if(css[j]==='}')depth--;j++;}out.push({head,body:css.slice(open+1,j-1)});i=j;}
}
function commas(s){const out=[];let depth=0,from=0;for(let i=0;i<s.length;i++){if('([]'.includes(s[i])&&s[i]!==']')depth++;else if(s[i]===')'||s[i]===']')depth--;else if(s[i]===','&&!depth){out.push(s.slice(from,i));from=i+1;}}out.push(s.slice(from));return out.map(x=>x.trim());}
function parts(body){const out=[];let depth=0,from=0;for(let i=0;i<=body.length;i++){if(body[i]==='(')depth++;else if(body[i]===')')depth--;else if((body[i]===';'||i===body.length)&&!depth){const d=body.slice(from,i).trim(),k=d.indexOf(':');if(k>0)out.push([d.slice(0,k).trim(),d.slice(k+1).trim()]);from=i+1;}}return out;}
function move(sel){
  if(/data-theme=["']?light/.test(sel))return null;
  if(/^html\[data-theme(?:=["']?midnight["']?)?\]/.test(sel))return sel.replace(/^html\[data-theme[^\]]*\]/,WORLD);
  if(/^(?::root)+(?:\[data-theme[^\]]*\])/.test(sel))return ':root'+sel.replace(/\[data-theme[^\]]*\]/,'[data-world=grid]').replace(/^:root/,'');
  if(/^html(?=[\s.[:])/.test(sel))return sel.replace(/^html/,'html:where([data-world=grid])');
  return ':where('+WORLD+') '+sel;
}
export function derive(css){
  const walk=rules=>rules.map(({head,body})=>{
    if(/^@media|^@supports/.test(head)){const inner=walk(parse(body));return inner?head+'{'+inner+'}\n':'';}
    if(head.startsWith('@'))return '';
    const kept=[];
    for(const [k,v] of parts(body)){
      if(k.startsWith('--')&&/^:root/.test(head))continue;
      if(/radius$/.test(k)&&!ROUND.test(head)&&!/%/.test(v)&&/(?:[5-9]|\d\d+)px/.test(v)){kept.push(k+':'+(/var\(/.test(v)?'3px':v.replace(/min\([^)]*\([^)]*\)[^)]*\)\)?|\d+px/g,n=>parseInt(n)<5?n:'3px'))+(/!important/.test(v)&&/var\(/.test(v)?' !important':''));continue;}
      const next=recolour(v);if(next!==v)kept.push(k+':'+next);
    }
    if(!kept.length)return '';const sel=commas(head).map(move).filter(Boolean);return sel.length?sel.join(',')+'{'+kept.join(';')+'}\n':'';
  }).join('');
  return walk(parse(css.replace(/\/\*[\s\S]*?\*\//g,'')));
}
export const build=()=>'/* Made by scripts/make-space-theme.mjs. Change scripts/space-theme.css or azure-royal.css, then run it again. */\n'+derive(read('public/azure-royal.css'))+read('scripts/space-theme.css');
if(process.argv[1]===fileURLToPath(import.meta.url)){writeFileSync(at('public/azure-space.css'),build());console.log('public/azure-space.css',build().length);}
