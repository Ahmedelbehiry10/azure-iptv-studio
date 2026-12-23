// What is being said and how far it has been heard, so that the screen follows the voice and not the network.

/** Sound and its words arrive apart and early. Gives how many letters have been heard after so many seconds of it. */
export function speechScript(pace=14){
  const parts=[];let open=null,shown=0;
  const part=()=>open||(parts.push(open={text:'',secs:0}),open);
  return {
    get text(){return parts.map(p=>p.text).join('');},get secs(){return parts.reduce((n,p)=>n+p.secs,0);},get pace(){return pace;},
    words(w){part().text+=w;},sound(secs){part().secs+=secs;},
    /** A sentence whose sound is complete. */
    piece(text,secs){parts.push({text,secs});open=null;},
    /** Nothing more belongs to this part: its real speed is known now, and kept for the next one. */
    end(){if(open&&open.secs>1.5&&open.text.length>15)pace=Math.max(8,Math.min(24,.5*pace+.5*open.text.length/open.secs));open=null;return pace;},
    at(played){
      let left=played,n=0;
      for(const p of parts){
        if(p===open){n+=Math.min(p.text.length,Math.max(0,left)*pace);break;}
        if(left<p.secs-.02){n+=p.text.length*Math.max(0,left)/p.secs;break;}
        n+=p.text.length;left-=p.secs;
      }
      return shown=Math.max(shown,Math.round(n));
    }
  };
}

/** Finds a person's voice in 100 ms frames while the assistant itself is speaking: maybe (0.4 s of it), sure (some 0.7 s, with the gaps of speech), over. */
export function bargeIn(){
  let floor=.004,score=0,quiet=0,on=false,told=false;
  return {reset(){score=quiet=0;on=told=false;},push(level){
    const loud=level>Math.max(.012,floor*(on?2.5:3.5));floor+=(level-floor)*(loud?.02:.12);
    score=loud?score+1:Math.max(0,score-(on?.3:1));quiet=loud?0:quiet+1;
    if(!on){if(score<4)return '';on=true;return 'maybe';}
    if(!told&&score>=7){told=true;return 'sure';}
    if(quiet>=7){score=0;on=told=false;return 'over';}
    return '';
  }};
}

const plain=v=>String(v||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');
const isArabic=v=>/[\u0621-\u064a]/.test(v);
const ARABIC={ب:'b',پ:'b',ت:'t',ط:'t',د:'t',ض:'t',ث:'t',ذ:'t',س:'s',ص:'s',ز:'s',ظ:'s',ش:'j',چ:'j',ج:'k',گ:'k',غ:'k',ق:'k',ك:'k',خ:'k',ف:'f',ڤ:'f',ل:'l',م:'m',ن:'n',ر:'r'};
/** The consonants of a word as they sound, the same for "Inception" and "انسبشن". */
function sound(word){
  if(isArabic(word))return (/^[اعيو]/.test(word)?'a':'')+[...word.replace(/(.)\1+/g,'$1')].map(c=>ARABIC[c]||(/\d/.test(c)?c:'')).join('');
  const w=word.replace(/^kn/,'n').replace(/^wr/,'r').replace(/ght/g,'t').replace(/gh/g,'').replace(/ph/g,'f').replace(/[ts]ion/g,'jn').replace(/sch|sh|ch|tch/g,'!').replace(/th/g,'t').replace(/kh/g,'k').replace(/ck/g,'k').replace(/c(?=[eiy])/g,'s').replace(/x/g,'ks').replace(/(.)\1+/g,'$1');
  return (/^[aeiouyw]/.test(w)?'a':'')+[...w].map(c=>c==='!'?'j':({b:'b',p:'b',t:'t',d:'t',s:'s',z:'s',c:'k',k:'k',q:'k',g:'k',j:w.includes('jn')&&word.includes('ion')?'j':'k',f:'f',v:'f',l:'l',m:'m',n:'n',r:'r'})[c]||(/\d/.test(c)?c:'')).join('');
}
const ARTICLE=/^(?:the|a|an|ذا|ذي|زا|دا)$/;
const tokens=v=>[...plain(v).matchAll(/[\p{L}\p{N}]+/gu)].map(m=>m[0]);
function near(a,b){
  if(a===b)return true;if(a[0]!==b[0]||Math.min(a.length,b.length)<6||Math.abs(a.length-b.length)>1)return false;
  let i=0;while(i<a.length&&a[i]===b[i])i++;return a.slice(i+1)===b.slice(i+1)||a.slice(i+1)===b.slice(i)||a.slice(i)===b.slice(i+1);
}
/** Where a sentence names titles, in the alphabet of the title or as it sounds in the other one: [{ref, at, end}]. */
export function spots(sentence,titles){
  const said=[...String(sentence||'').matchAll(/\p{Script=Arabic}[\p{Script=Arabic}\p{M}]*|(?:(?!\p{Script=Arabic})[\p{L}\p{N}\p{M}])+/gu)].map(m=>({w:plain(m[0]).replace(/[^\p{L}\p{N}]/gu,''),at:m.index,end:m.index+m[0].length})).filter(x=>x.w),hits=[];
  const spoken=said.map(x=>({ar:isArabic(x.w),s:ARTICLE.test(x.w)?'':sound(x.w)}));
  const names=titles.map(({ref,name})=>{const clean=String(name||'').replace(/\[[^\]]*\]|\((?:19|20)\d\d\)/g,' '),short=/^(.{4,}?)\s*(?::| - )/.exec(clean)?.[1];return {ref,ways:[tokens(clean),...(short?[tokens(short)]:[])]};});
  const shorts=new Map();for(const n of names)if(n.ways[1])shorts.set(n.ways[1].join(' '),(shorts.get(n.ways[1].join(' '))||0)+1);
  const add=(ref,i,n,size)=>hits.push({ref,at:said[i].at,end:said[i+n-1].end,size});
  for(const {ref,ways} of names)ways.forEach((way,k)=>{
    if(!way.length||way.join(' ').length<3||k&&shorts.get(way.join(' '))>1)return;
    for(let i=0;i+way.length<=said.length;i++)if(way.every((w,j)=>said[i+j].w===w||!j&&isArabic(w)&&['و','ل','ب'].some(c=>said[i].w===c+w)))add(ref,i,way.length,way.join(' ').length);
    const mine=way.filter(w=>!ARTICLE.test(w)),ar=isArabic(way.join('')),want=mine.map(sound).join('');if(want.replace(/\d/g,'').length<4)return;
    for(let i=0;i<said.length;i++){
      if(spoken[i].ar===ar||!spoken[i].s)continue;let got='';
      for(let n=1;n<=mine.length+2&&i+n<=said.length&&got.length<=want.length+1;n++){got+=spoken[i+n-1].s;if(n>=mine.length-1&&spoken[i+n-1].s&&near(got,want)){add(ref,i,n,want.length);break;}
        if(n===1&&mine.length===1&&/^(?:[وبل]|ال)/.test(said[i].w)&&said[i].w.length>4&&near(sound(said[i].w.replace(/^[وبل]?(?:ال)?/,'')),want)){add(ref,i,1,want.length);break;}}
    }
  });
  hits.sort((a,b)=>a.at-b.at||b.size-a.size);const out=[];let end=-1;for(const {ref,at,end:to} of hits){if(at<end)continue;end=to;out.push({ref,at,end:to});}
  return out;
}
