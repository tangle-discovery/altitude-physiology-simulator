"""mountain_pack.py WORK RENDER.png OUTDIR : mountain.webp under 350 KB and mountain.json (which real height sits where in the picture)"""
import sys,json,io,math,numpy as np,cv2
from PIL import Image
W,PNG,OUT=sys.argv[1:4];im=cv2.imread(PNG,-1)[:,:,:3][:,:,::-1].astype(np.float32);im/=65535. if im.max()>255 else 255.
H,Wd=im.shape[:2];u=Wd/900
lit=np.clip(im[...,0]-im[...,2]-.12,0,1)[...,None]*im*2.2 # only the warm windows glow
g=1-(1-np.clip(cv2.GaussianBlur(lit,(0,0),3.0*u)*2.6,0,1))*(1-np.clip(cv2.GaussianBlur(lit,(0,0),11*u)*3.2,0,1));im=1-(1-im)*(1-g*np.array([1.,.62,.30],np.float32))
im=np.clip(im+(np.random.default_rng(1).random(im.shape)-.5)/255.,0,1).astype(np.float32);pil=Image.fromarray((im*255+.5).astype(np.uint8))
for qq in range(88,20,-3):
    b=io.BytesIO();pil.save(b,'WEBP',quality=qq,method=6)
    if b.tell()<345000: break
open(OUT+'/mountain.webp','wb').write(b.getvalue())
# heights: project the land with the same eye as mountain_render.py, keep the nearest surface in each pixel
T=np.load(W+'/terrain.npz');z=T['z'].astype(float);x0,y1,st=float(T['x0']),float(T['y1']),float(T['step']);ex,ey=2628300.,1104600.;ez=z[int((y1-ey)/st),int((ex-x0)/st)]+22
az=math.atan2(1105400-ey,2621452-ex);up,dn=math.radians(23.5),math.radians(-37.);mid=(up+dn)/2;f=np.array([math.cos(az)*math.cos(mid),math.sin(az)*math.cos(mid),math.sin(mid)]);r=np.cross(f,[0,0,1]);r/=np.linalg.norm(r);v=np.cross(r,f);t=math.tan((up-dn)/2);asp=Wd/H
n=300;nh=int(n/asp);Zb=np.full((nh,n),1e9);A=np.full((nh,n),np.nan);h,w=z.shape;gx,gy=np.meshgrid(x0+np.arange(w)*st-ex,y1-np.arange(h)*st-ey);P=np.stack([gx,gy,z-ez],-1).reshape(-1,3);d=P@f;k=d>60;P=P[k];d=d[k];X=.5+(P@r)/d/t/asp/2;Y=.5-(P@v)/d/t/2;a=z.reshape(-1)[k];k=(X>0)&(X<1)&(Y>0)&(Y<1);X,Y,d,a=X[k],Y[k],d[k],a[k];i=(Y*nh).astype(int);j=(X*n).astype(int);o=np.argsort(-d);A[i[o],j[o]]=a[o]
top=np.array([2621452-ex,1105566-ey,4504.8-ez]);sx,sy=.5+top@r/(top@f)/t/asp/2,.5-top@v/(top@f)/t/2
rows=[(y+.5)/nh for y in range(nh)];col=[];cx=sx
for y in range(nh): x=sx+(.60-sx)*((y+.5)/nh-sy)/(1-sy);c=A[y,max(0,int(x*n)-4):int(x*n)+5];col.append((x,(y+.5)/nh,np.nanmedian(c) if np.isfinite(c).any() else np.nan))
floor=min((q for q in col if q[1]>sy and np.isfinite(q[2])),key=lambda q:q[2])[1];pts=[] # the valley floor; below it in the picture is our own slope
for alt in range(1400,4501,100):
    c=[q for q in col if sy<q[1]<=floor and np.isfinite(q[2])];q=min(c,key=lambda q:abs(q[2]-alt));pts.append([alt,round(q[0],4),round(q[1],4),round(abs(q[2]-alt))])
json.dump(dict(image='mountain.webp',width=Wd,height=H,what='the Weisshorn (4505 m) above Randa (1400 m), Switzerland, from real elevation data',summit=[round(sx,4),round(sy,4)],units='x,y in 0..1 from the top left',heights=[p[:3] for p in pts]),open(OUT+'/mountain.json','w'),separators=(',',':'))
print('mountain.webp',b.tell(),"q",qq,(Wd,H),'summit',(round(sx,3),round(sy,3)),'worst height miss m',max(p[3] for p in pts));vis=(im*255).astype(np.uint8).copy()
for alt,x,y,_ in pts: cv2.circle(vis,(int(x*Wd),int(y*H)),3,(255,200,0),-1);cv2.putText(vis,str(alt),(int(x*Wd)+8,int(y*H)+4),0,.4,(255,230,120),1)
Image.fromarray(vis).save(W+'/check.png')
