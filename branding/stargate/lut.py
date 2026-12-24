import bpy,os,numpy as np
# scene light to screen colour, 32 steps a side, from 2^-10 to 2^5
n=32;e=2.**(np.linspace(-10,5,n));e[0]=0;b,g,r=np.meshgrid(e,e,e,indexing='ij');a=np.ones((n,n*n,4),np.float32);a[...,0]=r.transpose(1,0,2).reshape(n,n*n);a[...,1]=g.transpose(1,0,2).reshape(n,n*n);a[...,2]=b.transpose(1,0,2).reshape(n,n*n)
S=bpy.context.scene;S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGB'
im=bpy.data.images.new('s',n*n,n,float_buffer=True);im.colorspace_settings.name='Linear Rec.709';im.pixels.foreach_set(a[::-1].ravel());im.update();os.makedirs('app',exist_ok=True);im.save_render(os.path.abspath('app/lut.png'),scene=S)
