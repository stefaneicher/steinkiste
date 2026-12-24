"""Trainiert den Namensgeber: Ausschnitt + Grösse -> Teilform (1000 + Gruppe + leer) und Farbe (48)."""
import sys,os,json;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import torch,torch.nn.functional as F,numpy as np,time,random,copy
from netze import *
torch.set_num_threads(4);RUNDEN=float(sys.argv[1]);LR=float(sys.argv[2]);START=sys.argv[3] if len(sys.argv)>3 else None;NK,NF=1002,48;torch.manual_seed(2);rg=np.random.default_rng(2)
X=[np.load(f'data/c{w}.npy',mmap_mode='r') for w in range(4)];Y=[np.load(f'data/y{w}.npy') for w in range(4)];N=len(Y[0]);VA=1000;BL=512;B=128
fq=np.array([k['n'] for k in json.load(open('data/klassen.json'))['klassen']],float)
def bloecke():
    l=[(w,i) for w in range(4) for i in range(VA,N-BL+1,BL)];rg.shuffle(l);return l
def bild(a):return torch.from_numpy(np.ascontiguousarray(a)).permute(0,3,1,2).float().div_(255)
def aug(x):
    x=torch.rot90(x,random.randrange(4),(2,3));n=len(x);x=(x-.5)*(1+.4*(torch.rand(n,1,1,1)-.5))+.5
    x=x*(1+.3*(torch.rand(n,1,1,1)-.5))+.08*(torch.rand(n,3,1,1)-.5)
    if random.random()<.3:x=x+torch.randn_like(x)*random.uniform(0,.05)
    if random.random()<.3:  # abgedeckte Ecke
        s=random.randrange(15,40);u,v=random.randrange(112-s),random.randrange(112-s);x[:n//3,:,u:u+s,v:v+s]=torch.rand(n//3,3,1,1)
    return x.clamp_(0,1).contiguous(memory_format=torch.channels_last)
m=Namen(NK,NF).to(memory_format=torch.channels_last)
if START:m.load_state_dict(torch.load(START))
ema=copy.deepcopy(m).eval();pro=4*((N-VA)//BL)*BL//B;ST=int(RUNDEN*pro);kopf=[p for n,p in m.named_parameters() if not n.startswith('b.')];st=[p for n,p in m.named_parameters() if n.startswith('b.')]
o=torch.optim.AdamW([{'params':st},{'params':kopf}],LR,weight_decay=.03);sch=torch.optim.lr_scheduler.OneCycleLR(o,[LR,LR*2],total_steps=ST+1,pct_start=.06,final_div_factor=100)
def pruefe():
    A=[[],[],[],[]]
    with torch.no_grad():
        for w in range(4):
            for i in range(0,VA,125):
                y=torch.from_numpy(Y[w][i:i+125]);k,f=ema(bild(X[w][i:i+125]).contiguous(memory_format=torch.channels_last),y[:,2]);t=k.topk(5,1).indices;kl=y[:,0].long();A[0].append((t[:,0]==kl));A[1].append((t==kl[:,None]).any(1));A[2].append(f.argmax(1)==y[:,1].long());A[3].append(kl)
    a,b,c,k=[torch.cat(q).numpy() for q in A];g=np.where(k<1000,fq[np.minimum(k,999)]**.65,0);t=k<1000;return dict(top1=round(a[t].mean(),4),top5=round(b[t].mean(),4),top1_gewichtet=round((a*g).sum()/g.sum(),4),top5_gewichtet=round((b*g).sum()/g.sum(),4),farbe=round(c[t].mean(),4),gruppe=round(a[k==1000].mean(),4),leer=round(a[k==1001].mean(),4))
s=0;t0=time.time();ls=0;q=[];print('Schritte',ST,flush=True)
while s<ST:
    if len(q)<12:q=bloecke()
    bl=[q.pop() for _ in range(12)];xb=np.concatenate([X[w][i:i+BL] for w,i in bl]);yb=np.concatenate([Y[w][i:i+BL] for w,i in bl]);pm=rg.permutation(len(xb))
    for j in range(0,len(pm),B):
        ix=np.sort(pm[j:j+B]);x=aug(bild(xb[ix]));y=torch.from_numpy(yb[ix]);kl=y[:,0].long();k,f=m(x,y[:,2]*torch.exp(torch.randn(len(y))*.03));t=kl<1000
        l=F.cross_entropy(k,kl,label_smoothing=.05)+.5*F.cross_entropy(f[t],y[t,1].long(),label_smoothing=.05);o.zero_grad();l.backward();torch.nn.utils.clip_grad_norm_(m.parameters(),5.);o.step();sch.step();s+=1;ls+=l.item()
        with torch.no_grad():
            d=min(.999,(1+s)/(10+s))
            for a,b in zip(ema.state_dict().values(),m.state_dict().values()):
                if a.dtype.is_floating_point:a.lerp_(b,1-d)
                else:a.copy_(b)
        if s%200==0:print(s,round(ls/200,3),round(time.time()-t0),flush=True);ls=0
        if s%1500==0 or s==ST:print('PRÜFUNG',s,pruefe(),flush=True);torch.save(ema.state_dict(),'namen.pt')
        if s>=ST:break
