import sys;sys.path.insert(0,'ix')
import json,pickle,numpy as np
from multiprocessing import Pool
import match as m
P=[p[:2] for p in pickle.load(open('data/p.pkl','rb'))];J=json.load(open('data/freq.json'));fr,g=J['freq'],J['grp']
G=[g[p[0]] for p in P];rk={b:i for i,(b,_) in enumerate(sorted(fr.items(),key=lambda t:-t[1]))}
top=[i for i in range(len(P)) if rk.get(G[i],9e9)<500];seen={};[seen.setdefault(G[i],i) for i in sorted(top,key=lambda i:P[i][0]!=G[i])];m.S=np.array(sorted(seen.values()))
def go(c):return m.run(c)
if __name__=='__main__':
    print('Anfragen',len(m.S));
    with Pool(4) as p:O=p.map(go,list(m.M.values())[::-1])
    O=O[::-1];W=np.array([fr[G[i]] for i in m.S],float);W/=W.sum();small=set(top)
    for nm,idx in(('voller Index',None),('Index 500 häufigste',small)):
        for k,o,h in[*zip(m.M,O,[0]*4),('+Höhe',O[3],1)]:
            r=[];bad=[]
            for i,(c,d) in zip(m.S,o):
                if h:d=d+.01*np.minimum(((m.H[c]-m.QH[i])/.9)**2,25)
                b={}
                for q,x in zip(m.ID[c],d):
                    if idx is None or int(q) in idx:b[G[q]]=min(b.get(G[q],9),x)
                s=sorted(b,key=b.get);r.append(s.index(G[i]) if G[i] in b else 999)
                if r[-1]:bad.append((W[len(r)-1],P[i][1],s[0]))
            r=np.array(r);print(nm,k,[round(100*(r<t).mean(),1) for t in(1,3,5)],'gewichtet',[round(100*W[r<t].sum(),1) for t in(1,3,5)])
        nmn={G[i]:P[i][1] for i in range(len(P))};print([(round(100*a,1),b,nmn[c]) for a,b,c in sorted(bad,reverse=True)[:8]])
