import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import gen,numpy as np,cv2,os,time,glob
from multiprocessing import Process
# Eigene Fotos leerer Böden (EIGENE_BOEDEN=Ordner) machen die Böden echter
EX=[cv2.resize(cv2.imread(p)[...,::-1],(512,512),interpolation=cv2.INTER_CUBIC) for p in sorted(glob.glob(os.environ.get('EIGENE_BOEDEN','')+'/*.jpg'))] if os.environ.get('EIGENE_BOEDEN') else []
def crops(w,n):
    W,T=gen.texturen();g=gen.G(1000+w+int(os.environ.get('SEED','0')),W,T,extra=EX);A=np.lib.format.open_memmap(f'data/c{w}.npy','w+','u1',(n,112,112,3));Y=np.zeros((n,3),'f4');i=0
    while i<n:
        for c,k,f,s in g.ausschnitte() or []:
            if i<n:A[i]=c;Y[i]=k,f,s;i+=1
    A.flush();np.save(f'data/y{w}.npy',Y)
def scenes(w,n):
    W,T=gen.texturen();g=gen.G(5000+w,W,T,extra=EX);sz=320;A=np.zeros((n,sz,sz,3),'u1');I=np.zeros((n,sz,sz),'i2')
    for i in range(n):
        o=None
        while o is None:o=g.szene(g.r.uniform(.02,.6))
        # 1.6 px je mm: 800*.25=200 mm -> 320 px
        A[i]=cv2.resize(o[0],(sz,sz),interpolation=cv2.INTER_AREA);I[i]=cv2.resize(o[1].astype('i2'),(sz,sz),interpolation=cv2.INTER_NEAREST)
    np.savez(f'data/s{w}.npz',A=A,I=I)
if __name__=='__main__':
    f,n=(crops,int(sys.argv[2])) if sys.argv[1]=='c' else (scenes,int(sys.argv[2]));t=time.time()
    P=[Process(target=f,args=(w,n)) for w in range(4)];[p.start() for p in P];[p.join() for p in P];print('fertig',time.time()-t)
