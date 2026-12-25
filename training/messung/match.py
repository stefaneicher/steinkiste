import numpy as np,pickle,json,time
from multiprocessing import Pool
z=np.load('data/ix.npz');ID,X,H,Q,QH=[z[k] for k in('ID','X','H','Q','QH')]
ID=ID.astype(int)
w=np.r_[1,np.full(16,2.)].astype('f4');M={'Umriss ohne Massstab':[2],'Umriss mit Massstab':[0],'Umriss+Details ohne Massstab':[2,3],'Umriss+Details mit Massstab':[0,1]}
n=ID.max()+1;rng=np.random.default_rng(1);S=rng.permutation(n)[:600]
def run(c):
    global Xc,Xf
    Y=X[:,c].reshape(len(X),-1,17);EN=(abs(Y)**2*w).sum((1,2));mag=(abs(Y)*np.sqrt(w)).reshape(len(X),-1);out=[]
    for i in S:
        q=Q[i][c].reshape(-1,17);e=(abs(q)**2*w).sum();md=(EN+e-2*mag@((abs(q)*np.sqrt(w)).ravel()))/(EN+e)
        cand=np.argpartition(md,600)[:600];cr=np.fft.irfft((Y[cand]*q.conj()).sum(1)*1.0,n=96,axis=1)*96
        out.append((cand,1-2*cr.max(1)/(EN[cand]+e)))
    return out
def ranks(out,h,lam=.02):
    r=[];top=[]
    for i,(c,d) in zip(S,out):
        if h:d=d+lam*np.minimum(((H[c]-QH[i])/.9)**2,25)*.5
        b={}
        for p,x in zip(ID[c],d):b[p]=min(b.get(p,9),x)
        o=sorted(b,key=b.get);r.append(o.index(i) if i in b else 999);top.append(o[:5])
    return np.array(r),top
if __name__=='__main__':
    t=time.time()
    with Pool(4) as p:O=p.map(run,M.values())
    P=pickle.load(open('data/p.pkl','rb'));res={}
    for k,o in list(zip(M,O))+[('… plus Höhe',O[3])]:
        r,top=ranks(o,k[0]=='…');res[k]=[round(100*float((r<m).mean()),1) for m in(1,3,5,20)];print(k,res[k])
    print('sec',time.time()-t);miss=[(P[i][1],[P[j][1] for j in tp[:3]]) for i,q,tp in zip(S,r,top) if q>0];[print(a,'<-',b) for a,b in miss[:25]]
    json.dump(res,open('data/res.json','w'))
