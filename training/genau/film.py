# Kuenstliches Video mit echter Parallaxe: dieselbe Szene, je Bild anderer Blickwinkel, danach Kamera als Perspektive
import sys,os,json,re;R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','');sys.path.insert(0,R)
import numpy as np,cv2,math;cv2.setNumThreads(0) # sonst bleibt Pool nach fork haengen
from multiprocessing import Pool
q=open(R+'gen.py').read().split("if __name__=='__main__'")[0].replace('__file__',repr(R+'gen.py'))
q=q.replace('dichte=r.uniform(1.3,4.)','dichte=3.6').replace('if r.random()<.1:  # zusam','if False:  # zusam');exec(compile(q,'gen','exec'))
SEED=int(sys.argv[1]);Z=sys.argv[2];NB=int(sys.argv[3]);N=2400;mm=.25;x0,y0=350,170;BR,HO=1280,720
def szene(blick,kam):
    g=G(SEED,W,T,n=N,schwer=True);p=np.array([k['n'] for k in KL],float)**.8;p[600:]=0;g.q=p/p.sum();g.sperre=[(x0+a,y0+b,62) for a in(45,105,165) for b in range(40,290,40)]
    def boden():
        b=cv2.resize(cv2.resize(g.W[g.r.integers(len(g.W))],(1900,1900),interpolation=cv2.INTER_CUBIC),(N,N)).astype('f4')/255
        for _ in range(2):stoer.male(b,g.r,mm,g.T,g.bilder)
        b[int(y0/mm):int((y0+297)/mm),int(x0/mm):int((x0+210)/mm)]=.93;return b
    g.boden=boden;g.male=False;g.blick=blick;g.kamera=np.random.default_rng(kam);return g.szene(.13)
from scipy.interpolate import CubicSpline
WEG=np.array([(300,320,562,.02,0,.05),(195,300,380,.06,.3,.15),(165,465,325,.1,.45,-.25),(330,500,310,.02,-.2,-.45),(185,370,330,-.08,-.5,.1),(170,150,325,-.05,.1,.5),(335,98,320,.05,.45,.2),(215,215,400,.04,-.3,.3),(300,320,562,.02,0,.05)],float)
WP=CubicSpline(np.linspace(0,1,len(WEG)),WEG,bc_type='periodic')
def pose(i):
    cx,cy,b,w,sx,sy=WP(i/NB);return cx,cy,b,w,(float(sx),float(sy))
def bild(i):
    cx,cy,b,w,bl=pose(i);O=szene(bl,3)[0][:,:,::-1];c,s=math.cos(w),math.sin(w);h=b*HO/BR;ky=1+.18*bl[1];
    P=np.float32([[cx+c*u*b/2*k-s*v*h/2,cy+s*u*b/2*k+c*v*h/2]/np.float32(mm) for u,v,k in((-1,-1,ky),(1,-1,ky),(1,1,2-ky),(-1,1,2-ky))]);M=cv2.getPerspectiveTransform(P,np.float32([[0,0],[BR,0],[BR,HO],[0,HO]]))
    f=cv2.warpPerspective(O,M,(BR,HO),flags=cv2.INTER_AREA,borderMode=cv2.BORDER_REFLECT);cv2.imwrite(f'{Z}/{i:03d}.jpg',f,[1,88])
W,T=texturen()
if __name__=='__main__':
    os.makedirs(Z,exist_ok=True);O,I,D,info,_=szene((0.,0.),3);o=[]
    for i,(k,c) in enumerate(info):
        y,x=np.nonzero(I==i)
        if len(x)>40:o.append(dict(form=int(k),farbe=int(c),x=float((x.min()+x.max())/2*mm-x0),y=float((y.min()+y.max())/2*mm-y0),w=float(np.ptp(x)*mm),h=float(np.ptp(y)*mm)))
    json.dump(o,open(f'{Z}/wahr.json','w'));cv2.imwrite(f'{Z}/oben.jpg',O[:,:,::-1],[1,85]);print(len(o),'Teile',flush=True)
    wahl=range(NB) if len(sys.argv)<5 else map(int,sys.argv[4].split(','))
    wahl=[i for i in wahl if not os.path.exists(f'{Z}/{i:03d}.jpg')] # schon gezeichnete Bilder bleiben
    with Pool(4,maxtasksperchild=6) as p:p.map(bild,wahl,1)
