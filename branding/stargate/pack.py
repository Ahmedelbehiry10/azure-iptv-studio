# Turns the drawn lights into the small pictures the app loads. blender -b -P pack.py -- name=.. ; writes app/<name>/ and a preview
import bpy,sys,os,json,math,glob
import numpy as np
A=dict(a.split('=') for a in sys.argv[sys.argv.index('--')+1:]);HERE=os.path.dirname(os.path.abspath(__file__));N=A['name'];I=os.path.join(HERE,'pl',N);O=os.path.join(HERE,'app',N);os.makedirs(O,exist_ok=True)
S=bpy.context.scene;S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
def load(p):
    im=bpy.data.images.load(p,check_existing=False);w,h=im.size;c=im.channels;a=np.empty(w*h*c,np.float32);im.pixels.foreach_get(a);bpy.data.images.remove(im);return a.reshape(h,w,c)[::-1]
def save(a,p,q=88,alpha=False,size=None):
    h,w=a.shape[:2];im=bpy.data.images.new('o',w,h,alpha=alpha,float_buffer=False);im.alpha_mode='CHANNEL_PACKED';im.colorspace_settings.name='Non-Color';b=np.ones((h,w,4),np.float32);b[...,:a.shape[2]]=a;im.pixels.foreach_set(b[::-1].ravel());im.update()
    im.file_format='PNG' if p.endswith('.png') else 'WEBP';im.save(filepath=p,quality=q);bpy.data.images.remove(im)
def show(lin,p,ev=0):
    h,w=lin.shape[:2];im=bpy.data.images.new('s',w,h,float_buffer=True);im.colorspace_settings.name='Linear Rec.709';b=np.ones((h,w,4),np.float32);b[...,:3]=lin;im.pixels.foreach_set(b[::-1].ravel());im.update();S.view_settings.exposure=ev;S.render.image_settings.file_format='PNG' if p.endswith('png') else 'JPEG';S.render.image_settings.color_mode='RGB';S.render.image_settings.color_depth='8';S.render.image_settings.compression=100;im.save_render(p,scene=S);bpy.data.images.remove(im)
enc=lambda x,s:np.clip(np.maximum(x[...,:3],0)/s,0,1)**(1/2.2)
f=lambda n:os.path.join(I,n+'_0001.exr');info=json.load(open(os.path.join(I,'info.json')));sc={}
if N=='lut':pass
L={k:load(f('main_'+k))[...,:3] for k in ('day','fire','gate','gems')};H,Wd=L['day'].shape[:2]
if 'preview' in A:
    g=np.array([.20,.58,1.]);k=float(A['preview']);show(L['day']+L['fire']+L['gate']*g*k*2.2+L['gems']*np.array([1,1,1])*1.5,os.path.join(HERE,'pl',N+'.jpg'));raise SystemExit
for k,v in L.items():
    s=float(max(.02,np.percentile(v,99.97)*1.05));sc[k]=round(s,4);save(enc(v,s),os.path.join(O,k+'.webp'),int(A.get('q','100')))
m=load(f('mask_all'));z=load(f('main_z'))[...,0];zf=float(np.median(z[(m[...,0]>.9)]));d=np.clip(.5+.5*(1-z/zf)*.9,0,1) if False else np.clip(.35*zf/np.maximum(z,.1),0,1)
save(np.dstack([m[...,0],m[...,1],d]),os.path.join(O,'mask.webp'),100)
# the ring unrolled, so that it can turn
a=np.linspace(0,2*math.pi,int(A.get('ring','2048')),endpoint=False);RR=int(A.get('rows','96'));r=np.linspace(2.655,2.985,RR);M=np.array(info['ring']).reshape(3,3);x=np.sin(a)[None]*r[:,None];y=np.cos(a)[None]*r[:,None];p=M@np.stack([x.ravel(),y.ravel(),np.ones(x.size)]);u=p[0]/p[2]*Wd-.5;v=p[1]/p[2]*H-.5
def samp(t):
    uu=np.clip(u,0,Wd-1.001);vv=np.clip(v,0,H-1.001);i=uu.astype(int);j=vv.astype(int);fx=(uu-i)[:,None];fy=(vv-j)[:,None];return ((t[j,i]*(1-fx)+t[j,i+1]*fx)*(1-fy)+(t[j+1,i]*(1-fx)+t[j+1,i+1]*fx)*fy).reshape(RR,-1,3)
rows=[];soft=[];na=len(a);gk=np.exp(-.5*(np.minimum(np.arange(na),na-np.arange(na))/(na/39*.8))**2);gk=np.fft.rfft(gk/gk.sum())
for k in ('day','fire','gate','marks'):
    q=samp(load(f('ring_'+k))[...,:3]);s=float(max(.02,np.percentile(q,99.9)*1.05));sc['r'+k]=round(s,4);rows.append(enc(q,s));b_=np.maximum(np.fft.irfft(np.fft.rfft(q.mean(0),axis=0)*gk[:,None],na,axis=0),0);soft.append(np.repeat(enc(b_[None],s),RR//4,0))
save(np.vstack(rows+soft),os.path.join(O,'ring.webp'),100)
if os.path.exists(f('shut_day')):
    v=load(f('shut_day'))[...,:3]+load(f('shut_fire'))[...,:3];s=float(np.percentile(v,99.97)*1.05);sc['shut']=round(s,4);save(enc(v,s),os.path.join(O,'shut.webp'),100)
b=sorted(glob.glob(os.path.join(I,'burst_*.exr')))
if b:
    s=sc['burst']=2.5;info['burst']=len(b)
    for i,p in enumerate(b):t=load(p);save(np.dstack([enc(t,s),np.clip(t[...,3:4],0,1)]),os.path.join(O,'b%02d.webp'%i),90,True)
info['scale']=sc;info['size']=[Wd,H];json.dump(info,open(os.path.join(O,'info.json'),'w'));print('SC',sc)
