import numpy as np,ctypes,pickle,sys,time,json
from multiprocessing import Pool
from scipy.spatial import ConvexHull
from scipy.ndimage import gaussian_filter
L=ctypes.CDLL('./ix/r.so');fp=np.ctypeslib.ndpointer('f4',flags='C');L.raster.argtypes=[fp,ctypes.c_int,ctypes.c_int]+[ctypes.c_float]*3+[fp]*3
parts=pickle.load(open('data/p.pkl','rb'));N=256;yy,xx=np.mgrid[:N,:N]
RB=np.r_[np.arange(0,17),np.geomspace(18,170,16)];MB=np.linspace(0,3,33);A=48;O=17
def frame(n):
    n=n/np.linalg.norm(n);a=np.array([1,0,0]) if abs(n[0])<.9 else np.array([0,1,0]);u=np.cross(n,a);u/=np.linalg.norm(u);return np.stack([u,np.cross(n,u),n])
def poses(T):
    P=np.unique(T.reshape(-1,3).round(2),axis=0)
    try:h=ConvexHull(P)
    except Exception:return[(np.eye(3)[[0,2,1]]*[[1],[-1],[1]],1.)]
    c=P[h.vertices].mean(0);fc={}
    # Schwerpunkt des Hüllkörpers
    vol=0;cm=0
    for s in h.simplices:
        q=P[s]-c;v=abs(np.linalg.det(q))/6;vol+=v;cm=cm+v*q.sum(0)/4
    c=c+cm/max(vol,1e-9);D={}
    for s,e in zip(h.simplices,h.equations):
        k=tuple(e[:3].round(2));q=P[s];ar=np.linalg.norm(np.cross(q[1]-q[0],q[2]-q[0]))/2;D.setdefault(k,[0,e,[]]);D[k][0]+=ar;D[k][2]+=list(s)
    out=[]
    for k,(ar,e,vs) in D.items():
        d=-(e[:3]@c+e[3])
        if d<=0:continue
        F=frame(-e[:3]);q=np.unique(P[vs]@F[:2].T,axis=0);p=F[:2]@c
        try:
            if (ConvexHull(q).equations@np.r_[p,1]).max()>-.05:continue
        except Exception:continue
        out.append((F,ar/d**2))
    out.sort(key=lambda t:-t[1]);out=out[:6] or [(np.eye(3)[[0,2,1]]*[[1],[-1],[1]],1.)];s=sum(w for _,w in out);out=[(F,w/s) for F,w in out if w/s>.03];s=sum(w for _,w in out);return[(F,w/s) for F,w in out]
def desc(T,rng=None):
    q=T.reshape(-1,3);lo,hi=q.min(0),q.max(0);ext=np.hypot(*(hi-lo)[:2]);px=max(.25,ext*1.04/N);c=(lo+hi)/2
    D,X,Y=(np.empty((N,N),'f4') for _ in range(3));L.raster(np.ascontiguousarray(T,'f4'),len(T),N,px,c[0],c[1],D,X,Y)
    S=(D>-1e8);z=np.where(S,D,lo[2]);E=np.zeros((N,N),'f4')
    for ax in(0,1):
        e=(np.abs(np.diff(z,axis=ax))>.35+px)|(np.hypot(np.diff(X,axis=ax),np.diff(Y,axis=ax))>.35)
        E[:-1]+=e if ax==0 else 0
        if ax==1:E[:,:-1]+=e
    E=np.minimum(E,1)
    if rng is not None:  # Bildfehler: fehlende Kanten, falsche Kanten
        g=gaussian_filter(rng.standard_normal((N,N)),6);E=E*(g>np.quantile(g,.2));E=np.maximum(E,(rng.random((N,N))<.01)*S)
    E=gaussian_filter(E,1.2);ar=S.sum()
    if ar<4:return None
    cx,cy=(xx*S).sum()/ar,(yy*S).sum()/ar;r=np.hypot(xx-cx,yy-cy)*px;a=((np.arctan2(yy-cy,xx-cx)/(2*np.pi))%1*A).astype(int)%A
    res=[]
    for R,B in((r,RB),(r/np.sqrt(ar*px*px),MB)):
        b=np.clip(np.searchsorted(B,R,'right')-1,0,31);k=(b*A+a).ravel();n=np.bincount(k,minlength=32*A)
        for ch,w in((S.astype('f4'),1),(E,2.)):
            m=np.bincount(k,weights=ch.ravel(),minlength=32*A)/np.maximum(n,1);cnt=np.bincount(b.ravel(),minlength=32)*(px*px if B is RB else px*px/(ar*px*px))
            m=m.reshape(32,A)
            res.append((np.fft.rfft(m,axis=1)[:,:O]*np.sqrt(np.sqrt(cnt+1e-9))[:,None]*w/A).astype('c8'))
    return np.stack(res),float(hi[2]-lo[2])
def rotz(t):c,s=np.cos(t),np.sin(t);return np.array([[c,-s,0],[s,c,0],[0,0,1]])
def tilt(t,p):
    a=np.array([np.cos(p),np.sin(p),0]);K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]);return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def job(i):
    T=parts[i][3].astype('f8');ps=poses(T);I=[]
    for F,w in ps:
        d=desc(T@F.T)
        if d:I.append((d[0],d[1],w))
    rng=np.random.default_rng(i);F=ps[rng.choice(len(ps),p=[w for _,w in ps])][0];Q=T@F.T
    ht=np.ptp(Q[...,2]);s=1+rng.normal(0,.015);V=Q@(tilt(abs(rng.normal(0,np.radians(5))),rng.random()*6.28)@rotz(rng.random()*6.28)).T*s
    d=desc(V,rng);return I,(d[0],ht+rng.normal(0,.7))
if __name__=='__main__':
    n=int(sys.argv[1]) if len(sys.argv)>1 else len(parts);t=time.time()
    with Pool(4) as p:R=p.map(job,range(n),chunksize=20)
    ID=np.concatenate([[i]*len(I) for i,(I,_) in enumerate(R)]);X=np.stack([d for I,_ in R for d,_,_ in I]);H=np.array([h for I,_ in R for _,h,_ in I]);Q=np.stack([q[0] for _,q in R]);QH=np.array([q[1] for _,q in R])
    np.savez('data/ix.npz',ID=ID,X=X,H=H,Q=Q,QH=QH);print(n,X.shape,X.nbytes/1e6,'MB',time.time()-t)
