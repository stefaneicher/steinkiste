"""Künstliches Beispielfoto mit A4-Blatt: python training/beispiel.py ausgabe.jpg wahrheit.json [Startzahl] [schwer]"""
import sys,os,json,re;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np,cv2
q=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'gen.py')).read().split("if __name__=='__main__'")[0]
q=q.replace('dichte=r.uniform(1.3,4.)','dichte=3.6').replace('if r.random()<.1:  # zusam','if False:  # zusam')
exec(compile(q,os.path.join(os.path.dirname(os.path.abspath(__file__)),'gen.py'),'exec'))
W,T=texturen();N=2400;g=G(int(sys.argv[3]) if len(sys.argv)>3 else 77,W,T,n=N,schwer=len(sys.argv)>4);p=np.array([k['n'] for k in KL],float)**.8;p[600:]=0;g.q=p/p.sum()
x0,y0=350,170;mm=.25;g.sperre=[(x0+a,y0+b,62) for a in(45,105,165) for b in range(40,290,40)];alt=g.boden
def boden():
    b=cv2.resize(cv2.resize(g.W[g.r.integers(len(g.W))],(1900,1900),interpolation=cv2.INTER_CUBIC),(N,N)).astype('f4')/255
    if g.schwer:
        if g.r.random()<.6:b=np.clip((b-b.mean((0,1)))*g.r.uniform(.4,1)+[.84,.7,.55],0,1).astype('f4')
        for _ in range(3):stoer.male(b,g.r,mm,g.T,g.bilder)
    b[int(y0/mm):int((y0+297)/mm),int(x0/mm):int((x0+210)/mm)]=.93;return b
g.boden=boden;g.male=False  # Störendes liegt schon auf dem Boden
O,I,D,info,_=g.szene(.13)
O=O[:,:,::-1];o=[]
for i,(k,c) in enumerate(info):
    y,x=np.nonzero(I==i)
    if len(x)>40:o.append(dict(form=int(k),farbe=int(c),x=float((x.min()+x.max())/2*mm-x0),y=float((y.min()+y.max())/2*mm-y0),rand=bool(x.min()<8 or y.min()<8 or x.max()>N-9 or y.max()>N-9)))
B,H=2000,1900;M=cv2.getPerspectiveTransform(np.float32([[60,120],[N-60,120],[N-1,N-40],[1,N-40]]),np.float32([[0,0],[B,0],[B,H],[0,H]]))
cv2.imwrite(sys.argv[1],cv2.warpPerspective(O,M,(B,H),flags=cv2.INTER_AREA),[1,82]);json.dump(o,open(sys.argv[2],'w'));print(len(o),'Teile')
