# Pictures in and out through ffmpeg, as numbers.
import numpy as np,subprocess,os
FF=os.environ.get('FFMPEG','ffmpeg')
def load(p,w=1672,h=941):return np.frombuffer(subprocess.run([FF,'-v','error','-i',p,'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout,np.uint8).reshape(h,w,3).astype(np.float32)
def save(p,a,*q):
    a=np.clip(a+.5,0,255).astype(np.uint8);a=a if a.ndim==3 else np.repeat(a[...,None],3,2);f='rgba' if a.shape[2]==4 else 'rgb24';subprocess.run([FF,'-y','-v','error','-f','rawvideo','-pix_fmt',f,'-s','%dx%d'%(a.shape[1],a.shape[0]),'-i','-',*q,p],input=a.tobytes(),check=True)
def at(im,x,y):
    x=np.clip(x,0,im.shape[1]-1.001);y=np.clip(y,0,im.shape[0]-1.001);i,j=x.astype(int),y.astype(int);a,b=(x-i)[...,None],(y-j)[...,None];return im[j,i]*(1-a)*(1-b)+im[j,i+1]*a*(1-b)+im[j+1,i]*(1-a)*b+im[j+1,i+1]*a*b
