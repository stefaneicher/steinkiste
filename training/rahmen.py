"""Trainiert das Rahmennetz: grober Rahmen aus dem Finder -> genauer Rahmen und wie gut er sitzt.
rahmen.py Schritte Lernrate Startgewichte(Namensnetz|eigenes) [Szenenordner,...]. Mit AB=n geht es nach einem Unterbruch weiter."""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import torch,torch.nn as nn,torch.nn.functional as F,numpy as np,cv2,time,copy,threading,queue,timm
from finder import Szenen
A=96;VOLL=3.2;RAND=1.6   # Ausschnitt: längere Seite mal RAND plus 4 mm
class Rahmen(nn.Module):
    """Ausschnitt 96x96 mit Maske des groben Rahmens (4 Kanäle), Breite, Höhe, Kantenlänge in mm -> Verschiebung (Teil der Kantenlänge), log Breite, log Höhe, Güte (Logit)"""
    def __init__(s):
        super().__init__();s.b=timm.create_model('mobilenetv4_conv_small',num_classes=0,global_pool='avg');c=s.b.conv_stem;n=nn.Conv2d(4,c.out_channels,c.kernel_size,c.stride,c.padding,bias=False);n.weight.data.zero_();n.weight.data[:,:3]=c.weight.data;s.b.conv_stem=n
        s.m=nn.Sequential(nn.Linear(3,48),nn.Hardswish(),nn.Linear(48,64));s.k=nn.Sequential(nn.Linear(1280+64,256),nn.Hardswish(),nn.Linear(256,5))
        s.register_buffer('mu',torch.tensor([.485,.456,.406,.5]).view(1,4,1,1));s.register_buffer('sd',torch.tensor([.229,.224,.225,.5]).view(1,4,1,1))
    def forward(s,x,g):return s.k(torch.cat([s.b((x-s.mu)/s.sd),s.m(torch.log(g.clamp(min=1))-3.)],1))
def iou(a,b):
    """Rahmen als x0 y0 x1 y1; a n x 4, b m x 4 -> n x m"""
    x=np.minimum(a[:,None,2],b[None,:,2])-np.maximum(a[:,None,0],b[None,:,0]);y=np.minimum(a[:,None,3],b[None,:,3])-np.maximum(a[:,None,1],b[None,:,1]);i=np.clip(x,0,None)*np.clip(y,0,None);f=lambda q:(q[:,2]-q[:,0])*(q[:,3]-q[:,1]);return i/(f(a)[:,None]+f(b)[None]-i+1e-6)
def zuschnitt(a,b,q=None):
    """Ausschnitt um den Rahmen b (Bildpunkte bei VOLL) als A x A x 4 und seine Kantenlänge in mm"""
    w,h=b[2]-b[0],b[3]-b[1];k=max(w,h)*RAND+4*VOLL;z=k/A;x0,y0=(b[0]+b[2]-k)/2,(b[1]+b[3]-k)/2;o=np.empty((A,A,4),'u1')
    if z>1.5:  # vor dem Verkleinern mitteln, sonst flimmert es
        n=int(round(z));i0,j0=int(np.floor(x0)),int(np.floor(y0));e=int(np.ceil(k))+2;M=np.float32([[1,0,i0],[0,1,j0]]);s=cv2.warpAffine(a,M,(e,e),flags=cv2.INTER_NEAREST|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE);s=cv2.blur(s,(n,n));u,v=x0-i0,y0-j0
    else:s,u,v=a,x0,y0
    o[...,:3]=cv2.warpAffine(s,np.float32([[z,0,u+z/2-.5],[0,z,v+z/2-.5]]),(A,A),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE);m=np.abs(np.arange(A)+.5-A/2)*z;o[...,3]=255*((m[None]<w/2)&(m[:,None]<h/2));return o,k/VOLL
def kaesten(I):
    J=I[::2,::2];y,x=np.nonzero(J>=0);n=int(I.max())+1;B=np.zeros((n,4));B[:,:2]=1e9;B[:,2:]=-1e9;k=J[y,x];np.minimum.at(B[:,0],k,2*x);np.minimum.at(B[:,1],k,2*y);np.maximum.at(B[:,2],k,2*x+2);np.maximum.at(B[:,3],k,2*y+2);z=np.bincount(k,minlength=n)*4/VOLL**2;return B[z>11]
def vorschlaege(B,r,n,N):
    """n ungenaue Rahmen, wie sie der Finder liefert: verschoben, zu gross, zu klein, nur ein Bruchstück, zwei Teile zusammen, daneben"""
    o=[]
    for _ in range(n):
        b=B[r.integers(len(B))].copy();u=r.random()
        if u<.08:c=B[np.argsort(np.abs((B[:,:2]+B[:,2:]-b[:2]-b[2:])/2).sum(1))[min(len(B)-1,int(r.integers(1,4)))]];b=np.r_[np.minimum(b[:2],c[:2]),np.maximum(b[2:],c[2:])]
        elif u<.24:i=int(r.integers(2));t=(b[i+2]-b[i])*r.uniform(.35,.8);s=r.random()<.5;b[i],b[i+2]=(b[i],b[i]+t) if s else (b[i+2]-t,b[i+2])
        elif u<.30:g=np.exp(r.uniform(np.log(20),np.log(130),2));m=r.uniform(0,N,2);b=np.r_[m-g/2,m+g/2]
        w=b[2:]-b[:2];m=(b[:2]+b[2:])/2;s=.05 if u>.8 else .15;m=m+r.normal(0,s,2)*w;w=w*np.exp(r.normal(0,1.4*s,2)+r.normal(0,s));w=np.maximum(w,10);o.append(np.r_[m-w/2,m+w/2])
    return np.array(o)
def ziel(P,B):
    """je Vorschlag: der Rahmen des Teils, das er am besten trifft, und ob er es trifft"""
    u=iou(P,B);j=u.argmax(1);return B[j],u[np.arange(len(P)),j]
def wende(p,P,k):
    """Netzausgabe -> neuer Rahmen; k: Kantenlänge des Ausschnitts in Bildpunkten"""
    m=(P[:,:2]+P[:,2:])/2+p[:,:2]*k[:,None];w=(P[:,2:]-P[:,:2])*torch.exp(p[:,2:4].clamp(-1.5,1.5));return torch.cat([m-w/2,m+w/2],1)
def deckung(a,b):
    x=torch.minimum(a[:,2:],b[:,2:])-torch.maximum(a[:,:2],b[:,:2]);i=x.clamp(min=0).prod(1);f=lambda q:(q[:,2:]-q[:,:2]).prod(1);n=f(a)+f(b)-i;h=(torch.maximum(a[:,2:],b[:,2:])-torch.minimum(a[:,:2],b[:,:2])).prod(1);return i/n,i/n-(h-n)/h
if __name__=='__main__':
    ST=int(sys.argv[1]);LR=float(sys.argv[2]);AB=int(os.environ.get('AB','0'));torch.set_num_threads(int(os.environ.get('KERNE','4')));cv2.setNumThreads(1);torch.manual_seed(5);S=Szenen((sys.argv[4] if len(sys.argv)>4 else 'data').split(','));JE=16;NS=12;B=JE*NS
    m=Rahmen().to(memory_format=torch.channels_last);a=torch.load(sys.argv[3]);w=m.state_dict()
    for k,v in a.items():
        if k in w and w[k].shape==v.shape:w[k].copy_(v)
        elif k=='b.conv_stem.weight':w[k].zero_();w[k][:,:3].copy_(v)
    ema=copy.deepcopy(m).eval();Q=queue.Queue(8)
    def szene(v,r,n,dreh=True):
        a,I=S.lies(*v)
        if dreh:
            k=int(r.integers(4));a,I=np.rot90(a,k),np.rot90(I,k)
            if r.random()<.5:a,I=a[:,::-1],I[:,::-1]
            a,I=np.ascontiguousarray(a),np.ascontiguousarray(I)
            if r.random()<.6:f=r.uniform(.35,1);h=int(640*f);a=cv2.resize(cv2.resize(a,(h,h),interpolation=cv2.INTER_AREA),(640,640),interpolation=cv2.INTER_LINEAR)
        K=kaesten(I) if I.max()>=0 else []
        if len(K)<2:return None
        P=vorschlaege(K,r,n,len(I));Z,u=ziel(P,K);X=[zuschnitt(a,p) for p in P];return np.stack([x for x,_ in X]),np.array([k for _,k in X]),P,Z,u
    def packe(L):X,k,P,Z,u=[np.concatenate(q) for q in zip(*L)];return torch.from_numpy(X).permute(0,3,1,2).float()/255,*[torch.from_numpy(np.asarray(q,'f4')) for q in(k,P,Z,u)]
    def fuelle():
        r=np.random.default_rng()
        while True:
            L=[]
            while len(L)<NS:
                z=szene(S.tr[int(r.integers(len(S.tr)))],r,JE)
                if z:L.append(z)
            Q.put(packe(L))
    [threading.Thread(target=fuelle,daemon=True).start() for _ in range(3)]
    r=np.random.default_rng(3);VA=[packe([z for v in S.va[i:i+20] if (z:=szene(v,r,16,False))]) for i in range(0,len(S.va),20)][:8]
    def schritt(n,x,k,P):return n(x.contiguous(memory_format=torch.channels_last),torch.cat([(P[:,2:]-P[:,:2])/VOLL,k[:,None]],1))
    def pruefe():
        a=[];n=[];g=[]
        with torch.no_grad():
            for x,k,P,Z,u in VA:p=schritt(ema,x,k,P);a.append(u);n.append(deckung(wende(p,P,k*VOLL),Z)[0]);g.append(p[:,4].sigmoid())
        a,n,g=map(torch.cat,(a,n,g));t=(a>.3);return f'Deckung vorher {a[t].mean():.3f} nachher {n[t].mean():.3f} | über 0.5: {(a[t]>.5).float().mean():.3f} -> {(n[t]>.5).float().mean():.3f} | über 0.7: {(a[t]>.7).float().mean():.3f} -> {(n[t]>.7).float().mean():.3f} | Güte daneben {(g-n).abs().mean():.3f}'
    o=torch.optim.AdamW(m.parameters(),LR,weight_decay=.03);sch=torch.optim.lr_scheduler.OneCycleLR(o,LR,total_steps=ST+1,pct_start=.08)
    for _ in range(AB):sch.step()
    print('Szenen',len(S.tr),pruefe(),flush=True);t0=time.time();ls=0
    for s in range(AB+1,ST+1):
        x,k,P,Z,u=Q.get();n=len(x);f=x[:,:3];f=(f-.5)*(1+.4*(torch.rand(n,1,1,1)-.5))+.5;f=f*(1+.4*(torch.rand(n,1,1,1)-.5))+.16*(torch.rand(n,3,1,1)-.5)
        if torch.rand(1)<.4:f=f+torch.randn_like(f)*torch.rand(1)*.05
        p=schritt(m,torch.cat([f.clamp(0,1),x[:,3:]],1),k*torch.exp(torch.randn(n)*.03),P);R=wende(p,P,k*VOLL);i,g=deckung(R,Z);t=(u>.2).float();zm=(((Z[:,:2]+Z[:,2:])-(P[:,:2]+P[:,2:]))/2/(k*VOLL)[:,None]);zw=torch.log((Z[:,2:]-Z[:,:2])/(P[:,2:]-P[:,:2])).clamp(-1.4,1.4)
        l=((1-g)*t).sum()/t.sum()+((F.smooth_l1_loss(p[:,:2],zm,reduction='none',beta=.02).sum(1)*4+F.smooth_l1_loss(p[:,2:4],zw,reduction='none',beta=.1).sum(1))*t).sum()/t.sum()+F.binary_cross_entropy_with_logits(p[:,4],i.detach())
        o.zero_grad();l.backward();torch.nn.utils.clip_grad_norm_(m.parameters(),5.);o.step();sch.step();ls+=l.item()
        with torch.no_grad():
            d=min(.998,(1+s-AB)/(10+s-AB))
            for a,b in zip(ema.state_dict().values(),m.state_dict().values()):
                if a.dtype.is_floating_point:a.lerp_(b,1-d)
                else:a.copy_(b)
        if s%100==0:print(s,ST,round(ls/100,4),round(time.time()-t0),flush=True);ls=0
        if s%250==0 or s==ST:torch.save(ema.state_dict(),'rahmen_neu.pt')
        if s%500==0 or s==ST:print('PRÜFUNG',s,pruefe(),flush=True)
