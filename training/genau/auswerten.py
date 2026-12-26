# Baut alle Daten der Seite web/genau aus den Messungen
WEB=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../../web/')
import numpy as np,json,cv2,os,sys,subprocess,shutil
from lesen import deute,lade
Z=WEB+'genau';KAT=json.load(open(WEB+'daten/katalog.json'));NK=1000;n=np.array([k['n'] for k in KAT['klassen']],float)
def treff(d,Y):return np.array([[x[0][0]==y[0],y[0] in x[0],x[2]==y[1],x[0][0]==y[0] and x[2]==y[1],x[1]>.75 and x[3]>.7 and x[4]<=.5,x[1]*x[3]*(1-x[4])*(1-x[5])] for x,y in zip(d,Y)],float)
kp,fp,Yp=lade('p');m=Yp[:,0]<NK;kp,fp,Yp=kp[m],fp[m],Yp[m];d=deute(kp,fp,'d_p');t=treff(d,Yp);A=np.concatenate([np.load(f'p{w}.npz')['A'] for w in range(4)])[m]
kl=Yp[:,0].astype(int);zahl=np.bincount(kl,minlength=NK);w=(n/np.maximum(zahl,1))[kl];w/=w.sum();ges={a:round(float((t[:,i]*w).sum()),4) for i,a in((0,'form'),(1,'fuenf'),(2,'farbe'),(3,'beide'))};ges['n']=int(len(t));gl=[round(float(np.mean([t[kl==i,j].mean() for i in range(NK) if zahl[i]])),4) for j in(0,1,2,3)]
def kurve(t,w):
    o=np.argsort(-t[:,5]);c=np.cumsum(w[o]);r=np.cumsum(w[o]*t[o,3])/c;return [[round(float(q),3),round(float(r[min(np.searchsorted(c,q),len(r)-1)]),4)] for q in np.r_[np.arange(.02,1,.02),1.]]
def bei(t,w,z):
    k=[q for q in kurve(t,w) if q[1]>=z];return k[-1][0] if k else 0
# mehrere Blickwinkel: Bewertungen mitteln, wie die App beim Filmen
km,fm,Ym=lade('m');nm=len(km);km=km.astype('f4');fm=fm.astype('f4');Y1=Ym[:,0];wm=np.full(nm,1/nm);r=np.random.default_rng(3);MB={}
for z in(1,2,4,8):
    s=np.stack([r.permutation(8)[:z] for _ in range(nm)]);k=np.stack([km[i,s[i]].mean(0) for i in range(nm)]);f=np.stack([fm[i,s[i]].mean(0) for i in range(nm)]);MB[z]=treff(deute(k,f,'d_m'),Y1)
print('Blicke',nm,{z:[round(float(v[:,i].mean()),3) for i in range(4)] for z,v in MB.items()})
W=[[round(float(v[:,0].mean()),3) for v in [treff(deute(km[:,i],fm[:,i],'d_m'),Y1)]][0] for i in range(8)];print('je Winkel',W)
# Umstaende
ku,fu,Yu=lade('u');tu=treff(deute(ku,fu,'d_u'),Yu);M=sum([json.load(open(f'u{w}.json')) for w in range(4)],[]);g=lambda a:np.array([x.get(a,0) for x in M],float);q=lambda f:(round(float(tu[f,0].mean()),3),int(f.sum()),round(float(tu[f,2].mean()),3))
mm=Yu[:,2]/1.24;ne=g('neigung');GR=np.degrees(np.arctan(ne));ha=g('hart')>0;li=g('licht')
U=[('Blickwinkel',[('von oben, bis 10°',GR<10),('10 bis 25°',(GR>=10)&(GR<25)),('schräg, über 25°',GR>=25)]),
('Licht',[('weich',~ha&(li<1)),('flach, lange Schatten',~ha&(li>=1.4)),('harte Lampe',ha),('Schatten einer Person',g('mensch')>0)]),
('Helligkeit und Kamera',[('dunkles Bild',g('hell')<.3),('normal',(g('hell')>=.3)&(g('hell')<.7)),('sehr hell',g('hell')>=.7),('verwackelt',g('wackel')>0)]),
('Nähe der Teile',[('mit Abstand',g('nah')==0),('dicht beieinander',g('nah')>0)]),
('Schärfe',[('unter 2 Pixel je mm',g('dichte')<2),('2 bis 3 Pixel je mm',(g('dichte')>=2)&(g('dichte')<3)),('über 3 Pixel je mm',g('dichte')>=3)]),
('Grösse des Teils',[('unter 12 mm',mm<12),('12 bis 25 mm',(mm>=12)&(mm<25)),('über 25 mm',mm>=25)])]
for a,l in U:print(a,[(b,)+q(f) for b,f in l])
print('gesamt',ges,'je Teil gleich',gl,'sicher',round(float((t[:,4]*w).sum()),3),'davon richtig',round(float((t[:,4]*t[:,3]*w).sum()/(t[:,4]*w).sum()),3));print('ohne Frage bei 95/98/99:',[bei(t,w,z) for z in(.95,.98,.99)],'8 Blicke',[bei(MB[8],wm,z) for z in(.95,.98,.99)],'1 Blick',[bei(MB[1],wm,z) for z in(.95,.98,.99)])
gt=np.array([t[kl==i,0].mean() if zahl[i] else np.nan for i in range(NK)]);print('Teile ab 95:',(gt>=.95).sum(),'ab 90',(gt>=.9).sum(),'unter 50',(gt<.5).sum(),'ohne',(zahl==0).sum(),'min/median Prüfbilder',zahl[zahl>0].min(),np.median(zahl))
from collections import Counter
print('Farben',Counter((KAT['farben'][int(y[1])]['name'],KAT['farben'][x[2]]['name']) for x,y in zip(d,Yp) if x[2]!=y[1]).most_common(14))
print('Farbe je Farbe',sorted([(round(float(t[Yp[:,1]==c,2].mean()),2),KAT['farben'][c]['name']) for c in range(48)])[:14])
T=[]
os.makedirs(Z+'/b',exist_ok=True);r=np.random.default_rng(5)
for i in range(NK):
    ix=np.where(kl==i)[0]
    if not len(ix):T.append([0]);continue
    v=t[ix];b=ix[r.permutation(len(ix))[:6]];f=Counter(d[j][0][0] for j in ix if d[j][0][0]!=i).most_common(3)
    T.append([len(ix),int(v[:,0].sum()),int(v[:,1].sum()),int(v[:,2].sum()),int(v[:,3].sum()),int(v[:,4].sum()),int((v[:,4]*v[:,3]).sum()),[[a,c] for a,c in f],[[int(Yp[j,1]),d[j][0][0],round(d[j][1]*100),d[j][2]] for j in b]])
    if 'bilder' in sys.argv:s=np.zeros((112,672,3),'u1');s[:,:112*len(b)]=np.hstack([A[j] for j in b]);cv2.imwrite(f"{Z}/b/{KAT['klassen'][i]['id']}.webp",s[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,68])
json.dump(dict(farben=[[int((Yp[:,1]==c).sum()),int(t[Yp[:,1]==c,2].sum())] for c in range(48)],ges=ges,kurven=[dict(name='Ein Bild',p=kurve(MB[1],wm)),dict(name='Acht Blickwinkel',p=kurve(MB[8],wm))],umstand=[[a,[[b,q(f)[0]] for b,f in l]] for a,l in U],teile=T),open('zahlen.json','w'),separators=(',',':'))
