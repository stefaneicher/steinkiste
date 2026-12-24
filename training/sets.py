"""Setlisten für die App: python3 training/sets.py <Ordner mit Rebrickable-CSV> <katalog.json> <Zielordner>
Schreibt index.json (Nummer, Name, Jahr, Teile) und 64 Pakete mit Stücklisten. Unbekannte Formen werden gezählt."""
import gzip,csv,json,sys,os
from collections import defaultdict
Q,KP,Z=sys.argv[1:4];r=lambda f:csv.DictReader(gzip.open(f'{Q}/{f}.csv.gz','rt',encoding='utf8'));K=json.load(open(KP,encoding='utf8'))
# Bedruckte Teile (P, T) und andere Gussformen (M, A) auf die Grundform zurückführen, gleich wie beim Katalog
rel=list(r('part_relationships'));par={x['child_part_num']:x['parent_part_num'] for x in rel if x['rel_type'] in 'PT'};guss={}
def wurzel(x):
    while guss.get(x,x)!=x:x=guss[x]
    return x
for x in rel:
    if x['rel_type'] in 'MA':
        a,b=wurzel(x['child_part_num']),wurzel(x['parent_part_num'])
        if a!=b:guss[a]=b
def grund(x):
    s=set()
    while x in par and x not in s:s.add(x);x=par[x]
    return wurzel(x)
F={};C={c['id']:i for i,c in enumerate(K['farben'])}
for i,k in enumerate(K['klassen']):
    F.setdefault(k['id'],i)
    for v in k['formen']:F.setdefault(v,i)
sets={s['set_num']:s for s in r('sets') if int(s['year'])>=1995 and int(s['num_parts'])>=10}
inv={};
for v in r('inventories'):
    if v['set_num'] in sets and v['version']=='1':inv[v['id']]=v['set_num']
L=defaultdict(lambda:defaultdict(int));U=defaultdict(int)
for p in r('inventory_parts'):
    s=inv.get(p['inventory_id'])
    if not s or p['is_spare'] in('t','True'):continue
    f=F.get(p['part_num'],F.get(grund(p['part_num'])));c=C.get(int(p['color_id']))
    if f is None or c is None:U[s]+=int(p['quantity'])
    else:L[s][(f,c)]+=int(p['quantity'])
os.makedirs(Z,exist_ok=True);ix=[];P=[{} for _ in range(64)]
for s in sorted(L,key=lambda s:-int(sets[s]['year'])):
    h=sum(map(ord,s))*7%64;P[h][s]=[x for (f,c),n in L[s].items() for x in(f,c,n)];ix.append([s,sets[s]['name'],int(sets[s]['year']),sum(L[s].values()),U[s]])
j=lambda o,p:json.dump(o,open(p,'w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
j({'quelle':'Rebrickable.com','sets':ix},Z+'/index.json')
for i,p in enumerate(P):j(p,f'{Z}/{i}.json')
print(len(ix),'Sets')
