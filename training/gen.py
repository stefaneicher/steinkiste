"""Erzeugt Trainingsszenen: lose Teile, Haufen, Modelle und Figuren auf einem Boden, entzerrt von oben, mit Schatten und Kamerafehlern."""
import numpy as np,ctypes,pickle,json,cv2,sys,os,time
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)));cv2.setNumThreads(1)
from lage import poses,schnell  # stabile Liegepositionen
import stoer,modelle
L=ctypes.CDLL(os.path.join(os.path.dirname(os.path.abspath(__file__)),'sz.so'));f=lambda d:np.ctypeslib.ndpointer(d,flags='C')
L.szene.argtypes=[f('f4'),f('i4'),f('i4'),ctypes.c_int,ctypes.c_int]+[ctypes.c_float]*5+[f('f4'),f('f4'),f('i4'),f('i2'),f('f4')]
L.himmel.argtypes=[f('f4'),ctypes.c_int,ctypes.c_float,f('f4')];L.deckung.argtypes=[f('f4'),f('i4'),ctypes.c_int,ctypes.c_int]+[ctypes.c_float]*3+[f('i4'),f('i4')];L.hoehe.argtypes=[f('f4'),f('i4'),ctypes.c_int,ctypes.c_int,ctypes.c_float,f('f4')]
KJ=json.load(open('data/klassen.json'));KL,FB=KJ['klassen'],KJ['farben'];FI={c['id']:i for i,c in enumerate(FB)}
FN={c['name']:i for i,c in enumerate(FB)};DEUTSCH={'Gelb':'Yellow','Hautfarben hell':'Light Nougat','Schwarz':'Black'}
RGB=np.array([[int(c['rgb'][i:i+2],16) for i in(0,2,4)] for c in FB],'f4')/255;TR=np.array([c['trans'] for c in FB])
LDC={0:(.05,.05,.05),256:(.07,.07,.07),7:(.6,.6,.58),8:(.4,.4,.4),71:(.63,.65,.66),72:(.42,.43,.41),15:(.95,.95,.95),4:(.75,.1,.1),1:(0,.3,.7),14:(.95,.8,.1),383:(.8,.8,.8),494:(.8,.8,.8)}
def lade():
    # Im Bild zeigt y nach unten. Darum werden die Teile hier gespiegelt, sonst wären links und rechts vertauscht.
    if os.path.exists('data/posen.pkl'):return pickle.load(open('data/posen.pkl','rb'))
    N=pickle.load(open('data/netze.pkl','rb'));o=[]
    for k in KL:
        v=[]
        for i in k['formen']:
            T,c=N[i];T=T*np.array([1,-1,1],'f4');c=np.where(np.isin(c,(24,16)),16,c)
            ps=[(np.ascontiguousarray((T@F.T).astype('f4')),w) for F,w in poses(T.astype('f8'))]
            v.append((ps,c.astype('i4'),T.astype('f4')))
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
        s.r=np.random.default_rng(seed);s.P=lade();s.roh=[(p[0][2],p[0][1]) for p in s.P];s.W,s.T=(W,T) if W is not None else texturen();s.px=px;s.n=n;s.extra=list(extra)
        n_=np.array([k['n'] for k in KL],float);s.q=.5*n_**.4/(n_**.4).sum()+.5*n_**.85/(n_**.85).sum()   # häufige Teile öfter, seltene nie ganz selten
        s.blick=s.kamera=None;s.merk={}  # für Prüfungen: gleiche Szene aus festem Blickwinkel, mit eigenem Kamerazufall
        s.sperre=[];s.haufen=.42;s.kiste=.1;s.anteil=(.035,.09);s.sorte=None;s.schwer=schwer;s.male=True;p=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../web/daten/teile.webp');s.bilder=cv2.imread(p,-1) if os.path.exists(p) else None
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
    def farbe(s,k=None):
        r=s.r
        if s.sorte is not None and r.random()<.85:return int(s.sorte[min(int(r.exponential(len(s.sorte)*.45)),len(s.sorte)-1)])   # eine Farbe überwiegt
        if s.schwer and r.random()<.1:return int(s.naeh[r.integers(6)])   # fast wie der Boden
        if k is not None and r.random()<.75:
            fa=KL[k]['farben'];p=np.array([m**.5 if cc in FI else 0 for cc,m in fa])
            if p.sum()>0:return FI[fa[r.choice(len(fa),p=p/p.sum())][0]]
        return int(r.integers(len(FB)))
    def ding(s):
        """Ein Ding zum Hinlegen: (Dreiecke, Codes, Farben je Dreiecksblock, Blocklängen, Teilform, Farbe)"""
        r=s.r;u=r.random()
        if u<s.anteil[0]+s.anteil[1]:
            if u<s.anteil[0]:o=modelle.figur(r,lambda n=None:FN.get(DEUTSCH.get(n),14) if n else s.farbe())
            else:o=modelle.modell(r,s.roh,lambda:int(r.choice(len(KL),p=s.q)),s.farbe)
            T=np.concatenate([x[0] for x in o]);T=(T@schnell(T,r).T).astype('f4')
            return T,np.concatenate([x[1] for x in o]).astype('i4'),[x[2] for x in o],[len(x[0]) for x in o],len(KL),o[0][2]
        k=int(r.choice(len(KL),p=s.q));V=s.P[k];ps,c,_=V[0 if len(V)==1 or r.random()<.7 else 1];T=ps[r.choice(len(ps),p=[(x[1]+.12)/(1+.12*len(ps)) for x in ps])][0];f=s.farbe(k);return T,c,[f],[len(T)],k,f
    def szene(s,dicht=None):
        r=s.r;n=s.n;mm=n*s.px;tri=[];tc=[];off=[0];info=[];inst=[];far=[];kreise=list(s.sperre);ziel=r.uniform(.1,.55) if dicht is None else dicht;fl=0;v=0
        sicht=min(abs(r.normal(0,.38)),.95);w=r.uniform(0,6.283);sx,sy=s.blick if s.blick is not None else (sicht*np.cos(w),sicht*np.sin(w))
        eng=r.uniform(.72,1.05);B=s.boden();stoer_=stoer.male(B,r,s.px,s.T,s.bilder) if s.schwer and s.male and r.random()<.75 else np.zeros((n,n),bool);bm=B.mean((0,1));s.naeh=np.argsort(np.abs(RGB-bm).sum(1)+9*TR)[:6];anleg=s.schwer and r.random()<.4;huellen=[]
        kiste=s.schwer and r.random()<s.kiste;haufen=kiste or s.schwer and r.random()<s.haufen;s.sorte=None   # Kiste: ganz voll, mehrere Lagen tief
        if s.schwer and r.random()<(.7 if kiste else .45 if haufen else .06):f0=RGB[r.integers(len(FB))];s.sorte=np.argsort(np.abs(RGB-f0).sum(1)+1.5*TR)[:r.choice([1,2,4,7,12])]   # nach Farbe sortiert
        if haufen:g=int(mm);H=np.zeros((g,g),'f4');mx,my=r.uniform(.2,.8,2)*mm;br=r.uniform(30,150);lagen=r.choice([.5,1.,1.8,3.]);ziel=min(br*br*3.1,mm*mm)*lagen/(mm*mm);kipp=r.uniform(.08,.3)
        if kiste:ziel=r.uniform(1.6,3.2)
        while fl<ziel*mm*mm and v<(900 if kiste else 420 if haufen else 160):
            v+=1;T,c,fs,ls,k,col=s.ding();a=r.uniform(0,6.283);R=modelle.dreh(a)
            if haufen and r.random()<.75:R=R@modelle.dreh(r.normal(0,kipp),0)@modelle.dreh(r.normal(0,kipp),1)
            T=(T@R.T).astype('f4');q=T.reshape(-1,3);lo,hi=q.min(0),q.max(0);e=hi-lo;m0=(lo+hi)[:2]/2
            if max(e[:2])>mm*.75 or kiste and e[0]*e[1]>1800 and r.random()<.8:continue
            rad=np.hypot(*(q[:,:2]-m0).T).max();z=0.
            if haufen:
                x,y=(np.array([mx,my])+r.normal(0,br*.62,2)) if not kiste and r.random()<.93 else r.uniform(-.04,1.04,2)*mm;T=np.ascontiguousarray(T+np.array([x-m0[0],y-m0[1],-lo[2]],'f4'));O_=np.full((g,g),-1e9,'f4');U_=O_.copy();c=np.ascontiguousarray(c);L.hoehe(T,c,len(T),g,1.,O_);L.hoehe(np.ascontiguousarray(T*np.array([1,1,-1],'f4')),c,len(T),g,1.,U_);m=O_>-1e8
                if m.sum()<4:continue
                d=np.sort(H[m]+U_[m]);z=max(float(d[int((len(d)-1)*r.uniform(.9,1.))]),0.)
                if z>85:continue
                H[m]=np.maximum(H[m],O_[m]+z)
            else:
                x,y=r.uniform(-.05,1.05,2)*mm
                if anleg:  # Teile dürfen sich berühren: nach Umriss statt nach Kreis prüfen
                    P=cv2.convexHull(q[:,:2]-m0.astype('f4'))[:,0].astype('f4');stoss=lambda x,y,l:any(np.hypot(x-X,y-Y)<rad+R2 and cv2.intersectConvexConvex(P+np.float32([x,y]),Q)[0]>1. for X,Y,R2,Q in l)
                    if huellen and r.random()<.5:
                        j=huellen[r.integers(len(huellen))];b=r.uniform(0,6.283);t0,t1=0.,j[2]+rad
                        for _ in range(9):t=(t0+t1)/2;t0,t1=(t,t1) if stoss(j[0]+t*np.cos(b),j[1]+t*np.sin(b),[j]) else (t0,t)
                        t1+=r.uniform(0,.8);x,y=j[0]+t1*np.cos(b),j[1]+t1*np.sin(b)
                    if stoss(x,y,huellen) or any(np.hypot(x-X,y-Y)<rad+R2 for X,Y,R2 in s.sperre):continue
                    huellen.append((x,y,rad,P+np.float32([x,y])))
                elif any(np.hypot(x-X,y-Y)<(rad+R2)*eng for X,Y,R2 in kreise):continue
                T=T+np.array([x-m0[0],y-m0[1],-lo[2]],'f4')
            kreise.append((x,y,rad));T=T+np.array([0,0,z],'f4');i=0
            for l,fa in zip(ls,fs):tri.append(T[i:i+l].astype('f4'));tc.append(c[i:i+l]);off.append(off[-1]+l);inst.append(len(info));far.append(fa);i+=l
            info.append((k,col));fl+=float(e[0]*e[1])*.7 if haufen else 4*rad*rad*.5
        if not tri:return None
        N=n;D=np.empty((N,N),'f4');NN=np.empty((N,N,3),'f4');I=np.empty((N,N),'i4');C=np.empty((N,N),'i2');VS=np.empty((N,N),'f4')
        hart=s.schwer and r.random()<.3;la=r.uniform(0,6.283);lt=r.uniform(.2,1.9);lx,ly=lt*np.cos(la),lt*np.sin(la);s.merk=dict(neigung=float(np.hypot(sx,sy)),licht=float(lt),hart=bool(hart),nah=bool(anleg),haufen=bool(haufen),mensch=False,schleier=False,wackel=False)
        L.szene(np.concatenate(tri),np.concatenate(tc),np.array(off,'i4'),len(tri),N,s.px,sx,sy,lx,ly,D,NN,I,C,VS)
        zl=np.zeros((len(tri),2),'i4');L.deckung(np.concatenate(tri),np.array(off,'i4'),len(tri),N,s.px,sx,sy,I,zl);s.frei=np.zeros(len(info));_g=np.zeros(len(info));np.add.at(s.frei,inst,zl[:,1]);np.add.at(_g,inst,zl[:,0]);s.frei=s.frei/np.maximum(_g,1)
        fg=I>=0;s.stoer=stoer_&~fg;cols=np.array(far);A=np.zeros((N,N,3),'f4');J=RGB*r.uniform(.94,1.06,(len(RGB),3));A[fg]=J[cols[I[fg]]]
        for c in np.unique(C[fg]):
            if c==900:m=C==900;A[m]*=np.where(r.random(len(tri))<.75,r.uniform(.12,.55,len(tri)),1.).astype('f4')[I[m]][:,None]   # nicht jede Gussform hat Löchlein
            elif c!=16:A[fg&(C==c)]=LDC.get(int(c),(.5,.5,.5))
        if s.schwer:s.aufkleber(A,I,NN,D,len(tri))
        A[~fg]=B[~fg];A=np.clip(A,0,1)**2.2
        l=np.array([lx,ly,1])/np.sqrt(lt*lt+1);nl=np.maximum(NN@l.astype('f4'),0);VS=cv2.GaussianBlur(VS,(0,0),r.uniform(.6,2.5 if hart else 7))
        amb=r.uniform(.08,.3) if hart else r.uniform(.4 if kiste else .2,.85);h=np.array([-sx,-sy,1]);h/=np.linalg.norm(h);h=h+l;h/=np.linalg.norm(h);sp=np.maximum(NN@h.astype('f4'),0)**r.uniform(15,60)*r.uniform(0,.5)*fg*VS
        ao=1-.35*cv2.GaussianBlur(fg.astype('f4'),(0,0),3/s.px)*(~fg)
        if s.schwer:  # Raumlicht: tiefe Hohlräume sind dunkel, flache kaum; helle Teile werfen Licht zurück
            HI=np.empty((N,N),'f4');L.himmel(D,N,s.px,HI);HI=(cv2.GaussianBlur(HI,(0,0),.8)**r.uniform(.8,1.5))[...,None];rho=A*.85;HI=HI/(1-rho*(1-HI))
            O=A*(amb*HI*(.8+.2*NN[...,2:])+((1-amb)*1.25*nl*VS)[...,None]*(.55+.45*HI))+sp[...,None]
        else:O=A*((amb*ao*(.75+.25*NN[...,2]))+(1-amb)*1.25*nl*VS)[...,None]+sp[...,None]
        tr=np.zeros((N,N),bool);tr[fg]=TR[cols[I[fg]]]&np.isin(C[fg],(16,900))
        if tr.any():
            bo=(B**2.2)*((amb+(1-amb)*np.maximum(VS,.6)))[...,None];O[tr]=.45*O[tr]+.55*bo[tr]*(.4+.6*J[cols[I[tr]]])+sp[tr][:,None]*.3
        if s.schwer:
            if r.random()<.6:u=np.abs(cv2.Laplacian(NN,cv2.CV_32F)).sum(2)*fg;O+=np.clip(cv2.GaussianBlur(u,(0,0),r.uniform(.5,1.2))*r.uniform(.01,.09),0,.35)[...,None]*(amb+(1-amb)*VS)[...,None]   # Kanten glänzen
            if r.random()<.14:s.folie(O)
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
    def aufkleber(s,A,I,NN,D,nt):
        """Bedruckte oder beklebte flache Flächen; Form und Farbe des Teils bleiben gleich."""
        r=s.r
        for i in np.flatnonzero(r.random(nt)<.05):
            m=(I==i)&(NN[...,2]>.75);ys,xs=np.nonzero(m)
            if len(xs)<120:continue
            x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1;t=s.T[r.integers(len(s.T))] if r.random()<.5 else None;h,w=y1-y0,x1-x0;b=cv2.resize(t,(w,h)).astype('f4')/255 if t is not None else np.broadcast_to(stoer.farbe(r),(h,w,3)).astype('f4').copy()
            k=np.zeros((h,w),'f4');cv2.ellipse(k,((r.uniform(0,w),r.uniform(0,h)),(r.uniform(.3,1.2)*w,r.uniform(.2,1)*h),r.uniform(0,180)),1.,-1,cv2.LINE_AA) if r.random()<.5 else cv2.fillPoly(k,[(r.uniform(0,1,(4,2))*[w,h]).astype('i4')],1.,cv2.LINE_AA)
            if r.random()<.4:u=(k*255).astype('u1');cv2.putText(u,str(r.integers(1,99)),(int(w*.2),int(h*.8)),2,h/35,255,max(1,h//14),cv2.LINE_AA);k=u.astype('f4')/255
            k=k*m[y0:y1,x0:x1];A[y0:y1,x0:x1]=A[y0:y1,x0:x1]*(1-k[...,None])+b*k[...,None]
    def folie(s,O):
        """Durchsichtiger Sack oder Kistenwand über den Teilen: heller Schleier mit Falten und Glanz."""
        r=s.r;N=s.n;m=stoer.flaeche(r,N,s.px,r.uniform(80,300)) if r.random()<.7 else np.ones((N,N),'f4');k=N//8;f=cv2.resize(cv2.GaussianBlur(r.normal(0,1,(k,k)).astype('f4'),(0,0),r.uniform(1,4)),(N,N),interpolation=cv2.INTER_CUBIC);f/=f.std()+1e-6
        a=(m*np.clip(r.uniform(.05,.4)+.06*f,0,.6))[...,None];c=np.full(3,r.uniform(.6,1),'f4') if r.random()<.8 else stoer.farbe(r);O*=1-a;O+=a*c;O+=(m*np.clip(f-r.uniform(1.2,2.2),0,1)*r.uniform(0,.8))[...,None]
    def ausschnitte(s,sz=144):
        z=s.szene()
        if z is None:return None
        O,I,D,info,sh=z;out=[];kas={};mf=np.exp(np.clip(s.r.normal(0,.035),-.1,.1));N=s.n   # Massstab nie ganz genau
        ys,xs=np.nonzero(I>=0);ids=I[ys,xs];o=np.argsort(ids,kind='stable');ids,ys,xs=ids[o],ys[o],xs[o];b=np.searchsorted(ids,np.arange(len(info)+1))
        for i,(k,c) in enumerate(info):
            x,y=xs[b[i]:b[i+1]],ys[b[i]:b[i+1]]
            if len(x)<30:continue
            x0,x1,y0,y1=x.min(),x.max(),y.min(),y.max()
            if x0<=1 or y0<=1 or x1>=N-2 or y1>=N-2:continue
            if .25<=s.frei[i]<.55:continue
            if s.frei[i]<.25:  # fast ganz verdeckt: zählt nicht
                if s.r.random()<.75:continue
                k=len(KL)+1
            e=max(x1-x0,y1-y0)+1;kas[i]=(x0,x1,y0,y1);q=e*s.r.uniform(1.08,1.4)+s.r.uniform(0,3)/s.px;cx,cy=(x0+x1)/2+s.r.normal(0,.03)*e,(y0+y1)/2+s.r.normal(0,.03)*e
            M=np.array([[sz/q,0,sz/2-cx*sz/q],[0,sz/q,sz/2-cy*sz/q]]);cr=cv2.warpAffine(O if q<sz*2 else cv2.blur(O,(int(q/sz),)*2),M,(sz,sz),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
            out.append((cr,k,c,q*s.px*mf*s.r.normal(1,.02)))
        j=list(kas);s.r.shuffle(j);z2=0   # zwei Nachbarn in einem Rahmen: kein einzelnes Teil
        for a in j:
            if z2>=1+len(j)//25:break
            for b2 in j:
                A_,B_=kas[a],kas[b2];l=min(A_[1]-A_[0],A_[3]-A_[2],B_[1]-B_[0],B_[3]-B_[2])
                if a==b2 or max(A_[0],B_[0])-min(A_[1],B_[1])>-l*.1 and max(A_[0],B_[0])-min(A_[1],B_[1])>4 or max(A_[2],B_[2])-min(A_[3],B_[3])>4:continue
                x0,x1,y0,y1=min(A_[0],B_[0]),max(A_[1],B_[1]),min(A_[2],B_[2]),max(A_[3],B_[3]);e=max(x1-x0,y1-y0);g0=max(max(k[1]-k[0],k[3]-k[2]) for k in(A_,B_))
                if e<1.3*g0 or e*s.px>150:continue
                q=e*s.r.uniform(1.05,1.3);M=np.array([[sz/q,0,sz/2-(x0+x1)/2*sz/q],[0,sz/q,sz/2-(y0+y1)/2*sz/q]]);out.append((cv2.warpAffine(O if q<sz*2 else cv2.blur(O,(int(q/sz),)*2),M,(sz,sz),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE),len(KL),info[a][1],q*s.px*mf));z2+=1;break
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
        return [(*x,*sh) for x in out]
if __name__=='__main__':
    a=int(sys.argv[1]) if len(sys.argv)>1 else 5;W,T=texturen();g=G(a,W,T);t=time.time();ims=[]
    while len(ims)<6:
        o=g.szene()
        if o is not None:ims.append(o[0])
    print((time.time()-t)/6,'s/Szene');cv2.imwrite(f'sz{a}.png',np.vstack([np.hstack(ims[:3]),np.hstack(ims[3:])])[...,::-1]);t=time.time();c=[]
    while len(c)<96:c+=g.ausschnitte() or []
    print((time.time()-t)/len(c),'s/Ausschnitt');cv2.imwrite(f'cr{a}.png',np.vstack([np.hstack([c[i*12+j][0] for j in range(12)]) for i in range(8)])[...,::-1])
