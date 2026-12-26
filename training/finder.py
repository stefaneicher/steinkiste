"""Trainiert den Finder: Bodenkarte (1.6 bis 3.2 Punkte je mm) -> Teilfläche, Teilkern, Weg zur Teilmitte und Teilgrösse.
finder.py Schritte Startgewichte|- Lernrate [Szenenordner,...]. Geprüft wird an den letzten 50 Szenen jeder Datei. Mit AB=n geht es nach einem Unterbruch weiter."""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import torch,torch.nn.functional as F,numpy as np,cv2,time,copy,threading,queue
from netze import *
G=320;H=G//2;VOLL=3.2
def ziele(I,B,p,x0,y0):
    """Teilnummern G x G -> Teil, Kern (ohne Naht zu Nachbarn), Naht, Weg zur Mitte, log Grösse, Gewicht; alles H x H.
    B: Rahmen aller Teile in der ganzen Szene, darum stimmt die Mitte auch bei angeschnittenen Teilen."""
    fg=I>=0;d=np.zeros_like(fg);e=I[:,1:]!=I[:,:-1];d[:,1:]|=e;d[:,:-1]|=e;e=I[1:]!=I[:-1];d[1:]|=e;d[:-1]|=e
    k=fg&(cv2.dilate(d.astype('u1'),np.ones((3,3),'u1'))==0);J=I[::2,::2];y,x=np.nonzero(J>=0);w=np.zeros((5,H,H),'f4');naht=cv2.dilate((d&fg).astype('u1'),np.ones((5,5),'u1'))[::2,::2]
    if len(x):
        b=B[J[y,x]];s=p/VOLL/2;c=(b-np.array([x0,y0,x0,y0]))*s;gr=np.maximum(np.stack([c[:,2]-c[:,0],c[:,3]-c[:,1]]),1);w[0,y,x]=(c[:,0]+c[:,2])/2-.5-x;w[1,y,x]=(c[:,1]+c[:,3])/2-.5-y;w[:2]/=32;w[2:4,y,x]=np.log(gr/16);w[4,y,x]=np.clip(22/gr.max(0),.4,3)   # kleine Teile brauchen genauere Mitten
    return np.concatenate([np.stack([fg[::2,::2],k[::2,::2],naht]).astype('f4'),w])
def verlust(p,y):
    b=F.binary_cross_entropy_with_logits(p[:,:2],y[:,:2],pos_weight=torch.tensor([1.,2.]).view(1,2,1,1),reduction='none');b=(b*(1+2*y[:,2:3])).mean();q=p[:,:2].sigmoid();t=y[:,:2];g=y[:,7];n=g.sum()+1
    w=(((p[:,2:4]-y[:,3:5]).abs().sum(1)*3+(p[:,4:]-y[:,5:7]).abs().sum(1)*.35)*g).sum()/n;return b+(1-(2*(q*t).sum((0,2,3))+1)/((q+t).sum((0,2,3))+1)).mean()+.5*w
class Szenen:
    def __init__(s,ordner):
        s.D=[];s.E=[]
        for o in ordner:
            for w in range(4):s.D.append(np.memmap(f'{o}/s{w}.bin','u1','r'));s.E.append(np.load(f'{o}/s{w}.npz')['E'])
        s.tr=[(i,j) for i,e in enumerate(s.E) for j in range((len(e)-1)//2-50)];s.va=[(i,j) for i,e in enumerate(s.E) for j in range((len(e)-1)//2-50,(len(e)-1)//2)]
    def lies(s,i,j):
        D,E=s.D[i],s.E[i];return cv2.imdecode(np.asarray(D[E[2*j]:E[2*j+1]]),1)[...,::-1],cv2.imdecode(np.asarray(D[E[2*j+1]:E[2*j+2]]),-1).astype('i4')-1
    def stueck(s,i,j,r=None,p=None):
        a,I=s.lies(i,j);N=len(I)
        if r is not None:
            k=int(r.integers(4));a,I=np.rot90(a,k),np.rot90(I,k)
            if r.random()<.5:a,I=a[:,::-1],I[:,::-1]
            a,I=np.ascontiguousarray(a),np.ascontiguousarray(I);p=1.6 if r.random()<.3 else r.uniform(1.6,3.2)
        y,x=np.nonzero(I[::2,::2]>=0);n=max(int(I.max())+1,1);B=np.zeros((n,4));B[:,:2]=1e9;B[:,2:]=-1e9
        if len(x):k=I[::2,::2][y,x];np.minimum.at(B[:,0],k,2*x);np.minimum.at(B[:,1],k,2*y);np.maximum.at(B[:,2],k,2*x+2);np.maximum.at(B[:,3],k,2*y+2)
        w=int(round(G*VOLL/p));x0,y0=(int(r.integers(N-w+1)),int(r.integers(N-w+1))) if r is not None else ((N-w)//2,)*2
        a=cv2.resize(a[y0:y0+w,x0:x0+w],(G,G),interpolation=cv2.INTER_AREA);I=cv2.resize(I[y0:y0+w,x0:x0+w],(G,G),interpolation=cv2.INTER_NEAREST);return a,ziele(I,B,p,x0,y0)
def bilder(X):return torch.from_numpy(np.stack(X)).permute(0,3,1,2).float()/255
if __name__=='__main__':
    ST=int(sys.argv[1]);LR=float(sys.argv[3]);AB=int(os.environ.get('AB','0'));torch.set_num_threads(4);cv2.setNumThreads(1);torch.manual_seed(1);S=Szenen((sys.argv[4] if len(sys.argv)>4 else 'data').split(','));B=16;print('Szenen',len(S.tr),flush=True)
    m=Finder().to(memory_format=torch.channels_last)
    if sys.argv[2]!='-':
        a=torch.load(sys.argv[2]);w=m.state_dict()
        for k,v in a.items():
            if w[k].shape==v.shape:w[k].copy_(v)
            else:w[k][:len(v)].copy_(v)
    ema=copy.deepcopy(m).eval();Q=queue.Queue(6)
    def fuelle():
        r=np.random.default_rng()
        while True:
            z=[S.stueck(*S.tr[int(r.integers(len(S.tr)))],r) for _ in range(B)];Q.put((bilder([a for a,_ in z]),torch.from_numpy(np.stack([b for _,b in z]))))
    [threading.Thread(target=fuelle,daemon=True).start() for _ in range(2)]
    def pruefe():
        o=[]
        for p in(1.6,2.4):
            iu=[];we=[]
            with torch.no_grad():
                for i in range(0,len(S.va),25):
                    z=[S.stueck(*v,p=p) for v in S.va[i:i+25]];y=torch.from_numpy(np.stack([b for _,b in z]));q=ema(bilder([a for a,_ in z]).contiguous(memory_format=torch.channels_last));u=q[:,:2]>0;t=y[:,:2]>0;iu.append(((u&t).sum((0,2,3))/(u|t).sum((0,2,3))).numpy());we.append((((q[:,2:4]-y[:,3:5]).norm(dim=1)*y[:,0]).sum()/y[:,0].sum()*64/p).item())
            o.append(f'{p} Punkte je mm: IoU Teil/Kern {np.mean(iu,0).round(3)} Mitte daneben {np.mean(we):.1f} mm')
        return ' | '.join(o)
    o=torch.optim.AdamW(m.parameters(),LR,weight_decay=.02);sch=torch.optim.lr_scheduler.OneCycleLR(o,LR,total_steps=ST+1,pct_start=.08)
    for _ in range(AB):sch.step()
    t=time.time();ls=0
    for s in range(AB+1,ST+1):
        x,y=Q.get();x=(x*(1+.5*(torch.rand(B,1,1,1)-.5))+.2*(torch.rand(B,3,1,1)-.5)).clamp(0,1);l=verlust(m(x.contiguous(memory_format=torch.channels_last)),y);o.zero_grad();l.backward();torch.nn.utils.clip_grad_norm_(m.parameters(),5.);o.step();sch.step();ls+=l.item()
        with torch.no_grad():
            d=min(.998,(1+s-AB)/(10+s-AB))
            for a,b in zip(ema.state_dict().values(),m.state_dict().values()):
                if a.dtype.is_floating_point:a.lerp_(b,1-d)
                else:a.copy_(b)
        if s%100==0:print(s,ST,round(ls/100,4),round(time.time()-t),flush=True);ls=0
        if s%250==0 or s==ST:torch.save(ema.state_dict(),'finder_neu.pt')
        if s%750==0 or s==ST:print('PRÜFUNG',s,pruefe(),flush=True)
