"""Trainiert das Massnetz: Ausschnitt eines Teils -> Kantenlänge in mm, nur nach Aussehen. Damit geht es auch ohne A4-Blatt."""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import torch,torch.nn as nn,torch.nn.functional as F,numpy as np,time,random,copy,timm,cv2,threading,queue
from netze import *
STUFEN=48;UNTEN,OBEN=np.log(5.),np.log(180.);STUFE=(OBEN-UNTEN)/(STUFEN-1)
class Massnetz(nn.Module):
    """Ausschnitt 112x112 (0..1) -> Logits über 48 Stufen von log(Kantenlänge mm), 5 bis 180 mm"""
    def __init__(s):
        super().__init__();s.b=timm.create_model('mobilenetv4_conv_small',num_classes=0,global_pool='avg');s.d=nn.Dropout(.15);s.g=nn.Linear(1280,STUFEN)
        s.register_buffer('mu',torch.tensor([.485,.456,.406]).view(1,3,1,1));s.register_buffer('sd',torch.tensor([.229,.224,.225]).view(1,3,1,1))
    def forward(s,x):return s.g(s.d(s.b((x-s.mu)/s.sd)))
def ziel(mm):
    p=(torch.log(mm)-UNTEN)/STUFE;d=torch.arange(STUFEN)[None]-p[:,None];w=torch.exp(-.5*(d/.9)**2);return w/w.sum(1,keepdim=True)
def bild(a):return torch.from_numpy(np.ascontiguousarray(a)).permute(0,3,1,2).float().div_(255)
def aug(x,mm):
    n=len(x);x=torch.rot90(x,random.randrange(4),(2,3));f=torch.exp((torch.rand(n)-.35)*.5);v=(torch.rand(n,2)-.5)*.16 # ungenauer Zuschnitt: Kasten zu gross, zu klein, verschoben
    t=torch.zeros(n,2,3);t[:,0,0]=f;t[:,1,1]=f;t[:,:,2]=v;x=F.grid_sample(x,F.affine_grid(t,x.shape,align_corners=False),padding_mode='border',align_corners=False)
    x=(x-.5)*(1+.5*(torch.rand(n,1,1,1)-.5))+.5;x=x*(1+.4*(torch.rand(n,1,1,1)-.5))+.14*(torch.rand(n,3,1,1)-.5)
    if random.random()<.4:x=F.interpolate(F.interpolate(x,scale_factor=random.uniform(.3,.9),mode='bilinear',antialias=True),size=(112,112),mode='bilinear') # unscharf, damit Schärfe nicht die Grösse verrät
    if random.random()<.3:x=x+torch.randn_like(x)*random.uniform(0,.05)
    return x.clamp_(0,1).contiguous(memory_format=torch.channels_last),mm*f
if __name__=='__main__':
    torch.set_num_threads(4);ZEIT=float(sys.argv[1])*60;LR=float(sys.argv[2]);torch.manual_seed(4);random.seed(4)
    X=[np.memmap(f'data/c{w}.bin','u1','r') for w in range(4)];Z=[np.load(f'data/y{w}.npz') for w in range(4)];Y=[z['Y'][:,:3] for z in Z];E=[z['E'] for z in Z];VA=1000;B=128;cv2.setNumThreads(1)
    def lies(w,i):return cv2.resize(cv2.imdecode(np.asarray(X[w][E[w][i]:E[w][i+1]]),1),(112,112),interpolation=cv2.INTER_AREA)[...,::-1]
    AL=np.concatenate([np.stack([np.full(len(k),w),k],1) for w,y in enumerate(Y) for k in [np.flatnonzero(y[:,0]<=1000)] for k in [k[k>=VA]]]);Q=queue.Queue(8)
    def fuelle():
        g=np.random.default_rng()
        while True:
            for j in np.split(g.permutation(len(AL))[:len(AL)//B*B],len(AL)//B):Q.put((np.stack([lies(w,i) for w,i in AL[j]]),np.array([Y[w][i,2] for w,i in AL[j]],'f4')))
    [threading.Thread(target=fuelle,daemon=True).start() for _ in range(2)]
    m=Massnetz().to(memory_format=torch.channels_last);m.b.load_state_dict({a[2:]:b for a,b in torch.load('namen.pt').items() if a.startswith('b.')});ema=copy.deepcopy(m).eval();o=torch.optim.AdamW(m.parameters(),LR,weight_decay=.03);t0=time.time();s=0;ls=0
    def pruefe():
        torch.manual_seed(9);e=[]
        with torch.no_grad():
            for w in range(4):
                y=torch.from_numpy(Y[w][:VA]);k=y[:,0]<1000;x,g=bild(np.stack([lies(w,i) for i in range(VA)]))[k],y[k,2];p=torch.cat([ema(q.contiguous(memory_format=torch.channels_last)).softmax(1) for q in x.split(200)]);e.append(((p*torch.arange(STUFEN)).sum(1)*STUFE+UNTEN-torch.log(g)).abs())
        e=torch.cat(e);return f'Fehler Mitte {100*(e.median().exp()-1):.1f} %, drei Viertel unter {100*(e.quantile(.75).exp()-1):.1f} %'
    while (z:=(time.time()-t0)/ZEIT)<1:
        z=min(1,(time.time()-t0)/ZEIT);lr=LR*min(1,s/80)*(.5+.5*np.cos(np.pi*z))+1e-6
        for g in o.param_groups:g['lr']=lr
        xb,yb=Q.get();x,g=aug(bild(xb),torch.from_numpy(yb));l=-(ziel(g)*m(x).log_softmax(1)).sum(1).mean();o.zero_grad();l.backward();torch.nn.utils.clip_grad_norm_(m.parameters(),5.);o.step();s+=1;ls+=l.item()
        with torch.no_grad():
            d=min(.998,(1+s)/(10+s))
            for a,b in zip(ema.state_dict().values(),m.state_dict().values()):
                if a.dtype.is_floating_point:a.lerp_(b,1-d)
                else:a.copy_(b)
        if s%100==0:print(s,round(ls/100,3),round(time.time()-t0),flush=True);ls=0
        if s%600==0:print('PRÜFUNG',pruefe(),flush=True);torch.save(ema.state_dict(),'mass.pt')
    print('PRÜFUNG',s,pruefe(),flush=True);torch.save(ema.state_dict(),'mass.pt')
