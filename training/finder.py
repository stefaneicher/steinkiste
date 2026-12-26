"""Trainiert den Finder: Bodenkarte (1.6 px/mm) -> Teilfläche, Teilkern und Weg zur Teilmitte.
finder.py Kerne Runden [Startgewichte] [Lernrate]"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import torch,torch.nn.functional as F,numpy as np,cv2,time,random
from netze import *
def ziele(I):
    """Teilnummern 320x320 -> Teil, Kern (ohne Naht zu Nachbarn), Weg zur Mitte, alles 160x160"""
    fg=I>=0;d=np.zeros_like(fg);d[:,1:]|=I[:,1:]!=I[:,:-1];d[:,:-1]|=I[:,1:]!=I[:,:-1];d[1:]|=I[1:]!=I[:-1];d[:-1]|=I[1:]!=I[:-1]
    k=fg&(cv2.dilate(d.astype('u1'),np.ones((3,3),'u1'))==0);J=I[::2,::2];y,x=np.nonzero(J>=0);w=np.zeros((2,160,160),'f4');naht=cv2.dilate((d&fg).astype('u1'),np.ones((5,5),'u1'))[::2,::2]
    if len(x):
        i=J[y,x];n=i.max()+1;x0,y0=np.full((2,n),1e9);x1,y1=np.full((2,n),-1e9);np.minimum.at(x0,i,x);np.minimum.at(y0,i,y);np.maximum.at(x1,i,x);np.maximum.at(y1,i,y);w[0,y,x]=((x0+x1)/2)[i]-x;w[1,y,x]=((y0+y1)/2)[i]-y
    return np.concatenate([np.stack([fg[::2,::2],k[::2,::2],naht]).astype('f4'),w/32])
def verlust(p,y):
    b=F.binary_cross_entropy_with_logits(p[:,:2],y[:,:2],pos_weight=torch.tensor([1.,2.]).view(1,2,1,1),reduction='none');b=(b*(1+2*y[:,2:3])).mean();q=p[:,:2].sigmoid();t=y[:,:2]
    w=((p[:,2:]-y[:,3:]).abs().sum(1)*y[:,0]).sum()/(y[:,0].sum()+1);return b+(1-(2*(q*t).sum((0,2,3))+1)/((q+t).sum((0,2,3))+1)).mean()+1.5*w
if __name__=='__main__':
    torch.set_num_threads(int(sys.argv[1]));EP=float(sys.argv[2]);torch.manual_seed(1);np.random.seed(1);cv2.setNumThreads(1);Z=[np.load(f'data/s{w}.npz') for w in range(4)];q=len(Z[0]['I']);n=4*q;A=np.empty((n,320,320,3),'u1');I=np.empty((n,320,320),'i2')
    for w,z in enumerate(Z):A[w*q:w*q+q]=z['A'];I[w*q:w*q+q]=z['I']
    pr=np.random.permutation(n);va=pr[:200];tr=pr[200:];print(n,flush=True)
    def hole(ix,aug):
        X=[];Y=[]
        for i in ix:
            a,b=A[i],I[i]
            if aug:
                k=random.randrange(4);a,b=np.rot90(a,k),np.rot90(b,k)
                if random.random()<.5:a,b=a[:,::-1],b[:,::-1]
            X.append(np.ascontiguousarray(a));Y.append(ziele(np.ascontiguousarray(b)))
        x=torch.from_numpy(np.stack(X)).permute(0,3,1,2).float()/255
        if aug:x=(x*(1+.5*(torch.rand(len(x),1,1,1)-.5))+.2*(torch.rand(len(x),3,1,1)-.5)).clamp(0,1)
        return x.contiguous(memory_format=torch.channels_last),torch.from_numpy(np.stack(Y))
    m=Finder().to(memory_format=torch.channels_last);LR=float(sys.argv[4]) if len(sys.argv)>4 else 2.5e-3
    if len(sys.argv)>3:
        a=torch.load(sys.argv[3]);w=m.state_dict()
        for k,v in a.items():
            if w[k].shape==v.shape:w[k].copy_(v)
            else:w[k][:len(v)].copy_(v)
    B=16;st=int(EP*(len(tr)//B));o=torch.optim.AdamW(m.parameters(),2e-3,weight_decay=.02);sch=torch.optim.lr_scheduler.OneCycleLR(o,LR,total_steps=st+1,pct_start=.1);t=time.time();s=ls=0
    while s<st:
        np.random.shuffle(tr);m.train()
        for i in range(len(tr)//B):
            x,y=hole(tr[i*B:i*B+B],True);l=verlust(m(x),y);o.zero_grad();l.backward();o.step();sch.step();ls+=l.item();s+=1
            if s%100==0:print(s,st,round(ls/100,4),round(time.time()-t),flush=True);ls=0
            if s>=st:break
        m.eval();iu=[];we=[]
        with torch.no_grad():
            for i in range(0,200,25):x,y=hole(va[i:i+25],False);q=m(x);p=q[:,:2]>0;y2=y[:,:2]>0;iu.append(((p&y2).sum((0,2,3))/(p|y2).sum((0,2,3))).numpy());we.append((((q[:,2:]-y[:,3:]).norm(dim=1)*y[:,0]).sum()/y[:,0].sum()*40).item())
        print('PRÜFUNG',s,'IoU Teil/Kern',np.mean(iu,0),'Mitte daneben',round(float(np.mean(we)),1),'mm',round(time.time()-t),flush=True);torch.save(m.state_dict(),'finder.pt')
