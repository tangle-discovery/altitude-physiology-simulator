"""mountain_prep.py TILES WORK : swissALTI3D + SWISSIMAGE tiles (2 m) -> one terrain mesh seen from the slope across the valley"""
import sys,glob,os,numpy as np,cv2
os.environ['OPENCV_LOG_LEVEL']='ERROR'
T,W=sys.argv[1:3];os.makedirs(W,exist_ok=True)
E0,E1,N0,N1=2617,2631,1100,1111
Z=np.full(((N1-N0)*500,(E1-E0)*500),np.nan,np.float32);C=np.zeros(Z.shape+(3,),np.uint8)
for f in glob.glob(T+'/dem/*.tif'):
    e,n=map(int,os.path.basename(f)[:-4].split('-'));a=cv2.imread(f,cv2.IMREAD_UNCHANGED);r=(N1-1-n)*500;c=(e-E0)*500
    if 0<=r<Z.shape[0] and 0<=c<Z.shape[1]: Z[r:r+500,c:c+500]=a
for f in glob.glob(T+'/img/*.tif'):
    e,n=map(int,os.path.basename(f)[:-4].split('-'));a=cv2.imread(f);r=(N1-1-n)*500;c=(e-E0)*500
    if 0<=r<Z.shape[0] and 0<=c<Z.shape[1]: C[r:r+500,c:c+500]=a
Z[Z<0]=np.nan;print('tiles cover',np.isfinite(Z).mean().round(3),'heights',np.nanmin(Z),np.nanmax(Z));i=np.unravel_index(np.nanargmax(Z),Z.shape);print('highest at E',E0*1000+i[1]*2,'N',N1*1000-i[0]*2)
np.save(W+'/z.npy',Z);cv2.imwrite(W+'/ortho.png',C)
def h(e,n): return float(Z[int((N1*1000-n)/2),int((e-E0*1000)/2)])
for n_,e,n in(('Weisshorn',2621452,1105566),('Randa',2626700,1105500),('slope across',2629300,1105000)): print(n_,h(e,n))
sm=cv2.resize(np.nan_to_num(Z,nan=1000),None,fx=.12,fy=.12,interpolation=cv2.INTER_AREA);gy,gx=np.gradient(sm,16.7);s=np.clip((gx*.5+gy*.5)/np.sqrt(1+gx**2+gy**2)+.6,0,1);o=cv2.resize(C,(sm.shape[1],sm.shape[0]),interpolation=cv2.INTER_AREA);cv2.imwrite(W+'/map.jpg',np.hstack([np.repeat((s*255).astype(np.uint8)[...,None],3,2),o]))
# ---------- the part of the land the eye sees, and its paint ----------
x0,x1,y0,y1=2618600,2628700,1102300,1108900
a=lambda A:A[int((N1*1000-y1)/2):int((N1*1000-y0)/2),int((x0-E0*1000)/2):int((x1-E0*1000)/2)]
z=a(Z);z=np.where(np.isfinite(z),z,np.nanmin(z));c=a(C).astype(np.float32)/255.;b,g,r=c[...,0],c[...,1],c[...,2];lum=.2*b+.6*g+.2*r;mx,mn=c.max(2),c.min(2);sat=(mx-mn)/np.maximum(mx,.02)
sm=lambda p,q,t:(lambda u:u*u*(3-2*u))(np.clip((t-p)/(q-p),0,1))
zb=cv2.GaussianBlur(z,(0,0),4);gy,gx=np.gradient(zb,2.);slope=np.degrees(np.arctan(np.hypot(gx,gy)));rng=np.random.default_rng(2);noi=cv2.GaussianBlur(rng.normal(size=z.shape).astype(np.float32),(0,0),14);noi/=noi.std();n2=cv2.GaussianBlur(rng.normal(size=z.shape).astype(np.float32),(0,0),3);n2/=n2.std()
old=sm(.50,.72,lum)*sm(.30,.12,sat)*sm(2350,2650,z);shade=sm(2900,3100,z)*sm(.01,.06,b-r)*sm(50,38,slope)          # glacier and old snow in the photograph, also where it lay in shadow
fresh=sm(2650,3250,z+noi*110)*sm(47,33,slope+n2*3)                                                                         # a dusting painted on ledges, by height and slope only
snow=np.clip(np.maximum(np.maximum(old,shade*.9),fresh*.92),0,1)
rock=lum*.62+.03;col=np.stack([rock*.98,rock*1.,rock*1.02],-1)*.55+c**2.2*.45*np.array([1.,.85,.8]);wood=sm(2350,2150,z)*sm(.42,.24,cv2.GaussianBlur(lum,(0,0),3));col=col*(1-.62*wood)[...,None]*(1-.25*sm(2600,1500,z))[...,None];snowc=np.array([.90,.87,.84])*(.80+.12*sm(.45,.85,lum))[...,None];alb=np.clip(col*(1-snow[...,None])+snowc*snow[...,None],0,1)
cv2.imwrite(W+'/albedo.png',(np.clip(alb,0,1)**(1/2.2)*255).astype(np.uint8))
st=2;zz=z[::st,::st];np.savez(W+'/terrain.npz',z=zz.astype(np.float32),x0=x0,x1=x1,y0=y0,y1=y1,step=2*st)
# houses of Randa, found as small grey roofs in the photograph
sx0,sx1,sy0,sy1=2626300,2626930,1104620,1105850;q=lambda A:A[int((y1-sy1)/2):int((y1-sy0)/2),int((sx0-x0)/2):int((sx1-x0)/2)]
m=((q(sat)<.16)&(q(lum)>.30)).astype(np.uint8);m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((2,2),np.uint8));n,_,s,ce=cv2.connectedComponentsWithStats(m);H=[]
for i in range(1,n):
    if 12<s[i,4]<170 and max(s[i,2],s[i,3])<20 and s[i,4]>.42*s[i,2]*s[i,3]: e_,n_=sx0+ce[i][0]*2,sy1-ce[i][1]*2;H.append((e_,n_,float(z[int((y1-n_)/2),int((e_-x0)/2)])))
print('houses',len(H));np.save(W+'/houses.npy',np.array(H));print('mesh',zz.shape)
