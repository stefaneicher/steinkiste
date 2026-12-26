"""Vorschaubild je Teilform (72 px, 40x25 Raster), neutral grau, die App färbt sie ein."""
import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import numpy as np,cv2,pickle,json
from gen import L,KL,LDC
N=pickle.load(open('data/netze.pkl','rb'));Z=72;S=3;n=Z*S;out=np.zeros((25*Z,40*Z,4),'u1')
a,e=np.radians(-35),np.radians(-48);Rz=np.array([[np.cos(a),-np.sin(a),0],[np.sin(a),np.cos(a),0],[0,0,1]]);Rx=np.array([[1,0,0],[0,np.cos(e),-np.sin(e)],[0,np.sin(e),np.cos(e)]])
def rend(T,c,R):
    T=(T@R.T*[1,-1,1]).astype('f4');q=T.reshape(-1,3);lo,hi=q.min(0),q.max(0);e=max((hi-lo)[:2].max(),1);W=e*1.1;px=W/n
    T=np.ascontiguousarray(T+np.array([W/2,W/2,0],'f4')-np.array([*(lo+hi)[:2]/2,lo[2]],'f4'))
    D=np.empty((n,n),'f4');NN=np.empty((n,n,3),'f4');I=np.empty((n,n),'i4');C=np.empty((n,n),'i2');V=np.empty((n,n),'f4')
    L.szene(T,np.ascontiguousarray(c),np.array([0,len(T)],'i4'),1,n,px,0.,0.,-.35,-.6,D,NN,I,C,V);return D,NN,I,C
for i,k in enumerate(KL):
    T,c=N[k['formen'][0]];T=T.astype('f8');c=np.where(np.isin(c,(24,16)),16,c).astype('i4');D,NN,I,C=rend(T,c,Rx@Rz);fg=I>=0
    l=np.array([-.35,-.6,1]);l/=np.linalg.norm(l);sh=.42+.62*np.maximum(NN@l.astype('f4'),0);d=np.where(fg,D,D[fg].min()-3);k3=np.maximum(np.abs(np.diff(d,axis=0,append=d[-1:])),np.abs(np.diff(d,axis=1,append=d[:,-1:])));nk=np.abs(np.diff(NN,axis=0,append=NN[-1:])).sum(2)+np.abs(np.diff(NN,axis=1,append=NN[:,-1:])).sum(2)
    linie=cv2.dilate(((k3>1.2)|(nk>.7)).astype('u1'),np.ones((2,2),'u1'))>0;g=np.where(linie&fg,sh*.55,sh)
    v=np.clip(g*235,0,255);
    for q in np.unique(C[fg]):
        if q!=16:v=np.where((C==q)&fg,v*(.2+.8*np.mean(LDC.get(int(q),(.5,)))),v)
    A=fg.astype('f4');rgb=cv2.resize((v*A).astype('f4'),(Z,Z),interpolation=cv2.INTER_AREA);al=cv2.resize(A,(Z,Z),interpolation=cv2.INTER_AREA);y,x=i//40*Z,i%40*Z
    out[y:y+Z,x:x+Z,:3]=np.clip(rgb/np.maximum(al,1e-3),0,255)[...,None];out[y:y+Z,x:x+Z,3]=al*255
cv2.imwrite(sys.argv[1],out,[cv2.IMWRITE_WEBP_QUALITY,72]);b=np.full((25*Z,40*Z,3),(230,242,246),'f4');f=out[...,3:]/255.;cv2.imwrite('sprite.png',(b*(1-f)+out[...,:3]*f)[:9*Z,:20*Z])
