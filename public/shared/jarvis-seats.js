// Where JARVIS stands and where he holds the films, for the scene that draws them and for the page that lets them be pressed.
// One unit is about the height of his head to his chin; the eye is EYE units before him and sees FOV from top to bottom.
export const EYE=5.2,FOV=38*Math.PI/180,HALF=Math.tan(FOV/2),FLOOR=-1.02;
/** `flip` is 1 where the text begins on the left and -1 where it begins on the right; `shape` is width / height of the picture. */
export function stand({place,films=0,focus=-1,shape,flip}){
  const W=shape*HALF*EYE;
  if(place==='hall'){
    if(shape<1.05)return films?{x:0,y:1.02,z:-.3,r:.40}:{x:0,y:.35,z:0,r:Math.min(.8,W*.62)};
    return !films?{x:0,y:.34,z:0,r:.84}:focus>=0?{x:-flip*Math.min(3.2,W)*.64,y:.38,z:-.5,r:Math.min(.70,W*.27)}:{x:0,y:.36,z:-.3,r:.66};
  }
  if(shape<1.05)return {x:0,y:.75,z:-.4,r:Math.min(.6,W*.5)};
  if(place==='home'||place==='film')return {x:flip*W*.735,y:.24,z:-.25,r:Math.min(.66,W*.23)};
  if(place==='match')return {x:flip*W*.78,y:.27,z:-.25,r:Math.min(.68,W*.23)};
  if(place==='section')return {x:flip*W*.76,y:.36,z:-.25,r:.60};
  return {x:flip*W*.62,y:.32,z:0,r:.66};
}
/** The place of film `i` of `n`. `dim` is how far it steps back from the light. */
export function seat({place,n,i,focus=-1,shape,flip,diving=false}){
  const W=Math.min(3.4,shape*HALF*EYE);
  if(diving&&(i===focus||n===1))return {x:0,y:0,z:EYE-1.02,h:Math.max(1.55,shape*1.1),yaw:0,dim:0};
  if(place!=='hall'){
    if(shape<1.05)return {x:0,y:-.15,z:-.2,h:.01,yaw:0,dim:1};
    return place==='match'?{x:flip*W*.335,y:.25,z:.15,h:W<2.6?1.3:1.6,yaw:flip*.12,dim:0}:place==='section'?{x:flip*W*.375,y:.33,z:.15,h:1.24,yaw:flip*.12,dim:0}:{x:flip*W*(W<2.95?.33:.285),y:.16,z:.35,h:W<2.95?Math.max(1,1.55-(2.95-W)*.85):1.55,yaw:flip*.13,dim:0};
  }
  if(shape<1.05){const cols=n>4?3:2,w=Math.min(.62,W*1.8/cols),row=Math.floor(i/cols);return i===focus?{x:0,y:-.05,z:.9,h:1.15,yaw:0,dim:0}:{x:(i%cols-(cols-1)/2)*w*1.06,y:.15-row*w*1.55,z:0,h:w*1.4,yaw:0,dim:focus>=0?.85:0};}
  if(focus>=0){
    if(i===focus)return {x:-.10*flip,y:.38,z:.85,h:1.6,yaw:.07*flip,dim:0};
    const all=n-1,q=i<focus?i:i-1,rows=all>5?2:1,cols=Math.max(4,Math.ceil(all/rows)),step=Math.min(.32,(W*.94-.86)/cols);return {x:flip*(.93+(q%cols)*step),y:rows>1?-.03-Math.floor(q/cols)*step*1.42:-.17,z:.10,h:step*1.36,yaw:-.12*flip,dim:.45};
  }
  // They stand on both sides of him, the first ones nearest.
  const side=(i%2?1:-1)*flip,all=Math.ceil(n/2),rows=all>3?2:1,cols=Math.ceil(all/rows),k=i>>1,col=Math.floor(k/rows),row=k%rows,first=.76+.22,h=Math.min(rows>1?.80:1.02,(W-first)/cols*1.36),step=h*.735;
  return {x:side*(first+(rows>1?-.06:0)+col*step),y:rows>1?.36+(row?-.5:.5)*h*1.07:.33,z:-.05+col*col*.05,h,yaw:-side*(.16+.13*col),dim:0};
}
/** The middle and the size, in dots of a picture that is w wide and h high. */
export function onScreen({x,y,z,h:tall},ratio,w,h){const k=h/2/HALF/(EYE-z);return {x:w/2+x*k,y:h/2-y*k,w:tall*ratio*k,h:tall*k};}
