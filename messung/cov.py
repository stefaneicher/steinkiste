import csv,gzip,io,json,collections as C,re
def R(n):return csv.DictReader(io.TextIOWrapper(gzip.open(f'{n}.csv.gz'),'utf8'))
P={r['part_num']:r for r in R('parts')};cat={r['id']:r['name'] for r in R('part_categories')};rel=list(R('part_relationships'))
print('Teile',len(P),'Farben',sum(1 for _ in R('colors')),C.Counter(r['rel_type'] for r in rel))
par={}
for r in rel:
    if r['rel_type'] in 'PT':par[r['child_part_num']]=r['parent_part_num']
mold={}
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
    return x
print('ohne Drucke',len({base(p) for p in P}),'auch Formvarianten zusammen',len({f(base(p)) for p in P}))
yr={r['set_num']:int(r['year']) for r in R('sets')};inv={r['id']:yr.get(r['set_num']) for r in R('inventories') if r['version']=='1'}
bad=re.compile('Duplo|Sticker|Minifig|Non-LEGO|Modulex|Quatro|Primo|HO Scale|Large Buildable|Clikits|Znap|Other|Belville',re.I)
T={k:C.Counter() for k in('alle','ab2010')};E=C.Counter();combo=C.defaultdict(set);ex=C.Counter()
for r in R('inventory_parts'):
    y=inv.get(r['inventory_id'])
    if y is None or r['is_spare'].lower().startswith('t'):continue
    p=P.get(r['part_num']);q=int(r['quantity']);
    if not p:continue
    if bad.search(cat[p['part_cat_id']]):ex['aus']+=q;continue
    ex['ein']+=q;b=f(base(r['part_num']));combo[b].add(r['color_id']);T['alle'][b]+=q
    if y>=2010:T['ab2010'][b]+=q
print(ex)
ids={json.loads(l)['id'] for l in open('../meta.jsonl')};ib={f(base(i)) for i in ids}
for k,t in T.items():
    s=sum(t.values());m=t.most_common();print(k,'Stück',s,'Formen',len(m));a=0;L={}
    for i,(b,q) in enumerate(m,1):
        a+=q
        if i in(50,100,150,200,300,500,1000,2000):L[i]=round(100*a/s,1)
    print(L,'im 3D-Index gedeckt %',round(100*sum(q for b,q in m if b in ib)/s,1));print([P[b]['name'] for b,_ in m[:12] if b in P])
    print('fehlend:',[(P[b]['name'] if b in P else b,q) for b,q in m if b not in ib][:12])
n=[len(combo[b]) for b,_ in T['alle'].most_common(300)];print('Farben je Form Top300 median',sorted(n)[150]);print('Kombis',sum(map(len,combo.values())))
json.dump({'freq':dict(T['ab2010']),'grp':{i:f(base(i)) for i in ids}},open('../data/freq.json','w'))
