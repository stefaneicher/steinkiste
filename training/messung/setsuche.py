"""Wie viele erkannte Steine braucht es, um das Set zu finden? Rechenprobe mit echten Stücklisten von Rebrickable.
python3 training/messung/setsuche.py <Ordner mit Setlisten>. Annahmen: zufällig sichtbare Steine, Fehler unabhängig voneinander."""
import json,glob,numpy as np,sys
G=np.random.default_rng(5);D=sys.argv[1];ix=json.load(open(D+'/index.json'))['sets'];P={}
for f in glob.glob(D+'/[0-9]*.json'):P.update(json.load(open(f)))
info={s[0]:s for s in ix};K=[k for k in P if info[k][3]>=50];print(len(ix),'Sets,',len(K),'ab 50 bekannten Teilen; bekannt',sum(s[3] for s in ix)/sum(s[3]+s[4] for s in ix))
NF=1000;NC=48;rows=[];cols=[];val=[]
for i,k in enumerate(K):
    a=np.array(P[k]).reshape(-1,3);rows.append(np.full(len(a),i));cols.append(a[:,0]*NC+a[:,1]);val.append(a[:,2])
import scipy.sparse as sp
M=sp.csr_matrix((np.concatenate(val),(np.concatenate(rows),np.concatenate(cols))),shape=(len(K),NF*NC),dtype=np.float64)
S=np.asarray(M.sum(1)).ravel();g=np.asarray(M.sum(0)).ravel();g/=g.sum();gf=g.reshape(NF,NC).sum(1);gc=g.reshape(NF,NC).sum(0)
T=G.choice(len(K),600,replace=False)
Mc=M.tocsc()
def lauf(n,pf,pc):
    t1=t5=0;m=0
    for t in T:
        r=M[t];pool=np.repeat(r.indices,r.data.astype(int));
        if len(pool)<n*2:continue
        q=G.choice(pool,n,replace=False);f=q//NC;c=q%NC
        wf=G.random(n)>pf;f=np.where(wf,G.choice(NF,n,p=gf),f);wc=G.random(n)>pc;c=np.where(wc,G.choice(NC,n,p=gc),c)
        # Wahrscheinlichkeit je Set: richtig/falsch erkannt, Form und Farbe
        L=np.zeros(len(K))
        for a,b in zip(f,c):
            v=np.asarray(Mc[:,a*NC+b].todense()).ravel()/S
            L+=np.log(pf*pc*v+(1-pf*pc)*g[a*NC+b]+1e-7)
        o=np.argsort(-L)[:5];m+=1;t1+=o[0]==t;t5+=t in o
    return m,t1/m,t5/m
for n in(5,10,20,40):
    print(n,*[f"{pf:.2f}/{pc:.2f}: n={r[0]} {r[1]*100:.0f} % / {r[2]*100:.0f} %" for pf,pc in((1,1),(.8,.77),(.6,.7),(.4,.6)) for r in[lauf(n,pf,pc)]],sep=' | ',flush=True)
