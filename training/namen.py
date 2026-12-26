"""Trainiert den Namensgeber: Ausschnitt + Grösse + Blickwinkel -> Teilform (1000 + Gruppe + leer) und Farbe (48).
namen.py Schritte Lernrate [Startgewichte]. Liest data/c*.bin und data/y*.npz aus mkdata.py."""
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import torch,torch.nn.functional as F,numpy as np,time,random,copy,cv2,threading,queue
from netze import *
torch.set_num_threads(int(os.environ.get('KERNE','4')));cv2.setNumThreads(1);ST=int(sys.argv[1]);LR=float(sys.argv[2]);START=sys.argv[3] if len(sys.argv)>3 else None;ZIEL=os.environ.get('ZIEL','namen.pt');AB=int(os.environ.get('AB','0'))   # AB: nach Unterbruch ab diesem Schritt weiter
NK,NF=1002,48;torch.manual_seed(2);rg=np.random.default_rng();B=128;VA=1000
Z=[np.load(f'data/y{w}.npz') for w in range(4)];Y=[z['Y'] for z in Z];E=[z['E'] for z in Z];D=[np.memmap(f'data/c{w}.bin','u1','r') for w in range(4)]
fq=np.array([k['n'] for k in json.load(open('data/klassen.json'))['klassen']],float);AL=np.concatenate([np.stack([np.full(len(y)-VA,w),np.arange(VA,len(y))],1) for w,y in enumerate(Y)])
def lies(w,i):return cv2.imdecode(np.asarray(D[w][E[w][i]:E[w][i+1]]),1)[...,::-1]
def packe(ix):return torch.from_numpy(np.stack([lies(w,i) for w,i in ix])).permute(0,3,1,2).float().div_(255),torch.from_numpy(np.stack([Y[w][i] for w,i in ix]))
def drehe(x,b,k):
    """Bild k-mal um 90 Grad nach links drehen, Blickrichtung (x nach rechts, y nach unten) mit."""
    for _ in range(k):b=torch.stack([b[:,1],-b[:,0]],1)
    return torch.rot90(x,k,(2,3)),b
def aug(x,b):
    """Blick, dritter Wert: 1 = mit A4-Blatt gemessen, 0.5 = ohne Blatt geschätzt (Grösse und Winkel ungenau, Bild nicht entzerrt), 0 = Winkel unbekannt"""
    n=len(x);x,b=drehe(x,b,random.randrange(4));u=torch.rand(n);w=torch.where(u<.5,1.,torch.where(u<.88,.5,0.));frei=(w<1).float()
    a=torch.rand(n)*.6-.3;z=torch.exp(torch.randn(n)*.06-.03*(torch.rand(n)<.3)*torch.rand(n)*5);t=torch.randn(n,2)*.04+(torch.rand(n,1)<.35)*(torch.rand(n,2)-.5)*.36;c,s=torch.cos(a)*z,torch.sin(a)*z;q=torch.rand(n)*3.1416;k=frei*torch.rand(n)*.16   # leicht drehen; schieben und zoomen, denn der Rahmen des Finders sitzt im Haufen oft daneben oder zu eng; k: stauchen wie auf einem schrägen Foto
    R=torch.stack([torch.stack([c,-s],1),torch.stack([s,c],1)],1);e=torch.stack([torch.cos(q),torch.sin(q)],1);R=R@(torch.eye(2)[None]+k[:,None,None]*e[:,:,None]*e[:,None,:])
    x=F.grid_sample(x,F.affine_grid(torch.cat([R,t[:,:,None]],2),x.shape,align_corners=False),padding_mode='border',align_corners=False)
    b=torch.stack([torch.cos(a)*b[:,0]+torch.sin(a)*b[:,1],-torch.sin(a)*b[:,0]+torch.cos(a)*b[:,1]],1)
    x=(x-.5)*(1+.4*(torch.rand(n,1,1,1)-.5))+.5;x=x*(1+.3*(torch.rand(n,1,1,1)-.5))+.08*(torch.rand(n,3,1,1)-.5)
    if random.random()<.3:x=x+torch.randn_like(x)*random.uniform(0,.05)
    if random.random()<.25:  # abgedeckte Ecke
        s=random.randrange(18,50);u,v=random.randrange(144-s),random.randrange(144-s);x[:n//3,:,u:u+s,v:v+s]=torch.rand(n//3,3,1,1)
    b=b+torch.randn(n,2)*(.05+.09*frei[:,None]);z=z*torch.exp(torch.randn(n)*(.02+.09*frei))
    return x.clamp_(0,1).contiguous(memory_format=torch.channels_last),torch.cat([b*(w[:,None]>0),w[:,None]],1),z
if __name__=='__main__':
    m=Namen(NK,NF).to(memory_format=torch.channels_last)
    if START:
        a=torch.load(START);w=m.state_dict()
        for k,v in a.items():
            if w[k].shape==v.shape:w[k].copy_(v)
            elif k in('k.weight','f.weight'):w[k].zero_();w[k][:,:v.shape[1]].copy_(v)   # neue Eingänge fangen bei null an
        print('Start aus',START)
    ema=copy.deepcopy(m).eval();kopf=[p for n,p in m.named_parameters() if not n.startswith('b.')];st=[p for n,p in m.named_parameters() if n.startswith('b.')]
    o=torch.optim.AdamW([{'params':st},{'params':kopf}],LR,weight_decay=.03);sch=torch.optim.lr_scheduler.OneCycleLR(o,[LR,LR*2],total_steps=ST+1,pct_start=.06,final_div_factor=100)
    for _ in range(AB):sch.step()
    Q=queue.Queue(8)
    def fuelle():
        r=np.random.default_rng()
        while True:
            for j in np.split(r.permutation(len(AL))[:len(AL)//B*B],len(AL)//B):Q.put(packe(AL[j]))
    [threading.Thread(target=fuelle,daemon=True).start() for _ in range(2)]
    def pruefe():
        A=[[],[],[],[]]
        with torch.no_grad():
            for w in range(4):
                for i in range(0,VA,125):
                    x,y=packe([(w,j) for j in range(i,i+125)]);k,f=ema(x.contiguous(memory_format=torch.channels_last),y[:,2],torch.cat([y[:,3:5],torch.ones(125,1)],1));t=k.topk(5,1).indices;kl=y[:,0].long();A[0].append((t[:,0]==kl));A[1].append((t==kl[:,None]).any(1));A[2].append(f.argmax(1)==y[:,1].long());A[3].append(kl)
        a,b,c,k=[torch.cat(q).numpy() for q in A];g=np.where(k<1000,fq[np.minimum(k,999)]**.55,0);t=k<1000;return dict(top1=round(a[t].mean(),4),top5=round(b[t].mean(),4),top1_gewichtet=round((a*g).sum()/g.sum(),4),top5_gewichtet=round((b*g).sum()/g.sum(),4),farbe=round(c[t].mean(),4),gruppe=round(a[k==1000].mean(),4),leer=round(a[k==1001].mean(),4))
    t0=time.time();ls=0;print('Schritte',ST,'Bilder',len(AL),flush=True)
    for s in range(AB+1,ST+1):
        x,y=Q.get();x,b,z=aug(x,y[:,3:5]);kl=y[:,0].long();k,f=m(x,y[:,2]*z,b);t=kl<1000
        l=F.cross_entropy(k,kl,label_smoothing=.05)+.5*F.cross_entropy(f[t],y[t,1].long(),label_smoothing=.05);o.zero_grad();l.backward();torch.nn.utils.clip_grad_norm_(m.parameters(),5.);o.step();sch.step();ls+=l.item()
        with torch.no_grad():
            d=min(.999,(1+s-AB)/(10+s-AB))
            for a,b in zip(ema.state_dict().values(),m.state_dict().values()):
                if a.dtype.is_floating_point:a.lerp_(b,1-d)
                else:a.copy_(b)
        if s%200==0:print(s,round(ls/200,3),round(time.time()-t0),flush=True);ls=0
        if s%500==0:torch.save(ema.state_dict(),ZIEL)
        if s%2000==0 or s==ST:torch.save(ema.state_dict(),ZIEL);print('PRÜFUNG',s,pruefe(),flush=True)
