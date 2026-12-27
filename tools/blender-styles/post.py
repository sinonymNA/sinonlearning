# engraving, pixel art and ink made from the renders
import os; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import cv2, numpy as np, sys, glob
from scipy import ndimage as nd
P='plates/'
def rd(p):
    if not p.endswith('.exr'): return cv2.imread(p,cv2.IMREAD_UNCHANGED)
    import bpy
    i=bpy.data.images.load(os.path.abspath(p)); i.colorspace_settings.name='Non-Color'; w,h=i.size; z=np.empty(w*h*4,np.float32); i.pixels.foreach_get(z); z=z.reshape(h,w,4)[::-1]; return np.dstack([z[...,2],z[...,1],z[...,0],z[...,3]]).copy()
def engrave():
    im=rd(P+'cut_burger.png').astype(np.float32); k=2; im=cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC); im=np.clip(im,0,255); a=im[...,3]/255; g=cv2.cvtColor(im[...,:3].astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(np.float32)/255
    m=a>.5; cl=cv2.createCLAHE(3.0,(8,8)); g=cl.apply((g*255).astype(np.uint8)).astype(np.float32)/255; lo,hi=np.percentile(g[m],[2,97]); g=np.clip((g-lo)/(hi-lo),0,1)**.8
    h,w=g.shape; y,x=np.mgrid[0:h,0:w].astype(np.float32); s=cv2.GaussianBlur(g,(0,0),14)
    # lines swell with the shade and bend with the form
    def lines(ph,per,t): 
        d=np.abs(((ph/per)%1)-.5)*2; wd=np.clip(t,0,1); return np.clip((wd-d)*per*.5+.5,0,1)
    cx=cv2.moments(m.astype(np.uint8)); X0=cx['m10']/cx['m00']
    ph1=y+ (x-X0)**2/2600*-1*(1) + s*46; ph2=x*.72+y*.72+s*30; ph3=x*.8-y*.6
    ink=lines(ph1,9.5,(1-g)*.86+.05); ink=np.maximum(ink,lines(ph2,10.5,(.52-g)*1.5)); ink=np.maximum(ink,lines(ph3,10.5,(.26-g)*1.9)); ink*=m
    e=cv2.Canny((cv2.GaussianBlur(g,(0,0),2)*255).astype(np.uint8),40,95); e=cv2.dilate(e,np.ones((2,2)))/255.; o=cv2.dilate((m*255).astype(np.uint8),np.ones((7,7)))-(m*255).astype(np.uint8); ink=np.maximum(ink,np.maximum(cv2.GaussianBlur(e.astype(np.float32),(0,0),.8)*m*.75,o/255.))
    out=np.zeros((h,w,4),np.uint8); out[...,0],out[...,1],out[...,2]=58,74,22; out[...,3]=np.clip(ink*255,0,255); paper=np.zeros_like(out); paper[...,:3]=(214,232,226); paper[...,3]=m*255; cv2.imwrite(P+'engrave.png',out); cv2.imwrite(P+'engrave_fill.png',paper)
def halft(n,per=7,ang=.5):
    im=rd(P+n+'.png').astype(np.float32); a=im[...,3]; g=cv2.cvtColor(im[...,:3].astype(np.uint8),cv2.COLOR_BGR2GRAY)/255.; m=a>128; lo,hi=np.percentile(g[m],[1,99]); g=np.clip((g-lo)/(hi-lo),0,1); h,w=g.shape; y,x=np.mgrid[0:h,0:w]; u,v=(x*np.cos(ang)-y*np.sin(ang))*2*np.pi/per,(x*np.sin(ang)+y*np.cos(ang))*2*np.pi/per
    d=(np.cos(u)+np.cos(v))/4+.5; k=np.clip((g-(1-d)*.78-.02)*5+.5,0,1)*.65+g*.35; k=np.clip(k,0,1); o=np.dstack([k*226+14,k*230+16,k*236+18,a]).astype(np.uint8); cv2.imwrite(P+n+'_half.png',o)
def sticker(n,wd=15):
    a=rd(P+n+'.png')[...,3]; d=nd.distance_transform_edt(a<128); r=np.random.default_rng(3); no=cv2.resize(r.random((36,64)).astype(np.float32),(a.shape[1],a.shape[0]),interpolation=cv2.INTER_CUBIC); m=np.clip(wd*(.6+.8*no)-d,0,1)*255; o=np.full((*a.shape,4),255,np.uint8); o[...,:3]=(238,244,247); o[...,3]=m; cv2.imwrite(P+n+'_paper.png',o)
def pixel():
    from PIL import Image
    im=np.asarray(Image.open(P+'pixel.png').convert('RGB').resize((384,216),Image.BOX)); pal=np.array([[int(c[i:i+2],16) for i in (0,2,4)] for c in '1a1426 2b2145 4a3563 6b4a86 8a63a3 5d2436 8f2f3c c4453f e6533c ff7a5c 6b3420 93502f c77a35 f0a13c ffc84a ffe48a fff6dc e8d2a8 c9a97c 3f8f3a 68c23c a5e05a 2f6fb5 4a9fe0 8fd8f0 ffffff b8b3c9 7a7490 e5b48a c98d5f 8a5636 ee7a2b'.split()],np.uint8)
    lab=lambda z:cv2.cvtColor((z.astype(np.float32)/255)[None] if z.ndim==2 else z.astype(np.float32)/255,cv2.COLOR_RGB2LAB); d=((lab(im)[:,:,None,:]-lab(pal)[0][None,None])**2).sum(3); Image.fromarray(pal[d.argmin(2)]).resize((1920,1080),Image.NEAREST).save(P+'pixel_big.png')
def ink(n):
    f=lambda k:rd(sorted(glob.glob(f'{P}comic_{n}_{k}_*.exr'))[-1]).astype(np.float32); im,no,co,ix=f('img'),f('nor')[...,:3],f('col')[...,:3],f('idx'); ix=ix[...,2] if ix.ndim==3 else ix; a=im[...,3]; k=2
    up=lambda z,i=cv2.INTER_LINEAR:cv2.resize(z,None,fx=k,fy=k,interpolation=i); no,co,a=up(no),up(co),up(a); ix=up(np.round(ix),cv2.INTER_NEAREST); L=up(im[...,:3].mean(2))/(co.mean(2)+1e-4)
    e=np.zeros(a.shape,np.float32)
    for dx,dy in ((1,0),(0,1),(2,2),(-2,2)): e=np.maximum(e,(np.roll(ix,(dy,dx),(0,1))!=ix).astype(np.float32)); e=np.maximum(e,(np.abs(np.roll(no,(dy,dx),(0,1))-no).sum(2)>.62)*.9)
    e=cv2.dilate(e.astype(np.float32),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5))); e=np.maximum(e,(cv2.dilate(a,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17)))-(a>.5))*(a<.5)); e=cv2.GaussianBlur(e,(0,0),1.1)
    h,w=a.shape; y,x=np.mgrid[0:h,0:w]; L=cv2.GaussianBlur(L,(0,0),2); p=11; u,v=(x+y)*.7071*2*np.pi/p,(x-y)*.7071*2*np.pi/p; dot=(np.cos(u)+np.cos(v))/4+.5; lo,hi=np.percentile(L[a>.5],[5,95]); t=np.clip((L-lo)/(hi-lo),0,1); sh=np.clip(((.55-t)*1.7-(1-dot))*6+.5,0,1); dk=(t<.10)*1.
    c=np.clip(co/np.maximum(a[...,None],1e-3),0,1)**(1/2.2)*255; c=c*(1-.36*np.maximum(sh,dk)[...,None])*np.array([1,1,1]); c=c*(1-np.clip(e,0,1)[...,None])+np.array([34,18,18])*np.clip(e,0,1)[...,None]
    al=np.clip(np.maximum(a,e),0,1); cv2.imwrite(P+f'ink_{n}.png',np.dstack([c,al*255]).astype(np.uint8))
for f in sys.argv[1:]: eval(f)
