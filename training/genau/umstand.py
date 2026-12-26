# Genauigkeit nach Licht, Winkel, Naehe: normale Zufallsszenen, Umstaende gemerkt
import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
import numpy as np,gen,json,time
from multiprocessing import Process
def lauf(w):
    W,T=gen.texturen();g=gen.G(990001+w,W,T);A=[];Y=[];M=[];t=time.time()
    while time.time()-t<150:
        for c,k,f,m in g.ausschnitte() or []:
            if k<len(gen.KL):A.append(c);Y.append((k,f,m));M.append(dict(g.merk))
    np.savez(f'u{w}.npz',A=np.stack(A),Y=np.array(Y,'f4'));json.dump(M,open(f'u{w}.json','w'));print(w,len(A))
if __name__=='__main__':
    P=[Process(target=lauf,args=(w,)) for w in range(4)];[p.start() for p in P];[p.join() for p in P]
