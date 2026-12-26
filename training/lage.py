"""Stabile Liegepositionen eines Teils aus seiner konvexen Hülle."""
import numpy as np
from scipy.spatial import ConvexHull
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
def schnell(T,r):
    """Eine zufällige, plausible Lage für zusammengesetzte Dinge: grosse Hüllflächen nahe am Schwerpunkt liegen eher unten."""
    P=T.reshape(-1,3);P=P[r.integers(len(P),size=3000)] if len(P)>3000 else P;P=P[np.unique(np.concatenate([(P@D_.T).argmax(0),r.integers(len(P),size=300)]))].astype('f8')
    try:h=ConvexHull(P)
    except Exception:return np.eye(3)
    q=P[h.simplices];a=np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1)/2;n=h.equations[:,:3];d=-(n@P[h.vertices].mean(0)+h.equations[:,3]);_,g=np.unique(n.round(1),axis=0,return_inverse=True);g=g.ravel();w=np.bincount(g,a)[g]*a/np.maximum(d,1)**3;return frame(-n[r.choice(len(w),p=w/w.sum())])
D_=np.random.default_rng(0).normal(size=(160,3))
