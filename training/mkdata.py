"""Trainingsdaten erzeugen: mkdata.py c|s Anzahl [Prozess-Startnummer]. Ausschnitte liegen als JPEG hintereinander (c0.bin, Grenzen und Werte in y0.npz)."""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
for k in('OMP_NUM_THREADS','OPENBLAS_NUM_THREADS','MKL_NUM_THREADS'):os.environ.setdefault(k,'1')   # vier Prozesse, je ein Kern
import gen,numpy as np,cv2,time,glob;cv2.setNumThreads(1)
from multiprocessing import Process
# Eigene Fotos leerer Böden (EIGENE_BOEDEN=Ordner) machen die Böden echter
EX=[cv2.resize(cv2.imread(p)[...,::-1],(512,512),interpolation=cv2.INTER_CUBIC) for p in sorted(glob.glob(os.environ.get('EIGENE_BOEDEN','')+'/*.jpg'))] if os.environ.get('EIGENE_BOEDEN') else []
SEED=int(os.environ.get('SEED','0'))
def crops(w,n):
    W,T=gen.texturen();g=gen.G(1000+w+SEED,W,T,extra=EX);Y=[];E=[0]
    with open(f'data/c{w}.bin','wb') as D:
        while len(Y)<n:
            for c,*y in g.ausschnitte() or []:b=cv2.imencode('.jpg',c[...,::-1],[1,93])[1];D.write(b);E.append(E[-1]+len(b));Y.append(y)
            if g.r.random()<.02 or len(Y)>=n:D.flush();np.savez(f'data/y{w}.tmp.npz',Y=np.array(Y,'f4'),E=np.array(E));os.replace(f'data/y{w}.tmp.npz',f'data/y{w}.npz')
def scenes(w,n):
    W,T=gen.texturen();g=gen.G(5000+w+SEED,W,T,extra=EX);sz=320;A=np.zeros((n,sz,sz,3),'u1');I=np.zeros((n,sz,sz),'i2')
    for i in range(n):
        o=None
        while o is None:o=g.szene(g.r.uniform(.02,.6))
        # 1.6 px je mm: 800*.25=200 mm -> 320 px
        A[i]=cv2.resize(o[0],(sz,sz),interpolation=cv2.INTER_AREA);I[i]=cv2.resize(o[1].astype('i2'),(sz,sz),interpolation=cv2.INTER_NEAREST)
    np.savez(f'data/s{w}.npz',A=A,I=I)
if __name__=='__main__':
    f,n=(crops,int(sys.argv[2])) if sys.argv[1]=='c' else (scenes,int(sys.argv[2]));t=time.time()
    P=[Process(target=f,args=(w,n)) for w in range(4)];[p.start() for p in P];[p.join() for p in P];print('fertig',time.time()-t)
