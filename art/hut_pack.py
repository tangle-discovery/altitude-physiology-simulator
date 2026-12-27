"""hut_pack.py WORKDIR RENDER.png OUTDIR [width] : hut.webp under 350 KB and hut.json (where each sleeper lies, 0..1 of the picture)"""
import sys,json,io,numpy as np,cv2
from PIL import Image
W,PNG,OUT=sys.argv[1:4];RW=int(sys.argv[4]) if len(sys.argv)>4 else 1600
S=np.load(W+'/hut_scene.npz');L=json.load(open(W+'/hut_layout.json'));v=json.load(open(W+'/hut_view.json'));VW,D=v['view'],v['D']
im=cv2.imread(PNG,cv2.IMREAD_UNCHANGED)[:,:,:3];im=cv2.cvtColor(im,cv2.COLOR_BGR2RGB).astype(np.float32);im/=65535. if im.max()>255 else 255.
H=round(RW*im.shape[0]/im.shape[1])
if im.shape[1]!=RW: im=cv2.resize(im,(RW,H),interpolation=cv2.INTER_AREA if im.shape[1]>RW else cv2.INTER_CUBIC)
lum=im@np.array([.3,.6,.1],np.float32);g=(np.clip(lum-.72,0,1)/.28)[...,None]*im;u=RW/1600 # the lamp glows a little in the air of the room
im=1-(1-im)*(1-.40*cv2.GaussianBlur(g,(0,0),9*u))*(1-.55*cv2.GaussianBlur(g,(0,0),42*u)*np.array([1.,.72,.42],np.float32))
im=np.clip(im+(np.random.default_rng(1).random(im.shape)-.5)/255.,0,1) # break up banding in the dark
pil=Image.fromarray((im*255+.5).astype(np.uint8))
for q in range(90,30,-3):
    buf=io.BytesIO();pil.save(buf,'WEBP',quality=q,method=6)
    if buf.tell()<345000: break
open(OUT+'/hut.webp','wb').write(buf.getvalue())
def pr(P): k=(D-.1)/(D-P[:,2]);return np.stack([.5+(P[:,0]-VW['cx'])*k/VW['w'],.5-(P[:,1]-VW['cy'])*k/VW['h']],1)
N=1600;NH=round(N*VW['h']/VW['w']);Z=np.full((NH,N),-9.);ID=np.zeros((NH,N),np.uint8);BODY=np.zeros((NH,N),np.uint8);ids=list(L)
def splat(P,q,i,body):
    # dense samples of each face, highest one wins
    a=np.linspace(.0,1,7);u,w=np.meshgrid(a,a);u=u.ravel();w=w.ravel();c=P[q];X=(c[:,None,0]*((1-u)*(1-w))[None,:,None]+c[:,None,1]*(u*(1-w))[None,:,None]+c[:,None,2]*(u*w)[None,:,None]+c[:,None,3]*((1-u)*w)[None,:,None]).reshape(-1,3)
    p=pr(X);x=(p[:,0]*N).astype(int);y=(p[:,1]*NH).astype(int);k=(x>=0)&(x<N)&(y>=0)&(y<NH);x,y,z=x[k],y[k],X[k,2];o=np.argsort(z);x,y,z=x[o],y[o],z[o];h=z>Z[y,x]-1e-9;x,y,z=x[h],y[h],z[h];Z[y,x]=z;ID[y,x]=i;BODY[y,x]=body
for i,n in enumerate(ids,1):
    for part,b in(('pillow_',1),('skin_',2),('blanket_',2),('liner_',2)): splat(S[part+n],S[part+n+'|q'],i,b)
R=lambda x:round(float(x),4);out={}
for i,n in enumerate(ids,1):
    m=((ID==i)&(BODY==2)).astype(np.uint8);m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8));m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((5,5),np.uint8));c,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);c=max(c,key=cv2.contourArea);p=cv2.approxPolyDP(c,2.2,True)[:,0,:]
    l=L[n];x,y,w,h=cv2.boundingRect(c);g=lambda P:[R(t) for t in pr(np.array([P]))[0]];ch=np.array(l['chest']);be=np.array(l['belly'])
    Rm=np.array(l['R']);eyes=(np.array(l['eyeL'])+np.array(l['eyeR']))/2;k=np.linalg.norm(np.array(l['eyeL'])-l['eyeR'])/.064;fw=Rm[:,2]
    out[n]=dict(outline=[[R(a/N),R(b/NH)] for a,b in p],box=[R(x/N),R(y/NH),R(w/N),R(h/NH)],head=g(l['head']),mouth=g(eyes+Rm@np.array([0,-.052,.040])*k),faces=[R(fw[0]),R(-fw[1])],chest=g(ch+[0,0,.08]),belly=g(be+[0,0,.08]),chest_r=R(.15*l['w']/.66/VW['w']),lies={'supine':'on the back','left':'on one side','right':'on one side'}[l['pose']])
ex=dict(lamp=[R(t) for t in pr(np.array([[-1.12,-1.86,.05]]))[0]],moonlight=[R(t) for t in pr(np.array([[L['mirela']['x'],-.2,.2]]))[0]],wheelchair=[R(t) for t in pr(np.array([[L['mirela']['x']+.03,-1.765,.0]]))[0]])
json.dump(dict(image='hut.webp',width=RW,height=H,units='all points are x,y in 0..1 of the picture, from the top left; chest_r is a share of the width; faces is the way the breath leaves, x to the right and y down, near 0 when the face looks straight up',order=ids,sleepers=out,things=ex),open(OUT+'/hut.json','w'),separators=(',',':'))
vis=(im*255).astype(np.uint8).copy()
for n,o in out.items():
    cv2.polylines(vis,[(np.array(o['outline'])*[RW,H]).astype(np.int32)],True,(255,255,0),1);cv2.circle(vis,tuple((np.array(o['chest'])*[RW,H]).astype(int)),int(o['chest_r']*RW),(0,255,255),1);cv2.circle(vis,tuple((np.array(o['head'])*[RW,H]).astype(int)),3,(255,0,0),-1);cv2.arrowedLine(vis,tuple((np.array(o['mouth'])*[RW,H]).astype(int)),tuple((np.array(o['mouth'])*[RW,H]+np.array(o['faces'])*60).astype(int)),(255,120,255),2);cv2.circle(vis,tuple((np.array(o['belly'])*[RW,H]).astype(int)),3,(0,255,0),-1)
Image.fromarray(vis).save(W+'/hut_check.png');print('hut.webp',buf.tell(),'q',q,(RW,H),'json',sum(len(o['outline']) for o in out.values()),'points')
