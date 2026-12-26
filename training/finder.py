"""Trainiert den Finder: Bodenkarte (1.6 px/mm) -> Teilfläche und Teilkern."""
import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import torch,torch.nn.functional as F,numpy as np,cv2,time,random
from netze import *
torch.set_num_threads(int(sys.argv[1]));EP=int(sys.argv[2]);torch.manual_seed(1);np.random.seed(1)
A=[];Y=[];cv2.setNumThreads(1)
for w in range(4):
    z=np.load(f'data/s{w}.npz');a,I=z['A'],z['I']
    for i in range(len(a)):
        m=I[i];fg=m>=0;d=np.zeros_like(fg)  # Kern: Fläche ohne Rand und ohne Naht zu Nachbarn
        d[:,1:]|=m[:,1:]!=m[:,:-1];d[:,:-1]|=m[:,1:]!=m[:,:-1];d[1:]|=m[1:]!=m[:-1];d[:-1]|=m[1:]!=m[:-1]
        k=fg&(cv2.dilate(d.astype('u1'),np.ones((3,3),'u1'))==0);t=np.stack([fg,k])[:, ::2, ::2];Y.append(np.packbits(t))
    A.append(a)
A=np.concatenate(A);Y=np.stack(Y);n=len(A);pr=np.random.permutation(n);va=pr[:200];tr=pr[200:];print(n,flush=True)
def hole(ix,aug):
    x=torch.from_numpy(A[ix]).permute(0,3,1,2).float()/255;y=torch.from_numpy(np.unpackbits(Y[ix],axis=1).reshape(-1,2,160,160)).float()
    if aug:
        if random.random()<.5:x,y=x.flip(3),y.flip(3)
        if random.random()<.5:x,y=x.flip(2),y.flip(2)
        if random.random()<.5:x,y=x.transpose(2,3),y.transpose(2,3)
        x=(x*(1+.5*(torch.rand(len(x),1,1,1)-.5))+.2*(torch.rand(len(x),3,1,1)-.5)).clamp(0,1)
    return x.contiguous(memory_format=torch.channels_last),y
m=Finder().to(memory_format=torch.channels_last);LR=float(sys.argv[4]) if len(sys.argv)>4 else 2.5e-3
if len(sys.argv)>3:m.load_state_dict(torch.load(sys.argv[3]))   # weiterlernen: finder.py Kerne Runden start.pt Lernrate
B=16;st=EP*(len(tr)//B);o=torch.optim.AdamW(m.parameters(),2e-3,weight_decay=.02);sch=torch.optim.lr_scheduler.OneCycleLR(o,LR,total_steps=st,pct_start=.1);t=time.time()
def verlust(p,y):
    b=F.binary_cross_entropy_with_logits(p,y,pos_weight=torch.tensor([1.,2.]).view(1,2,1,1));q=p.sigmoid();return b+(1-(2*(q*y).sum((0,2,3))+1)/((q+y).sum((0,2,3))+1)).mean()
s=0
for e in range(EP):
    np.random.shuffle(tr);m.train();ls=0
    for i in range(len(tr)//B):
        x,y=hole(tr[i*B:i*B+B],True);l=verlust(m(x),y);o.zero_grad();l.backward();o.step();sch.step();ls+=l.item();s+=1
        if s%50==0:print(s,st,round(ls/(i+1),4),round(time.time()-t),flush=True)
    m.eval();iu=[]
    with torch.no_grad():
        for i in range(0,200,25):x,y=hole(va[i:i+25],False);p=m(x)>0;y=y>0;iu.append(((p&y).sum((0,2,3))/(p|y).sum((0,2,3))).numpy())
    print('Runde',e,'IoU Teil/Kern',np.mean(iu,0),round(time.time()-t),flush=True);torch.save(m.state_dict(),'finder.pt')
