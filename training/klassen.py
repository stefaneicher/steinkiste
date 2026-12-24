import csv,gzip,io,json,re,pickle,sys,collections as C,numpy as np
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)));import ldraw
def R(n):return csv.DictReader(io.TextIOWrapper(gzip.open(f'rb/{n}.csv.gz'),'utf8'))
P={r['part_num']:r for r in R('parts')};cat={r['id']:r['name'] for r in R('part_categories')};rel=list(R('part_relationships'))
par={r['child_part_num']:r['parent_part_num'] for r in rel if r['rel_type'] in 'PT'};mold={}
def f(x):
    while mold.get(x,x)!=x:x=mold[x]
    return x
for r in rel:
    if r['rel_type'] in 'MA':
        a,b=f(r['child_part_num']),f(r['parent_part_num'])
        if a!=b:mold[a]=b
def base(x):
    s=set()
    while x in par and x not in s:s.add(x);x=par[x]
    return f(x)
G=C.defaultdict(list);B={p:base(p) for p in P};[G[b].append(p) for p,b in B.items()]
yr={r['set_num']:int(r['year']) for r in R('sets')};inv={r['id']:yr.get(r['set_num'],0) for r in R('inventories') if r['version']=='1'}
bad=re.compile('Duplo|Sticker|Non-LEGO|Modulex|Quatro|Primo|HO Scale|Large Buildable|Clikits|Znap|Other|Belville',re.I)
Q=C.Counter();raw=C.Counter();FA=C.defaultdict(C.Counter)
for r in R('inventory_parts'):
    y=inv.get(r['inventory_id'],0);p=P.get(r['part_num'])
    if y<2005 or not p or r['is_spare'][0] in 'tT' or bad.search(cat[p['part_cat_id']]):continue
    q=int(r['quantity']);b=B[r['part_num']];Q[b]+=q;raw[r['part_num']]+=q;FA[b][r['color_id']]+=q
tot=sum(Q.values());print('Stück',tot);K=[];feh=[];acc=0
for b,q in Q.most_common(1500):
    m=sorted(G[b],key=lambda i:(i!=b,-raw[i]));t=None;ids=[]
    for i in m:
        if len(ids)>=2 or (ids and raw[i]<.1*q):break
        t=ldraw.teil(i)
        if t is not None and 8<len(t[0])<60000 and np.ptp(t[0].reshape(-1,3),axis=0).max()<270:ids.append(i)
    if not ids:feh.append((P[b]['name'],q));continue
    if len(K)<1000:K.append(dict(id=b,name=P[b]['name'],kat=cat[P[b]['part_cat_id']],n=q,formen=ids,farben=[[int(c),n] for c,n in FA[b].most_common(60)],
        masse=[round(float(x),1) for x in np.ptp(ldraw.teil(ids[0])[0].reshape(-1,3),axis=0)]));acc+=q
print(len(K),'Klassen decken',round(100*acc/tot,1),'%; häufigste fehlende:',feh[:25],K[-1]['n'])
fr={r['id']:r for r in R('colors')};fc=C.Counter();[fc.update(v) for v in FA.values()]
FB=[dict(id=int(c),name=fr[c]['name'],rgb=fr[c]['rgb'],trans=fr[c]['is_trans'][0] in 'tT',n=n) for c,n in fc.most_common(60) if int(c)>=0 and int(c)!=9999]
print(len(FB),round(100*sum(x['n'] for x in FB[:48])/sum(fc.values()),1),[x['name'] for x in FB[:48]])
json.dump(dict(klassen=K,farben=FB[:48]),open('data/klassen.json','w'));pickle.dump(B,open('data/base.pkl','wb'))
pickle.dump({i:ldraw.teil(i)[:2] for k in K for i in k['formen']},open('data/netze.pkl','wb'))
