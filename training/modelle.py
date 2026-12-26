"""Mehrteilige Dinge für die Trainingsbilder: auf dem Raster zusammengesteckte Modelle und Figuren."""
import numpy as np,ldraw
def dreh(a,achse=2):
    c,s=np.cos(a),np.sin(a);i,j=[(1,2),(2,0),(0,1)][achse];R=np.eye(3);R[i,i]=R[j,j]=c;R[i,j]=-s;R[j,i]=s;return R
def lage(T):q=T.reshape(-1,3);return q.min(0),q.max(0)
def modell(r,P,wahl,farbe):
    """P[k]: Dreiecke je Teil, z nach oben. Gibt [(Dreiecke, Codes, Farbe)] zurück."""
    k=wahl();T,c=P[k];lo,hi=lage(T);o=[(T,c,farbe())];flaeche=[(lo[0],hi[0],lo[1],hi[1],hi[2]-1.7)];gleich=r.random()<.3
    for _ in range(int(r.choice([1,2,3,4,6,9],p=[.3,.25,.15,.12,.1,.08]))):
        for _v in range(6):
            T,c=P[wahl()];T=T@dreh(r.integers(4)*np.pi/2).T;lo,hi=lage(T)
            if (hi-lo).max()<85:break
        else:continue
        f=flaeche[r.integers(len(flaeche))] if r.random()<.6 else flaeche[-1];e=hi-lo;x,y=[f[2*i]+8*np.round(r.uniform(*sorted((-(e[i]-8)*.6,f[2*i+1]-f[2*i]-e[i]+(e[i]-8)*.6)))/8) for i in(0,1)]   # Noppenraster
        z=max([g[4] for g in flaeche if min(x+e[0],g[1])-max(x,g[0])>2 and min(y+e[1],g[3])-max(y,g[2])>2],default=None)
        if z is None:continue
        o.append(((T-lo+[x,y,z]).astype('f4'),c,o[0][2] if gleich else farbe()));flaeche.append((x,x+e[0],y,y+e[1],z+e[2]-1.7))
    return o
def figur(r,farbe):
    """Figur aus LDraw-Einzelteilen, Masse in LDraw-Einheiten, y nach unten."""
    haut=farbe('Gelb' if r.random()<.7 else 'Hautfarben hell');a,b=farbe(),farbe();h=farbe('Schwarz') if r.random()<.3 else haut if r.random()<.6 else farbe();be=b if r.random()<.8 else farbe();L=[('973',a,(0,0,0),None),('3815',b,(0,32,0),None)]
    for t,x in(('3816',-1),('3817',1)):L.append((t,be,(0,44,0),dreh(r.normal(0,.35) if r.random()<.6 else -1.5,0)))
    for t,x in(('3818',-1),('3819',1)):
        w=r.normal(0,.6);R=dreh(w,0)@dreh(-.17*x,2);o=np.array([15.55*x,9,0]);L.append((t,a,o,R));L.append(('3820',h,o+R@np.array([5.2*x,17.2,-9.9]),R@dreh(-.79,0)))
    if r.random()<.92:L.append((('3626cp01' if r.random()<.8 else '3626c'),haut,(0,-24,0),None))
    if r.random()<.6:L.append((str(r.choice(['3901','62810','3624','2446','41879'][:4])),farbe(),(0,-24,0),None))
    o=[]
    for t,f,p,R in L:
        q=ldraw.netz(t+'.dat')
        if q is None:continue
        v=(q[0]@(np.eye(3) if R is None else R).T+np.asarray(p,float))*.4;o.append((np.stack([v[...,0],-v[...,2],-v[...,1]],-1).astype('f4'),q[1],f))
    return o
