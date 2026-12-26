# Gleiche Szene aus 8 Blickwinkeln wie beim Filmen: hilft Mehrfachsehen?
import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
import numpy as np,gen,cv2;cv2.setNumThreads(0)
from multiprocessing import Process
BL=[(0.,0.)]+[(t*np.cos(a),t*np.sin(a)) for t,a in((.25,.3),(.35,2.4),(.3,4.4),(.6,1.2),(.6,3.3),(.6,5.4),(.8,0.))]
def lauf(w,N=45):
    W,T=gen.texturen();A=[];Y=[];g=gen.G(1,W,T)
    for i in range(N):
        B={}
        for v,b in enumerate(BL):
            g.r=np.random.default_rng(880000+w*1000+i);g.blick=b;g.kamera=np.random.default_rng(5*i+v+w*7777)
            z=g.szene()
            if z is None:break
            O,I,D,info,_=z
            for j,(k,c) in enumerate(info):
                ys,xs=np.nonzero(I==j)
                if len(xs)<30 or k>=len(gen.KL):continue
                x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max()
                if x0<=1 or y0<=1 or x1>=798 or y1>=798:continue
                e=max(x1-x0,y1-y0)+1;q=e*1.2+1.5/.25;M=np.array([[112/q,0,56-(x0+x1)/2*112/q],[0,112/q,56-(y0+y1)/2*112/q]])
                B.setdefault(j,[]).append((v,cv2.warpAffine(O if q<224 else cv2.blur(O,(int(q/112),)*2),M,(112,112),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE),k,c,q*.25))
        for j,l in B.items():
            if len(l)==len(BL):A.append(np.stack([x[1] for x in l]));Y.append([(x[2],x[3],x[4]) for x in l])
        if i%20==0:print(w,i,len(A),flush=True)
    np.savez(f'm{w}.npz',A=np.stack(A),Y=np.array(Y,'f4'))
if __name__=='__main__':
    P=[Process(target=lauf,args=(w,)) for w in range(4)];[p.start() for p in P];[p.join() for p in P]
