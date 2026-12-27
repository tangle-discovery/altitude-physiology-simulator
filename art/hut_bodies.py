"""Nine sleepers on the long bunk of a mountain hut, as numbers: bodies (MakeHuman, CC0), blankets that really fall, hair.
usage: python hut_bodies.py OUTDIR      writes hut_scene.npz and hut_layout.json for hut_render.py
Axes: x to the right of the picture, y towards the wall behind the heads, z up to the eye. Metres."""
import sys,os,json,re
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np, mh
from scipy.ndimage import map_coordinates,gaussian_filter,grey_dilation
from scipy.spatial import cKDTree as KD
OUT=sys.argv[1];rng=np.random.default_rng(11)
E=lambda c,a,f:dict(caucasian=c,asian=a,african=f)
# pose: supine | left | right (which side is down is the mirror of what we see) ; hands: 'over' lies on the blanket
S=[ # id, width of place, body, height m, skin albedo, pose
 dict(id='aiko',w=.63,m=dict(gender=0,age={'young':.72,'old':.28},eth=E(0,1,0),weight=.42),h=1.58,skin=(.62,.40,.27),pose='supine',turn=12,shirt=(.20,.24,.30),hair='long',hc=(.012,.010,.010),blanket=1,hands=dict(L='chest')),
 dict(id='bruno',w=.84,m=dict(gender=1,age={'young':.45,'old':.55},eth=E(1,0,0),weight=.98,muscle=.55),h=1.80,skin=(.66,.40,.29),pose='supine',turn=-14,shirt=(.33,.10,.07),hair='bald',hc=(.17,.13,.10),blanket=0,hands=dict(L='belly',R='side')),
 dict(id='henrik',w=.60,m=dict(gender=1,age={'young':.18,'old':.82},eth=E(1,0,0),weight=.10,muscle=.25),h=1.77,skin=(.67,.45,.35),pose='supine',turn=4,shirt=(.55,.52,.45),hair='thin',hc=(.62,.60,.56),blanket=2,hands=dict(L='belly',R='chest')),
 dict(id='ines',w=.72,m=dict(gender=0,age={'young':.9,'old':.1},eth=E(.6,.1,.3),weight=.55),h=1.66,skin=(.46,.26,.16),pose='left',turn=6,shirt=(.42,.35,.16),hair='curly',hc=(.030,.016,.010),blanket=0,hands=dict(R='belly'),pregnant=1.0,hem=-.150),
 dict(id='joao',w=.67,m=dict(gender=1,age={'young':.78,'old':.22},eth=E(.4,.05,.55),weight=.5,muscle=.68),h=1.74,skin=(.27,.145,.085),pose='supine',turn=20,shirt=(.10,.16,.15),hair='short',hc=(.012,.010,.009),blanket=1,hands=dict(R='chest'),onearm='L',beard=True,hem=-.10),
 dict(id='kofi',w=.70,m=dict(gender=1,age='young',eth=E(0,0,1),weight=.28,muscle=.62),h=1.78,skin=(.085,.043,.027),pose='supine',turn=-32,shirt=(.50,.24,.05),hair='cropped',hc=(.008,.007,.007),blanket=2,hands=dict(L='up',R='side'),hem=-.16),
 dict(id='mirela',w=.66,m=dict(gender=0,age={'young':.96,'old':.04},eth=E(1,0,0),weight=.42),h=1.65,skin=(.63,.42,.32),pose='supine',turn=22,shirt=(.16,.09,.20),hair='long',hc=(.085,.028,.012),blanket=0,hands=dict(R='belly',L='side')),
 dict(id='noor',w=.56,m=dict(gender=0,age='child',eth=E(.55,.25,.2),weight=.42),h=1.33,skin=(.40,.235,.145),pose='right',turn=-6,shirt=(.48,.40,.30),hair='bob',hc=(.014,.010,.009),blanket=1,hands=dict()),
 dict(id='wayra',w=.68,m=dict(gender=0,age={'young':.55,'old':.45},eth=E(0,.85,.15),weight=.66),h=1.54,skin=(.31,.165,.09),pose='right',turn=4,shirt=(.45,.09,.13),hair='braids',hc=(.02,.017,.016),blanket=2,hands=dict()),
]
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
_,WT=mh.rig();FQ,FTQ=mh.faces('body');USED=np.unique(FQ)
def weight(pat):
    w=np.zeros(len(mh.base()[0]))
    for b,a in WT.items():
        if a and re.search(pat,b): a=np.array(a);w[a[:,0].astype(int)]+=a[:,1]
    return np.clip(w,0,1)
wHead=weight(r'^head|jaw|tongue|oris|orbi|lev|risor|eye|special|ocul|temporal');wNeck=weight('neck');wHand=weight('finger|metacarp|wrist')
wArm={s:weight(r'(upperarm|lowerarm|wrist|finger|metacarp).*\.'+s) for s in 'LR'};wFore={s:weight(r'(lowerarm|wrist|finger|metacarp).*\.'+s) for s in 'LR'}
wChest=weight('breast|spine01|spine02|clavicle|shoulder');wLip=weight('oris');G=mh.base()[4]
def frame(d,n): d=d/np.linalg.norm(d);n=n-d*(n@d);n/=np.linalg.norm(n);return np.stack([d,n,np.cross(d,n)],1)
class Body:
    def __init__(s,p):
        w=mh.macro(**p['m'])
        if p.get('pregnant'): w['stomach/stomach-pregnant-incr']=p['pregnant'];
        V=mh.body(w)
        V0=V
        if 'onearm' in p: V=s.stump(V,p['onearm'])
        s.k=p['h']/(V[USED][:,1].max()-V[USED][:,1].min());s.V=V*s.k;s.B={b:(h*1.,t*1.,q) for b,(h,t,q) in mh.bonepts(V0*s.k).items()};s.G={}
    @staticmethod
    def stump(V,side):
        B=mh.bonepts(V);a=B['upperarm01.'+side][0];b=B['lowerarm01.'+side][0];d=(b-a);L=np.linalg.norm(d);d/=L
        i=np.where(wArm[side]>.02)[0];t=(V[i]-a)@d;tc=.52*L;R=V[i]-a-np.outer(t,d);cap=.38
        far=wFore[side][i]>.3;t=np.where(far,3*L,t);o=t>tc;u=np.clip((t[o]-tc)/(.9*L),0,1)
        rr=np.linalg.norm(R[o],axis=1)[:,None];Rn=R[o]/np.maximum(rr,1e-6)*np.minimum(rr,.50)
        V=V.copy();V[i[o]]=a+np.outer(tc+cap*np.sin(u*np.pi/2),d)+Rn*np.cos(u*np.pi/2)[:,None]*(1-.0*u[:,None]);return V
    def total(s,b): # world rotation of a bone
        q=s.B[b][2];P=s.total(q) if q else np.eye(3);return P@s.G.get(b,np.eye(3))
    def head(s,b): # posed place of a bone's head
        q=s.B[b][2]
        if q is None: return s.B[b][0]
        return s.head(q)+s.total(q)@(s.B[b][0]-s.B[q][0])
    def settotal(s,b,R): q=s.B[b][2];s.G[b]=(s.total(q) if q else np.eye(3)).T@R
    def limb(s,up,lo,end,target,pole):
        A=s.head(up);a1=s.B[lo][0]-s.B[up][0];a2=s.B[end][0]-s.B[lo][0];l1,l2=np.linalg.norm(a1),np.linalg.norm(a2)
        d=target-A;L=np.clip(np.linalg.norm(d),abs(l1-l2)+.01,l1+l2-.002);d/=np.linalg.norm(d);x=(l1*l1-l2*l2+L*L)/(2*L);h=np.sqrt(max(l1*l1-x*x,0))
        p=np.array(pole,float);p-=d*(p@d);p/=np.linalg.norm(p);e=A+d*x+p*h;R1=mh.r_between(a1,e-A);s.settotal(up,R1);R2=mh.r_between(R1@a2,A+d*L-e)@R1;s.settotal(lo,R2)
    def hand(s,side,fwd,palm):
        k=lambda b:s.B[b][0];w=k('wrist.'+side);i=k('finger2-1.'+side);p=k('finger5-1.'+side);d=(i+p)/2-w;n=np.cross(i-w,p-w)*(1 if side=='R' else -1)
        s.settotal('wrist.'+side,frame(np.array(fwd,float),np.array(palm,float))@frame(d,n).T)
        L2=s.total('lowerarm01.'+side);H=s.total('wrist.'+side) # share the twist along the forearm
        ax=L2@(s.B['wrist.'+side][0]-s.B['lowerarm01.'+side][0]);ax/=np.linalg.norm(ax);D=H@L2.T;q=np.array([D[2,1]-D[1,2],D[0,2]-D[2,0],D[1,0]-D[0,1]]);tw=2*np.degrees(np.arctan2(q@ax,1+np.trace(D)))
        s.settotal('lowerarm02.'+side,mh.rot(ax,np.clip(tw,-150,150)*.55)@L2);s.settotal('wrist.'+side,H)
    def curl(s,side,palm,deg=(16,24,18),together=.6):
        k=lambda b:s.B[b][0];H=s.total('wrist.'+side);pl=H.T@np.array(palm,float);w=k('wrist.'+side);mid=k('finger3-2.'+side)-k('finger3-1.'+side);mid/=np.linalg.norm(mid);pl=pl-mid*(pl@mid);pl/=np.linalg.norm(pl)
        for q in range(1,6):
            d=k(f'finger{q}-2.{side}')-k(f'finger{q}-1.{side}');d/=np.linalg.norm(d);dp=d-pl*(d@pl);dp/=np.linalg.norm(dp);a=np.degrees(np.arcsin(np.clip(np.cross(dp,mid)@pl,-1,1)));t=together*(.55 if q==1 else 1)
            s.G[f'finger{q}-1.{side}']=mh.rot(np.cross(d,pl),deg[0]*(.5 if q==1 else 1+.12*(q-2)))@mh.rot(pl,a*t)
            for j in(2,3): s.G[f'finger{q}-{j}.{side}']=mh.rot(np.cross(d,pl),deg[j-1]*(.5 if q==1 else 1+.12*(q-2)))
    def posed(s): return mh.pose(s.V,s.G)
PILLOW=.052
def make(p):
    b=Body(p);X=np.array([1.,0,0]);Yv=np.array([0,1.,0]);Zv=np.array([0,0,1.]);k=b.k;H=p['h']
    chestz=b.B['spine01'][0][2]
    side={'left':1,'right':-1}.get(p['pose'],0)
    rootR=mh.rot(Yv,side*-78) if side else np.eye(3)     # left: turned to face the right of the picture? see note below
    if side: rootR=mh.rot(Yv,side*76)
    b.G['root']=rootR;Rr=rootR
    t=p['turn']
    for q,f in (('neck01',.2),('neck02',.25),('neck03',.25),('head',.3)): b.G[q]=mh.rot(Yv,t*f)@mh.rot(X,(5 if not side else 2)*(1 if q!='head' else 1.4))
    sh=lambda s_:b.head('upperarm01.'+s_)
    if side:
        # knees drawn up; the lower hand goes under the cheek, the upper one rests in front or on the belly
        f=Rr@Zv;tv=b.posed()[USED];z0=np.percentile(tv[(wHead[USED]<.1)&(wHand[USED]<.1)&(wArm['L'][USED]+wArm['R'][USED]<.1)][:,2],1.5)
        for s_ in 'LR':
            up=(s_=='R')==(side>0);hp=b.head('upperleg01.'+s_)
            b.limb('upperleg01.'+s_,'lowerleg01.'+s_,'foot.'+s_,hp+f*(.10 if up else .02)*H+Yv*-(.36 if up else .40)*H,f+Zv*.1)
            a=sh(s_)
            if not up: tg=b.head('head')+f*.150*H-Yv*.012*H;tg[2]=z0+.172;b.limb('upperarm01.'+s_,'lowerarm01.'+s_,'wrist.'+s_,tg,f-Yv*.8);fw,pl=Yv*.70-f*.65,-Zv;dg=(7,12,9)
            elif p['hands'].get(s_)=='belly': tg=a+f*.128*H-Yv*.205*H-Zv*.035*H;b.limb('upperarm01.'+s_,'lowerarm01.'+s_,'wrist.'+s_,tg,Zv*.5-Yv-f*.6);fw,pl=(-Yv*.75+f*.45-Zv*.35),(-Zv*.8-f*.6);dg=(10,14,10)
            else: tg=a+f*.150*H-Yv*.035*H;tg[2]=z0+.050;b.limb('upperarm01.'+s_,'lowerarm01.'+s_,'wrist.'+s_,tg,Zv*.4-Yv);fw,pl=(Yv*.8+f*.35-Zv*.12),(-Zv-f*.2);dg=(14,22,16)
            b.hand(s_,fw,pl);b.curl(s_,pl,dg)
    else:
        for s_,sx in(('L',1),('R',-1)):
            hp=b.head('upperleg01.'+s_);b.limb('upperleg01.'+s_,'lowerleg01.'+s_,'foot.'+s_,hp+np.array([sx*.045*H,-.47*H,-.02*H]),Zv+X*sx*.35)
            a=sh(s_);m=p['hands'].get(s_,'side')
            if m=='side': tg=a+np.array([sx*.045*H,-.285*H,-.012*H]);pole=X*sx-Zv*.5;fw,pl=(-Yv+X*-.1*sx),(X*-sx-Zv*.6)
            if m=='chest': tg=np.array([sx*.030*H,a[1]-.125*H,chestz+.115*H]);pole=X*sx-Yv*.5-Zv*.4;fw,pl=(X*-sx+Yv*.35),-Zv
            if m=='belly': tg=np.array([sx*.055*H,a[1]-.215*H,chestz+.105*H]);pole=X*sx-Yv*.3-Zv*.3;fw,pl=(X*-sx-Yv*.1),-Zv
            if m=='up': tg=a+np.array([sx*.030*H,.118*H,-.005*H]);pole=X*sx-Yv*.1-Zv*.6;fw,pl=(Yv*.6+X*-sx),(Zv-Yv*.25)
            b.limb('upperarm01.'+s_,'lowerarm01.'+s_,'wrist.'+s_,tg,pole);b.hand(s_,fw,pl);b.curl(s_,pl,(9,16,12) if m in('chest','belly') else (22,30,22))
    V=b.posed();u=V[USED];tor=(wHead[USED]<.1)&(wHand[USED]<.1);z0=np.percentile(u[tor][:,2],1.2);V[:,2]-=z0+.004
    hz=V[USED][wHead[USED]>.6][:,2].min();lift=PILLOW-hz;w=np.clip(wHead+wNeck*.5,0,1);V[:,2]+=lift*w   # rest the head on its pillow
    return b,V
# ---------- a surface from above ----------
HX,HY=.005,.005;X0,X1,Y0,Y1=-3.32,3.32,-1.95,.62
nx,ny=int((X1-X0)/HX),int((Y1-Y0)/HY)
def top(V,F,H=None,dens=1.2e5):
    tri=V[F];a=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)/2;n=np.maximum(1,(a*dens*4).astype(int));i=np.repeat(np.arange(len(F)),n);r=np.sqrt(rng.random(len(i)));q=rng.random(len(i))
    P=tri[i,0]*(1-r)[:,None]+tri[i,1]*(r*(1-q))[:,None]+tri[i,2]*(r*q)[:,None];P=np.concatenate([P,V[np.unique(F)]])
    H=np.full((nx,ny),-1.) if H is None else H
    ix=((P[:,0]-X0)/HX).astype(int);iy=((P[:,1]-Y0)/HY).astype(int);k=(ix>=0)&(ix<nx)&(iy>=0)&(iy<ny);np.maximum.at(H,(ix[k],iy[k]),P[k,2]);return H
def at(H,x,y): return map_coordinates(H,[(x-X0)/HX-.5,(y-Y0)/HY-.5],order=1,mode='nearest')
def cloth(P,h,H,steps=900,thick=.006,bend=.16,fr=.35,seed=0,drag=.012,pin=None):
    """small-step position based cloth on a surface seen from above"""
    H=gaussian_filter(grey_dilation(H,5),1.2);n,m=P.shape[:2];X=P.copy();Vv=np.zeros_like(X);dt=1/420.;g=np.array([0,0,-9.8])
    con=[]
    def pairs(A,B,l,s): con.append((A,B,l,s))
    I=np.arange(n*m).reshape(n,m)
    for off,s in ((0,1.),(1,1.)):
        pairs(I[off:-1:2].ravel(),I[off+1::2].ravel(),h,s);pairs(I[:,off:-1:2].ravel(),I[:,off+1::2].ravel(),h,s)
        a=I[off:-1:2,:-1];b=I[off+1::2,1:];
        for o2 in(0,1): pairs(a[:,o2::2].ravel(),b[:,o2::2].ravel(),h*2**.5,.35)
        a=I[off:-1:2,1:];b=I[off+1::2,:-1]
        for o2 in(0,1): pairs(a[:,o2::2].ravel(),b[:,o2::2].ravel(),h*2**.5,.35)
    J=I
    for st in range(4):
        r=np.arange(n-2);r=r[(r//1)%4==st];pairs(J[r].ravel(),J[r+2].ravel(),2*h,bend);r=np.arange(m-2);r=r[r%4==st];pairs(J[:,r].ravel(),J[:,r+2].ravel(),2*h,bend)
    X=X.reshape(-1,3);Vv=Vv.reshape(-1,3);lim=.02
    for it in range(steps):
        Vv+=g*dt;Vv*=1-drag;Q=X+Vv*dt
        for A,B,l,s in con:
            d=Q[B]-Q[A];L=np.sqrt((d*d).sum(1))+1e-9;c=(.5*s*(L-l)/L)[:,None]*d
            if bend and s==bend: c=np.where((L<l)[:,None],c,0) # cloth resists folding, stretch is handled above
            Q[A]+=c;Q[B]-=c
        hz=at(H,Q[:,0],Q[:,1])+thick;k=Q[:,2]<hz
        if k.any():
            Q[k,2]=np.minimum(hz[k],Q[k,2]+.02);Q[k,:2]=X[k,:2]+(Q[k,:2]-X[k,:2])*(1-fr)
        Vv=(Q-X)/dt;sp=np.linalg.norm(Vv,axis=1);f=sp>2.5;Vv[f]*=(2.5/sp[f])[:,None];X=Q
    return X.reshape(n,m,3)
def grid_faces(n,m,base=0):
    I=np.arange(n*m).reshape(n,m)+base;q=np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,4);return q
res={};lay={}
tot=sum(p['w'] for p in S);x=-tot/2
import scipy.sparse as sp
_e=np.unique(np.sort(np.concatenate([FQ[:,[0,1]],FQ[:,[1,2]],FQ[:,[2,3]],FQ[:,[3,0]]]),1),axis=0);_e=_e[_e[:,0]!=_e[:,1]];_n=len(mh.base()[0]);ADJ=sp.coo_matrix((np.ones(2*len(_e)),(np.r_[_e[:,0],_e[:,1]],np.r_[_e[:,1],_e[:,0]])),(_n,_n)).tocsr();ADJ=sp.diags(1/np.maximum(np.asarray(ADJ.sum(1)).ravel(),1))@ADJ
def drape(V,p):
    """a loose shirt spans hollows: average the surface, keep it from sinking below the body"""
    w=(np.clip(1-wHead-wNeck*1.3-wHand-np.maximum(wArm['L'],wArm['R'])*.9,0,1)*(np.arange(_n)<_n))[:,None];q=V[FQ];nn=np.cross(q[:,2]-q[:,0],q[:,3]-q[:,1]);N=np.zeros_like(V)
    for i in range(4): np.add.at(N,FQ[:,i],nn)
    N/=np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None];Y=V.copy();k=70 if p['m']['gender']<.5 else 18
    wc=np.clip(wChest*1.3,.0,1)[:,None]
    for i_ in range(k): Y=Y+(w if i_<14 else w*wc)*(ADJ@Y-Y)*.9
    d=((V-Y)*N).sum(1);return Y+N*(np.clip(d,0,.012)*.5+.004)[:,None]*w
H0=np.zeros((nx,ny));H0[:]=0.
FT3=np.concatenate([FQ[:,[0,1,2]],FQ[:,[0,2,3]]])
H0[:,:int((-1.46-.13-Y0)/HY)]=-.46 # past the edge of the bunk the floor is lower
ALL=H0.copy();bodies=[]
for p in S:
    c=x+p['w']/2;x+=p['w'];b,V=make(p);V[USED]=drape(V,p)[USED]
    u=V[USED];core=(wHead[USED]+wNeck[USED])>.5;hd=V[USED][wHead[USED]>.6]
    dx=c-(np.median(u[~core][:,0])*.6+np.median(hd[:,0])*.4);dy=.40-hd[:,1].max()-rng.uniform(0,.035);V=V+[dx,dy,0]
    bodies.append((p,b,V,c,np.array([dx,dy,0])))
    print(p['id'],'width',np.ptp(V[USED][:,0]).round(2),'z',V[USED][:,2].min().round(3),V[USED][:,2].max().round(3),'feet y',V[USED][:,1].min().round(2),flush=True)
np.save(OUT+'/dbg.npy',0)
STEPS=int(os.environ.get('STEPS',800))
# pillows
def pillow(cx,cy,ang,w,l,hh,hd):
    n,m=56,40;U,Vv=np.meshgrid(np.linspace(-1,1,n),np.linspace(-1,1,m),indexing='ij');pinch=1-.10*(1-abs(U)**2)*abs(Vv)**6-.0;xx=U*w/2*(1-.05*(1-Vv**2)*abs(U)**8);yy=Vv*l/2*(1-.07*(1-U**2)*abs(Vv)**8)
    e=np.clip((1-abs(U)**3.2)*(1-abs(Vv)**3.2),0,1)**.55;ph=rng.uniform(0,6,6)
    wr=.004*np.sin(9*U+ph[0]+2*np.sin(3*Vv+ph[1]))*np.cos(5*Vv+ph[2])+.003*np.sin(17*Vv+4*U+ph[3])
    zt=hh*e+wr*e;a=np.radians(ang);xw=cx+xx*np.cos(a)-yy*np.sin(a);yw=cy+xx*np.sin(a)+yy*np.cos(a)
    kd=KD(hd[:,:2]);d,i=kd.query(np.c_[xw.ravel(),yw.ravel()],k=12);low=hd[i][...,2].min(1);dd=d[:,0];inn=np.maximum(0,.006-dd*0)
    press=np.where(dd<.012,low-.004,low-.004+((dd-.012)*1.25)**1.0);z=np.minimum(zt.ravel(),np.maximum(press,.012)).reshape(n,m);z=gaussian_filter(z,.7)
    T=np.stack([xw,yw,z],-1);Bt=np.stack([xw,yw,np.minimum(z*.0,z)-.002],-1);return T,Bt
for p,b,V,c,off in bodies:
    hd=V[USED][wHead[USED]>.3];hc=hd.mean(0);T,Bt=pillow(c*.5+hc[0]*.5,hc[1]+.015,rng.uniform(-4,4),min(.60,p['w']*.93),.40,.115,hd)
    n,m=T.shape[:2];q=grid_faces(n,m);res['pillow_'+p['id']]=T.reshape(-1,3);res['pillow_'+p['id']+'|q']=q;uu=np.stack(np.meshgrid(np.linspace(0,.6,n),np.linspace(0,.4,m),indexing='ij'),-1).reshape(-1,2);res['pillow_'+p['id']+'|uv']=uu
    ALL=top(T.reshape(-1,3),np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]),ALL)
# blankets, laid one after another from the left so neighbours overlap
order=list(range(len(bodies)))
BLK=ALL.copy();HID={}
for j in order:
    p,b,V,c,off=bodies[j];over=np.zeros(len(V))
    for s_ in 'LR':
        if p['hands'].get(s_) in('chest','belly','up'): over=np.maximum(over,(wArm[s_]>.35)*1.)
    f=FT3[(over[FT3].max(1)==0)];BLK=top(V,f,BLK)
    h=.0105;L=(1.54+p.get('hem',0.)*.9)*p['h']/1.7+.05;Wd=p['w']+.36;sy=b.head('spine01')[1]+off[1] # chest height
    ytop={'supine':sy+.03,'left':sy+.10,'right':sy+.10}[p['pose']]*1.;ytop+=rng.uniform(-.03,.03)+p.get('hem',0.);L=min(L,(ytop+1.485)/.93);n,m=int(Wd/h),int(L/h)
    xx=np.linspace(-Wd/2,Wd/2,n)*.885+c;yy=ytop-np.linspace(0,1,m)*L*.93;Gx,Gy=np.meshgrid(xx,yy,indexing='ij');sk=rng.uniform(-.05,.05)
    Gx=Gx+sk*(Gy-ytop);base=at(gaussian_filter(BLK,6),Gx.ravel(),Gy.ravel()).reshape(n,m)
    ph=rng.uniform(0,6,8);wob=.012*np.sin(Gx*31+ph[0]+3*np.sin(Gy*4+ph[1]))+.012*np.sin(Gy*13+ph[2]+2*np.sin(Gx*7+ph[3]))+.02*gaussian_filter(rng.normal(size=(n,m)),5)*5
    P=np.stack([Gx,Gy,base+.045+wob],-1);C=cloth(P,h,BLK,steps=STEPS,thick=.011,seed=j)
    q=grid_faces(n,m);res['blanket_'+p['id']]=C.reshape(-1,3);res['blanket_'+p['id']+'|q']=q;res['blanket_'+p['id']+'|uv']=np.stack(np.meshgrid(np.arange(n)*h,np.arange(m)*h,indexing='ij'),-1).reshape(-1,2)
    t3=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]);BLK=top(C.reshape(-1,3),t3,BLK)
    cov=top(C.reshape(-1,3),t3,np.full((nx,ny),-1.))>-.9
    from scipy.ndimage import binary_erosion,binary_closing
    cov=binary_erosion(binary_closing(cov,iterations=2),iterations=2);ix=np.clip(((V[:,0]-X0)/HX).astype(int),0,nx-1);iy=np.clip(((V[:,1]-Y0)/HY).astype(int),0,ny-1);HID[p['id']]=cov[ix,iy]&(over==0)&(V[:,2]<BLK[ix,iy]+.02)
    # the liner folded back over the hem
    hm=int(.17/h);w2=n;ys=np.linspace(.035,-.135,hm);Gy2=np.repeat((C[:,2,1])[:,None],hm,1)+ys[None];Gx2=np.repeat(C[:,2,0][:,None],hm,1);bz=at(gaussian_filter(BLK,2),Gx2.ravel(),Gy2.ravel()).reshape(w2,hm)
    P2=np.stack([Gx2*.0+c+(Gx2-c)*.96,Gy2+.012*np.sin(Gx2*17+ph[4])+.006*np.sin(Gx2*41+ph[5]),bz+.02+.008*np.sin(Gx2*33+ph[4]+Gy2*9)+.006*np.sin(Gx2*71+ph[6])],-1);C2=cloth(P2,h,BLK,steps=STEPS//3,thick=.004,seed=j+50);q2=grid_faces(w2,hm);res['liner_'+p['id']]=C2.reshape(-1,3);res['liner_'+p['id']+'|q']=q2
    res['liner_'+p['id']+'|uv']=np.stack(np.meshgrid(np.arange(w2)*h,np.arange(hm)*h,indexing='ij'),-1).reshape(-1,2);BLK=top(C2.reshape(-1,3),np.concatenate([q2[:,[0,1,2]],q2[:,[0,2,3]]]),BLK)
    # hands that lie on top come up to the wool
    for s_ in 'LR':
        if p['hands'].get(s_) in('chest','belly'):
            i=np.where((wFore[s_]>.5)&np.isin(np.arange(len(V)),USED))[0];hz=at(grey_dilation(BLK,3),V[i,0],V[i,1]);need=np.percentile(hz+.003-V[i,2],93);t_=wArm[s_];lift=max(need,-.03);V[:,2]+=lift*sm(0,1,np.clip(wFore[s_]*1.+(wArm[s_]-wFore[s_])*.45,0,1))
    print('blanket',p['id'],n,m,'z',C[...,2].min().round(3),C[...,2].max().round(3),flush=True)
# ---------- scarf over Aiko's eyes ----------
p,b,V,c,off=bodies[0];hd=V[USED][wHead[USED]>.3];eye=(b.head('eye.L')+b.head('eye.R'))/2+off if 'eye.L' in b.B else hd.mean(0)
HH=top(V,FT3,ALL.copy());h=.008;n,m=int(.34/h),int(.095/h);Gx,Gy=np.meshgrid(np.linspace(-.165,.165,n)+eye[0],np.linspace(-.045,.045,m)+eye[1]+.006,indexing='ij');bz=at(gaussian_filter(HH,3),Gx.ravel(),Gy.ravel()).reshape(n,m).max()+.01
C=cloth(np.stack([Gx,Gy+.004*np.sin(Gx*60),np.full((n,m),bz)+.004*np.sin(Gx*90+Gy*200)],-1),h*1.03,HH,steps=STEPS//2,thick=.003,bend=.25);res['scarf']=C.reshape(-1,3);res['scarf|q']=grid_faces(n,m);res['scarf|uv']=np.stack(np.meshgrid(np.arange(n)*h,np.arange(m)*h,indexing='ij'),-1).reshape(-1,2)
# ---------- skins, clothes ----------
def mid_(V,pat): w=weight(pat)*(wArm['L']+wArm['R']<.05)*np.isin(np.arange(len(V)),USED);return ((V*w[:,None]).sum(0)/w.sum()).round(4).tolist() # middle of that part of the trunk as posed
for p,b,V,c,off in bodies:
    shirt=np.clip(1-wHead-wNeck-wHand*1.0,0,1);short=p['id'] in('kofi','joao')
    if short: shirt=np.clip(shirt-np.maximum(wFore['L'],wFore['R'])*1.2,0,1)
    res['skin_'+p['id']]=V[USED];idx=-np.ones(len(V),int);idx[USED]=np.arange(len(USED));res['skin_'+p['id']+'|q']=idx[FQ[~HID[p['id']][FQ].all(1)]];res['skin_'+p['id']+'|shirt']=shirt[USED];res['skin_'+p['id']+'|lip']=wLip[USED];res['skin_'+p['id']+'|head']=wHead[USED]
    e=np.unique(mh.base()[2][np.char.startswith(G.astype(str),'helper-l-eyelashes')|np.char.startswith(G.astype(str),'helper-r-eyelashes')])
    hv=np.where(np.isin(np.arange(len(V)),USED)&(wHead>.97))[0];A_=b.V[hv];B_=V[hv];ma,mb=A_.mean(0),B_.mean(0);U_,_,Vt_=np.linalg.svd((B_-mb).T@(A_-ma));Rh=U_@np.diag([1,1,np.sign(np.linalg.det(U_@Vt_))])@Vt_;hm=lambda X:(np.atleast_2d(X)-ma)@Rh.T+mb
    for sd in 'lr':
        k_=np.char.startswith(G.astype(str),f'helper-{sd}-eyelashes');q_=mh.base()[2][k_];u_=np.unique(q_);i_=-np.ones(len(V),int);i_[u_]=np.arange(len(u_));res[f'lash{sd}_'+p['id']]=hm(b.V[u_]);res[f'lash{sd}_'+p['id']+'|q']=i_[q_]
    eyes=[hm(b.B['eye.'+t_][0])[0].round(4).tolist() for t_ in 'LR'];hd=V[USED][wHead[USED]>.6]
    lay[p['id']]=dict(x=c,w=p['w'],head=hd.mean(0).round(4).tolist(),chest=mid_(V,'breast|spine01|spine02'),belly=mid_(V,'spine04|spine05'),feet=float(V[USED][:,1].min()),pose=p['pose'],skin=p['skin'],shirt=p['shirt'],hc=p['hc'],hair=p['hair'],blanket=p['blanket'],turn=p['turn'],beard=bool(p.get('beard')),eyeL=eyes[0],eyeR=eyes[1],R=Rh.round(5).tolist())
res['ALL']=BLK.astype(np.float32);res['PIL']=ALL.astype(np.float32)
np.savez(OUT+'/hut_scene.npz',**{k:(v.astype(np.float32) if v.dtype.kind=='f' else v.astype(np.int32)) for k,v in res.items()});json.dump(lay,open(OUT+'/hut_layout.json','w'),indent=0)
print('ok')
