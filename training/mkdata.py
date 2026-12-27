"""Trainingsdaten erzeugen: mkdata.py c|s Anzahl. Ausschnitte (c) und Szenen (s) liegen als JPEG hintereinander, Grenzen und Werte in y0.npz und s0.npz."""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
for k in('OMP_NUM_THREADS','OPENBLAS_NUM_THREADS','MKL_NUM_THREADS'):os.environ.setdefault(k,'1')   # vier Prozesse, je ein Kern
import gen,numpy as np,cv2,time,glob;cv2.setNumThreads(1)
from multiprocessing import Process
# Eigene Fotos leerer Böden (EIGENE_BOEDEN=Ordner) machen die Böden echter
EX=[cv2.resize(cv2.imread(p)[...,::-1],(512,512),interpolation=cv2.INTER_CUBIC) for p in sorted(glob.glob(os.environ.get('EIGENE_BOEDEN','')+'/*.jpg'))] if os.environ.get('EIGENE_BOEDEN') else []
SEED=int(os.environ.get('SEED','0'))
def crops(w,n):
    W,T=gen.texturen();g=gen.G(1000+w+SEED,W,T,extra=EX);g.haufen=float(os.environ.get('HAUFEN',g.haufen));g.kiste=float(os.environ.get('KISTE',g.kiste));Y=[];E=[0]   # Anteil Haufen und volle Kisten
    with open(f'data/c{w}.bin','wb') as D:
        while len(Y)<n:
            for c,*y in g.ausschnitte() or []:b=cv2.imencode('.jpg',c[...,::-1],[1,93])[1];D.write(b);E.append(E[-1]+len(b));Y.append(y)
            if g.r.random()<.02 or len(Y)>=n:D.flush();np.savez(f'data/y{w}.tmp.npz',Y=np.array(Y,'f4'),E=np.array(E));os.replace(f'data/y{w}.tmp.npz',f'data/y{w}.npz')
def scenes(w,n):
    """200 x 200 mm mit 3.2 Punkten je mm; Bild als JPEG, Teilnummern als PNG dahinter"""
    W,T=gen.texturen();g=gen.G(5000+w+SEED,W,T,extra=EX);g.haufen=.5;g.kiste=.3;E=[0]
    with open(f'data/s{w}.bin','wb') as D:
        for i in range(n):
            o=None
            while o is None:o=g.szene(None if g.r.random()<.6 else g.r.uniform(.02,.6))
            for b in(cv2.imencode('.jpg',cv2.resize(o[0],(640,640),interpolation=cv2.INTER_AREA)[...,::-1],[1,95])[1],cv2.imencode('.png',cv2.resize((o[1]+1).astype('u2'),(640,640),interpolation=cv2.INTER_NEAREST))[1]):D.write(b);E.append(E[-1]+len(b))
            if i%20==19 or i==n-1:D.flush();np.savez(f'data/s{w}.tmp.npz',E=np.array(E));os.replace(f'data/s{w}.tmp.npz',f'data/s{w}.npz')
if __name__=='__main__':
    f,n=(crops,int(sys.argv[2])) if sys.argv[1]=='c' else (scenes,int(sys.argv[2]));t=time.time()
    P=[Process(target=f,args=(w,n)) for w in range(4)];[p.start() for p in P];[p.join() for p in P];print('fertig',time.time()-t)
