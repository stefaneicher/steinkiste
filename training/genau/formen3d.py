# 3D-Dateien fuer den Betrachter: Dreiecke, LDraw-Kanten, Liegepositionen. Klein und gzip-gepackt.
import sys,os,gzip,json,pickle,numpy as np
sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
import ldraw;from lage import poses
from functools import lru_cache
@lru_cache(maxsize=4000)
def kanten(n):
    r=ldraw.roh(n)
    if r is None:return np.zeros((0,2,3))
    o=[]
    for l in open(ldraw.F[n],encoding='utf8',errors='replace'):
        a=l.split()
        if a and a[0]=='2':o.append(np.array(a[2:8],float).reshape(2,3))
    p=[np.array(o).reshape(-1,2,3)]
    for k,m,s in r[2]:
        q=kanten(s)
        if len(q):p.append(q@m[3:].reshape(3,3).T+m[:3])
    return np.concatenate(p)
def datei(i):
    import re
    n=i.lower()+'.dat';m=re.match(r'~?=?~?Moved to (\S+)',ldraw.titel(n).replace('~',''))
    return datei(m[1]) if m else n
K=json.load(open('data/klassen.json'))['klassen'];Z=sys.argv[1];os.makedirs(Z,exist_ok=True);su=0;teil=int(sys.argv[2]);PO={}
for j,k in enumerate(K):
    if j%4!=teil:continue
    i=k['formen'][0];T,c,_=ldraw.teil(i);v=kanten(datei(i))*.4;v=np.stack([v[...,0],v[...,2],-v[...,1]],-1) if len(v) else np.zeros((0,2,3))
    T=T.astype('f8');mi=(T.reshape(-1,3).min(0)+T.reshape(-1,3).max(0))/2;S=100. # 0.01 mm
    if np.abs(T-mi).max()*S>32000:S=200*0+32000/np.abs(T-mi).max()
    ecken=np.concatenate([T.reshape(-1,3),v.reshape(-1,3)]);q=np.round((ecken-mi)*S).astype('i2');u,inv=np.unique(q,axis=0,return_inverse=True);inv=inv.ravel();nt=len(T);tri=inv[:nt*3].reshape(-1,3);kan=np.unique(np.sort(inv[nt*3:].reshape(-1,2),1),axis=0)
    f=(tri[:,0]!=tri[:,1])&(tri[:,1]!=tri[:,2])&(tri[:,0]!=tri[:,2]);tri=tri[f];fest=(~np.isin(c,(16,24)))[f].astype('u1');assert len(u)<65536,i
    P=poses(T);o=np.lexsort((tri[:,2],tri[:,1],tri[:,0]));tri=tri[o];fest=fest[o]
    b=np.array([len(u),len(tri),len(kan),len(P)],'u4').tobytes()+np.array([S],'f4').tobytes()+np.concatenate([np.r_[F.ravel(),w] for F,w in P]).astype('f4').tobytes()+u.astype('i2').T.tobytes()+np.zeros((-len(u)*6)%4,'u1').tobytes()+tri.astype('u2').T.tobytes()+kan.astype('u2').T.tobytes()+fest.tobytes()
    z=gzip.compress(b,9,mtime=0);open(f'{Z}/{k["id"]}.bin','wb').write(z);su+=len(z)
print(teil,su)
