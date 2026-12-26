# Prüfbilder: jede Form gleich oft, neue Zufallszahlen, nie im Training
import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
import numpy as np,gen,time
from multiprocessing import Process
def lauf(w,ZIEL=10):
    W,T=gen.texturen();g=gen.G(770001+w,W,T);nk=len(gen.KL);z=np.zeros(nk,int);A=[];Y=[];t0=time.time();n1=0
    gross=np.array([min(np.sort(np.ptp(p[0][0][0].reshape(-1,3),axis=0))[1:].max() for p in V)>150 for V in g.P])
    print(w,'zu gross',gross.sum(),flush=True);z[gross]=99
    while (z<ZIEL).any() and time.time()-t0<900:
        g.q=np.where(z<ZIEL,1.,.02);g.q/=g.q.sum()
        for c,k,f,m in g.ausschnitte() or []:
            if k<nk:
                if z[k]>=ZIEL:continue
                z[k]+=1
            elif sum(1 for y in Y if y[0]==k)>400:continue
            A.append(c);Y.append((k,f,m))
        
        if len(A)//1000>n1:n1=len(A)//1000;print(w,len(A),(z<ZIEL).sum(),round(time.time()-t0),flush=True)
    np.savez(f'p{w}.npz',A=np.stack(A),Y=np.array(Y,'f4'));print(w,'fertig',len(A),(z<ZIEL).sum())
if __name__=='__main__':
    P=[Process(target=lauf,args=(w,)) for w in range(4)];[p.start() for p in P];[p.join() for p in P]
