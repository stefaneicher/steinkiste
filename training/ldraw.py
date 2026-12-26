"""LDraw-Teile als Dreiecke mit Farbcode je Dreieck (16 = Hauptfarbe). Masse in mm, z nach oben."""
import os,re,numpy as np,functools
R=os.path.join('ld/x_ldraw-parts/usr/share/ldraw');F={}
for d in('p/8','p/48','p','parts/s','parts'):
    for n in os.listdir(f'{R}/{d}'):
        if n.lower().endswith('.dat'):F[{'p/8':'8/','p/48':'48/','parts/s':'s/'}.get(d,'')+n.lower()]=f'{R}/{d}/{n}'
_w=np.linspace(0,2*np.pi,9);MULDE=np.array([[[0,4.08,0],[3.5*np.cos(a),4.08,3.5*np.sin(a)],[3.5*np.cos(b),4.08,3.5*np.sin(b)]] for a,b in zip(_w,_w[1:])])   # LDraw-Einheiten, y nach unten
@functools.lru_cache(maxsize=6000)
def roh(n):
    P=[];C=[];S=[]
    try:t=open(F[n],encoding='utf8',errors='replace')
    except KeyError:return None
    for l in t:
        a=l.split()
        if not a:continue
        if a[0]=='1':S.append((int(a[1],0) if a[1].isdigit() else 16,np.array(a[2:14],float),' '.join(a[14:]).lower().replace('\\','/')))
        elif a[0]=='3':P.append(np.array(a[2:11],float).reshape(3,3));C.append(int(a[1]) if a[1].isdigit() else 16)
        elif a[0]=='4':
            q=np.array(a[2:14],float).reshape(4,3);c=int(a[1]) if a[1].isdigit() else 16
            P+=[q[[0,1,2]],q[[0,2,3]]];C+=[c,c]
    return P,C,S
@functools.lru_cache(maxsize=4000)
def netz(n):
    r=roh(n)
    if r is None:return None
    P,C,S=r;p=[np.array(P).reshape(-1,3,3)];c=[np.array(C,int)]
    for k,m,s in S:
        q=netz(s)
        if q is None or not len(q[0]):continue
        p.append(q[0]@m[3:].reshape(3,3).T+m[:3]);c.append(np.where(q[1]==16,k,q[1]))
        if s in('stud.dat','stud10.dat','studp01.dat'):p.append(MULDE@m[3:].reshape(3,3).T+m[:3]);c.append(np.full(len(MULDE),900))   # Löchlein unter der Noppe, fehlt in LDraw
    return np.concatenate(p),np.concatenate(c)
def titel(n):return open(F[n],encoding='utf8',errors='replace').readline()[2:].strip()
def teil(i):
    n=i.lower()+'.dat'
    if n not in F:return None
    t=titel(n);m=re.match(r'~?=?~?Moved to (\S+)',t.replace('~',''))
    if m:return teil(m[1])
    q=netz(n)
    if q is None or not len(q[0]):return None
    v=q[0]*.4;return np.stack([v[...,0],v[...,2],-v[...,1]],-1).astype('f4'),q[1],t.lstrip('=~_ ')
