"""Erzeugt Trainingsszenen: Teile auf einem Boden, entzerrt von oben, mit Schatten und Kamerafehlern."""
import numpy as np,ctypes,pickle,json,cv2,sys,os,time
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)));cv2.setNumThreads(1)
from lage import poses  # stabile Liegepositionen
import stoer
L=ctypes.CDLL(os.path.join(os.path.dirname(os.path.abspath(__file__)),'sz.so'));f=lambda d:np.ctypeslib.ndpointer(d,flags='C')
L.szene.argtypes=[f('f4'),f('i4'),f('i4'),ctypes.c_int,ctypes.c_int]+[ctypes.c_float]*5+[f('f4'),f('f4'),f('i4'),f('i2'),f('f4')]
KJ=json.load(open('data/klassen.json'));KL,FB=KJ['klassen'],KJ['farben'];FI={c['id']:i for i,c in enumerate(FB)}
RGB=np.array([[int(c['rgb'][i:i+2],16) for i in(0,2,4)] for c in FB],'f4')/255;TR=np.array([c['trans'] for c in FB])
LDC={0:(.05,.05,.05),256:(.07,.07,.07),7:(.6,.6,.58),8:(.4,.4,.4),71:(.63,.65,.66),72:(.42,.43,.41),15:(.95,.95,.95),4:(.75,.1,.1),1:(0,.3,.7),14:(.95,.8,.1),383:(.8,.8,.8),494:(.8,.8,.8)}
def lade():
    if os.path.exists('data/posen.pkl'):return pickle.load(open('data/posen.pkl','rb'))
    N=pickle.load(open('data/netze.pkl','rb'));o=[]
    for k in KL:
        v=[]
        for i in k['formen']:
            T,c=N[i];c=np.where(np.isin(c,(24,16)),16,c)
            ps=[(np.ascontiguousarray((T@F.T).astype('f4')),w) for F,w in poses(T.astype('f8'))]
            v.append((ps,c.astype('i4')))
        o.append(v)
    pickle.dump(o,open('data/posen.pkl','wb'));return o
def texturen(n=420):
    import pyarrow.parquet as pq
    t=pq.read_table('data/tex.parquet').to_pylist();k=[x for x in t if isinstance(x.get('image'),dict)];T=[];W=[]
    for x in k:
        s=' '.join(str(v) for q,v in x.items() if q!='image').lower();im=cv2.imdecode(np.frombuffer(x['image']['bytes'],'u1'),1)
        if im is None:continue
        im=cv2.resize(im,(512,512))[...,::-1].copy();(W if any(w in s for w in('wood','floor','plank','parquet')) else T).append(im)
    return W,T
class G:
    def __init__(s,seed,W=None,T=None,px=.25,n=800,extra=(),schwer=True):
        s.r=np.random.default_rng(seed);s.P=lade();s.W,s.T=(W,T) if W is not None else texturen();s.px=px;s.n=n;s.extra=list(extra)
        q=np.array([k['n'] for k in KL],float)**.35;s.q=q/q.sum()
        s.blick=s.kamera=None;s.merk={}  # für Prüfungen: gleiche Szene aus festem Blickwinkel, mit eigenem Kamerazufall
        s.sperre=[];s.schwer=schwer;s.male=True;p=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../web/daten/teile.webp');s.bilder=cv2.imread(p,-1) if os.path.exists(p) else None
    def boden(s):
        r=s.r;n=s.n;u=r.random()
        if s.extra and u<.12:t=s.extra[r.integers(len(s.extra))]
        elif u<.6:t=s.W[r.integers(len(s.W))]
        elif u<.75:t=s.T[r.integers(len(s.T))]
        else:
            c=r.uniform(90,255,3)*r.uniform(.8,1) if r.random()<.5 else np.full(3,r.uniform(150,250));return np.clip(np.full((n,n,3),c)+cv2.GaussianBlur(r.normal(0,1,(n,n,3)).astype('f4'),(0,0),r.uniform(1,8))*r.uniform(0,25),0,255).astype('f4')/255
        z=r.uniform(.5,1.6);M=cv2.getRotationMatrix2D((256,256),r.uniform(0,360),z*n/512*1.0);M[:,2]+=r.uniform(-300,300,2)+(n-512)/2
        o=cv2.warpAffine(t,M,(n,n),borderMode=cv2.BORDER_REFLECT).astype('f4')/255;g=r.uniform(.6,1.5)
        o=np.clip(o,0,1)**g
        u=r.random()
        if u<.25:o=o*.6+.4*r.uniform(.4,.95)   # heller, flauer Boden
        elif u<.5 and s.schwer:o=np.clip((o-o.mean((0,1)))*r.uniform(.3,1)+np.array([r.uniform(.7,.95),r.uniform(.58,.85),r.uniform(.42,.75)]),0,1).astype('f4')   # helles Holz
        return o
    def szene(s,dicht=None):
        r=s.r;n=s.n;mm=n*s.px;tri=[];tc=[];off=[0];info=[];inst=[];far=[];kreise=list(s.sperre);ziel=r.uniform(.1,.55) if dicht is None else dicht;fl=0;v=0
        sicht=min(abs(r.normal(0,.38)),.95);w=r.uniform(0,6.283);sx,sy=s.blick if s.blick is not None else (sicht*np.cos(w),sicht*np.sin(w))
        eng=r.uniform(.72,1.05);B=s.boden();stoer_=stoer.male(B,r,s.px,s.T,s.bilder) if s.schwer and s.male and r.random()<.75 else np.zeros((n,n),bool);bm=B.mean((0,1));naeh=np.argsort(np.abs(RGB-bm).sum(1)+9*TR)[:6];anleg=s.schwer and r.random()<.4;huellen=[]
        while fl<ziel*mm*mm and v<160:
            v+=1;k=int(r.choice(len(KL),p=s.q));V=s.P[k];ps,c=V[0 if len(V)==1 or r.random()<.7 else 1]
            T=ps[r.choice(len(ps),p=[(x[1]+.12)/(1+.12*len(ps)) for x in ps])][0];a=r.uniform(0,6.283);R=np.array([[np.cos(a),-np.sin(a),0],[np.sin(a),np.cos(a),0],[0,0,1]],'f4')
            T=T@R.T;q=T.reshape(-1,3);lo,hi=q.min(0),q.max(0);e=hi-lo
            if max(e[:2])>mm*.75:continue
            rad=np.hypot(*(q[:,:2]-(lo+hi)[:2]/2).T).max();x,y=r.uniform(-.05,1.05,2)*mm
            if anleg:  # Teile dürfen sich berühren: nach Umriss statt nach Kreis prüfen
                P=cv2.convexHull(q[:,:2]-(lo+hi)[:2]/2)[:,0].astype('f4');stoss=lambda x,y,l:any(np.hypot(x-X,y-Y)<rad+R2 and cv2.intersectConvexConvex(P+np.float32([x,y]),Q)[0]>1. for X,Y,R2,Q in l)
                if huellen and r.random()<.5:
                    j=huellen[r.integers(len(huellen))];b=r.uniform(0,6.283);t0,t1=0.,j[2]+rad
                    for _ in range(9):t=(t0+t1)/2;t0,t1=(t,t1) if stoss(j[0]+t*np.cos(b),j[1]+t*np.sin(b),[j]) else (t0,t)
                    t1+=r.uniform(0,.8);x,y=j[0]+t1*np.cos(b),j[1]+t1*np.sin(b)
                if stoss(x,y,huellen) or any(np.hypot(x-X,y-Y)<rad+R2 for X,Y,R2 in s.sperre):continue
                huellen.append((x,y,rad,P+np.float32([x,y])))
            elif any(np.hypot(x-X,y-Y)<(rad+R2)*eng for X,Y,R2 in kreise):continue
            kreise.append((x,y,rad));T=T+np.array([x,y,0],'f4')-np.array([*(lo+hi)[:2]/2,lo[2]],'f4');tri.append(T);tc.append(c);off.append(off[-1]+len(T))
            fa=KL[k]['farben'];p=np.array([m**.5 if cc in FI else 0 for cc,m in fa]);col=FI[fa[r.choice(len(fa),p=p/p.sum())][0]] if r.random()<.75 and p.sum()>0 else int(r.integers(len(FB)))
            if s.schwer and r.random()<.1:col=int(naeh[r.integers(6)])   # fast wie der Boden
            info.append((k,col));inst.append(len(info)-1);far.append(col);fl+=4*rad*rad*.5
            if r.random()<.1:  # zusammengesteckt: weitere Teile obendrauf
                top=float(e[2])
                for _ in range(int(r.integers(1,4))):
                    k2=int(r.choice(len(KL),p=s.q));ps2,c2=s.P[k2][0];T2=ps2[0][0]
                    if np.ptp(T2.reshape(-1,3),axis=0).max()>80:continue
                    a2=a+r.integers(4)*np.pi/2;T2=T2@np.array([[np.cos(a2),-np.sin(a2),0],[np.sin(a2),np.cos(a2),0],[0,0,1]],'f4').T;q2=T2.reshape(-1,3);l2,h2=q2.min(0),q2.max(0)
                    o2=r.uniform(-.7,.7,2)*e[:2]/2;tri.append((T2+np.array([x+o2[0],y+o2[1],top-1.6],'f4')-np.array([*(l2+h2)[:2]/2,l2[2]],'f4')).astype('f4'));tc.append(c2);off.append(off[-1]+len(T2))
                    inst.append(len(info)-1);far.append(int(r.integers(len(FB))));info[-1]=(len(KL),col);top+=float(h2[2]-l2[2])*r.integers(0,2)
        if not tri:return None
        N=n;D=np.empty((N,N),'f4');NN=np.empty((N,N,3),'f4');I=np.empty((N,N),'i4');C=np.empty((N,N),'i2');VS=np.empty((N,N),'f4')
        hart=s.schwer and r.random()<.3;la=r.uniform(0,6.283);lt=r.uniform(.2,1.9);lx,ly=lt*np.cos(la),lt*np.sin(la);s.merk=dict(neigung=float(np.hypot(sx,sy)),licht=float(lt),hart=bool(hart),nah=bool(anleg),mensch=False,schleier=False,wackel=False)
        L.szene(np.concatenate(tri),np.concatenate(tc),np.array(off,'i4'),len(tri),N,s.px,sx,sy,lx,ly,D,NN,I,C,VS)
        fg=I>=0;s.stoer=stoer_&~fg;cols=np.array(far);A=np.empty((N,N,3),'f4');J=RGB*r.uniform(.94,1.06,(len(RGB),3));A[fg]=J[cols[I[fg]]]
        for c in np.unique(C[fg]):
            if c!=16:A[fg&(C==c)]=LDC.get(int(c),(.5,.5,.5))
        A[~fg]=B[~fg];A=np.clip(A,0,1)**2.2
        l=np.array([lx,ly,1])/np.sqrt(lt*lt+1);nl=np.maximum(NN@l.astype('f4'),0);VS=cv2.GaussianBlur(VS,(0,0),r.uniform(.6,2.5 if hart else 7))
        amb=r.uniform(.08,.3) if hart else r.uniform(.12,.7);h=np.array([-sx,-sy,1]);h/=np.linalg.norm(h);h=h+l;h/=np.linalg.norm(h);sp=np.maximum(NN@h.astype('f4'),0)**r.uniform(15,60)*r.uniform(0,.5)*fg*VS
        ao=1-.35*cv2.GaussianBlur(fg.astype('f4'),(0,0),3/s.px)*(~fg)
        O=A*((amb*ao*(.75+.25*NN[...,2]))+(1-amb)*1.25*nl*VS)[...,None]+sp[...,None]
        tr=np.zeros((N,N),bool);tr[fg]=TR[cols[I[fg]]]&(C[fg]==16)
        if tr.any():
            bo=(B**2.2)*((amb+(1-amb)*np.maximum(VS,.6)))[...,None];O[tr]=.45*O[tr]+.55*bo[tr]*(.4+.6*J[cols[I[tr]]])+sp[tr][:,None]*.3
        if s.schwer and r.random()<.2:  # Schatten einer Person oder eines Möbels
            k=stoer.flaeche(r,N,s.px,r.uniform(60,300));s.merk['mensch']=True;O*=1-r.uniform(.2,.65)*cv2.GaussianBlur(k,(0,0),r.uniform(1,30))[...,None]
        if hart:  # Lampe: heller Fleck, warmes Licht, Schleier über dunklen Teilen
            yy,xx=np.mgrid[:N,:N].astype('f4')/N;x,y=r.uniform(-.5,1.5,2);O*=(r.uniform(.5,.9)+r.uniform(.3,1.1)*np.exp(-((xx-x)**2+(yy-y)**2)/r.uniform(.3,1.5)))[...,None]
        if s.schwer and r.random()<.35:s.merk['schleier']=True;v=r.uniform(.01,.13);O=O*(1-v)+v*np.array([1,.95,.85],'f4')*fg[...,None]+v*.5*(~fg)[...,None]*O
        # Kamera: Licht, Weissabgleich, Unschärfe, Rauschen, JPEG
        if s.kamera is not None:r=s.kamera
        g=1+r.uniform(-.35,.35)*np.linspace(-1,1,N)[None,:,None]+r.uniform(-.35,.35)*np.linspace(-1,1,N)[:,None,None]
        O=O*g.astype('f4')*r.uniform(.65,1.35)*np.array([r.uniform(.9,1.15),1,r.uniform(.75,1.1)],'f4');O=np.clip(O,0,1.3);O=np.minimum(O,1)**(1/2.2);s.merk['hell']=float(O.mean())
        if r.random()<.6:O=np.clip((O-.5)*r.uniform(.85,1.3)+.5,0,1)
        dichte=r.uniform(1.3,4.);s.merk['dichte']=dichte;k=dichte*s.px
        if k<1:O=cv2.resize(O,None,fx=k,fy=k,interpolation=cv2.INTER_AREA)
        if r.random()<.5:O=cv2.GaussianBlur(O,(0,0),r.uniform(.3,1.1))
        if r.random()<.3:u=cv2.GaussianBlur(O,(0,0),1.2);O=np.clip(O+(O-u)*r.uniform(.3,1.5),0,1)
        if s.schwer and r.random()<.12:  # verwackelt
            s.merk['wackel']=True;l=int(r.integers(3,8));K=cv2.warpAffine(np.repeat((np.arange(l)==l//2)[None].astype('f4'),l,0),cv2.getRotationMatrix2D((l//2,l//2),r.uniform(0,180),1),(l,l));O=cv2.filter2D(O,-1,K/K.sum())
        O=np.clip(O*255+r.normal(0,r.uniform(0,6),O.shape),0,255).astype('u1')
        if r.random()<.7:O=cv2.imdecode(cv2.imencode('.jpg',O[...,::-1],[1,int(r.integers(45,95))])[1],1)[...,::-1]
        O=cv2.resize(O,(N,N),interpolation=cv2.INTER_LINEAR)
        I=np.where(I>=0,np.array(inst,'i4')[I],-1)
        return O,I,D,info,(sx,sy)
    def ausschnitte(s,sz=112):
        z=s.szene()
        if z is None:return None
        O,I,D,info,sh=z;out=[];N=s.n;ys,xs=np.nonzero(I>=0);ids=I[ys,xs];o=np.argsort(ids,kind='stable');ids,ys,xs=ids[o],ys[o],xs[o];b=np.searchsorted(ids,np.arange(len(info)+1))
        for i,(k,c) in enumerate(info):
            x,y=xs[b[i]:b[i+1]],ys[b[i]:b[i+1]]
            if len(x)<30:continue
            x0,x1,y0,y1=x.min(),x.max(),y.min(),y.max()
            if x0<=1 or y0<=1 or x1>=N-2 or y1>=N-2:continue
            e=max(x1-x0,y1-y0)+1;q=e*s.r.uniform(1.08,1.4)+s.r.uniform(0,3)/s.px;cx,cy=(x0+x1)/2+s.r.normal(0,.03)*e,(y0+y1)/2+s.r.normal(0,.03)*e
            M=np.array([[sz/q,0,sz/2-cx*sz/q],[0,sz/q,sz/2-cy*sz/q]]);cr=cv2.warpAffine(O if q<sz*2 else cv2.blur(O,(int(q/sz),)*2),M,(sz,sz),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
            out.append((cr,k,c,q*s.px*s.r.normal(1,.02)))
        if s.stoer.any():  # Dinge, die keine Steine sind, eng umrahmt wie vom Finder
            m,_,st,ce=cv2.connectedComponentsWithStats(s.stoer.astype('u1'));w=[j for j in range(1,m) if st[j,4]>60];s.r.shuffle(w)
            for j in w[:2]:
                e=max(st[j,2:4]);z=1. if e*s.px<70 else s.r.uniform(.15,1);q=max(e*z*s.r.uniform(1.05,1.5),24);ys2,xs2=(ce[j][1],ce[j][0]) if z==1 else (st[j,1]+s.r.random()*st[j,3],st[j,0]+s.r.random()*st[j,2])
                if (I[max(int(ys2-q/3),0):int(ys2+q/3)+1,max(int(xs2-q/3),0):int(xs2+q/3)+1]>=0).mean()>.02 or not(q/3<xs2<N-q/3 and q/3<ys2<N-q/3):continue
                M=np.array([[sz/q,0,sz/2-xs2*sz/q],[0,sz/q,sz/2-ys2*sz/q]]);out.append((cv2.warpAffine(O if q<sz*2 else cv2.blur(O,(int(q/sz),)*2),M,(sz,sz),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE),len(KL)+1,0,q*s.px))
        if s.r.random()<.7:  # leerer Boden oder Schatten
            for _ in range(20):
                q=int(s.r.integers(24,200));x,y=s.r.integers(0,N-q,2);w=I[y:y+q,x:x+q]
                if (w[q//6:-q//6,q//6:-q//6]>=0).any():continue
                if s.stoer.any() and not s.stoer[y:y+q,x:x+q].any() and _<17:continue   # lieber etwas, das kein Stein ist
                out.append((cv2.resize(O[y:y+q,x:x+q],(sz,sz),interpolation=cv2.INTER_AREA if q>sz else cv2.INTER_LINEAR),len(KL)+1,0,q*s.px));break
        return out
if __name__=='__main__':
    W,T=texturen();print(len(W),len(T));g=G(5,W,T);t=time.time()
    ims=[g.szene()[0] for _ in range(6)];print((time.time()-t)/6,'s/Szene');cv2.imwrite('sz.png',np.vstack([np.hstack(ims[:3]),np.hstack(ims[3:])])[...,::-1])
    t=time.time();c=[]
    while len(c)<96:c+=g.ausschnitte()
    print((time.time()-t)/len(c),'s/Ausschnitt');cv2.imwrite('cr.png',np.vstack([np.hstack([c[i*12+j][0] for j in range(12)]) for i in range(8)])[...,::-1])
