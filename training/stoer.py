"""Dinge, die keine Steine sind: Stoff, Papier, Schnüre, Folien, Risse, Krümel. Werden auf den Boden gemalt."""
import numpy as np,cv2
def farbe(r):
    u=r.random()
    if u<.3:return np.full(3,r.uniform(.03,.2),'f4')*r.uniform(.8,1.2,3).astype('f4')        # dunkle Kleider, Kabel
    if u<.5:return np.full(3,r.uniform(.7,.98),'f4')*r.uniform(.92,1,3).astype('f4')         # Papier, Weiss
    if u<.65:return np.array([.85,.65,.52],'f4')*r.uniform(.4,1.12)                          # Haut
    return r.uniform(.05,.95,3).astype('f4')
def schatten(B,m,r,px,hoehe):
    a=r.uniform(0,6.283);d=hoehe*r.uniform(.3,1.5)/px;M=np.float32([[1,0,d*np.cos(a)],[0,1,d*np.sin(a)]]);k=cv2.warpAffine(m,M,m.shape[::-1]);k=cv2.GaussianBlur(k,(0,0),max(.6,r.uniform(.1,.6)*hoehe/px));B*=(1-r.uniform(.2,.75)*k)[...,None]
def leg(B,m,c):B[:]=B*(1-m[...,None])+c*m[...,None]
def flaeche(r,n,px,gross):
    """Rundliche Form: Fuss, Socke, Stoffzipfel."""
    m=np.zeros((n,n),'f4');x,y=r.uniform(0,n,2);a=r.uniform(0,6.283);w=gross/px/2
    for _ in range(int(r.integers(1,4))):
        t=np.linspace(0,6.283,40,endpoint=False);q=w*r.uniform(.6,1)*(1+sum(r.normal(0,.1/j)*np.cos(j*t+r.uniform(0,6.3)) for j in(2,3,4,5)));p=np.stack([x+q*np.cos(t)*r.uniform(1,1.5),y+q*np.sin(t)],1);cv2.fillPoly(m,[p.astype('i4')],1.,cv2.LINE_AA);x+=w*1.1*np.cos(a);y+=w*1.1*np.sin(a);a+=r.normal(0,.5)
    return m
def stoff(B,r,px,T):
    n=len(B);m=flaeche(r,n,px,r.uniform(25,170));schatten(B,m,r,px,r.uniform(4,40));w=r.uniform(4,40)/px;h=np.minimum(cv2.distanceTransform((m>.5).astype('u1'),cv2.DIST_L2,3)/w,1);h=np.sqrt(1-(1-h)**2);k=n//8
    h=h+cv2.resize(cv2.GaussianBlur(r.normal(0,1,(k,k)).astype('f4'),(0,0),r.uniform(1,5)),(n,n),interpolation=cv2.INTER_CUBIC)*r.uniform(0,1.2)   # Falten
    a=r.uniform(0,6.283);gx=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=5)*w/40;gy=cv2.Sobel(h,cv2.CV_32F,0,1,ksize=5)*w/40;s=np.clip(.8+r.uniform(.1,.5)*(gx*np.cos(a)+gy*np.sin(a)),.25,1.35)[...,None];u=r.random()
    if u<.3:c=cv2.resize(T[r.integers(len(T))],(n,n)).astype('f4')/255
    else:c=np.broadcast_to(farbe(r),(n,n,3)).copy()
    if u>.72:  # Streifen
        y,x=np.mgrid[:n,:n];b=r.uniform(0,3.14);p=(x*np.cos(b)+y*np.sin(b))*px/r.uniform(6,40)%1;c[p<r.uniform(.1,.5)]=farbe(r)
    c=np.clip(c*s+r.normal(0,r.uniform(0,.03),(n,n,1)),0,1).astype('f4');leg(B,m,c);return m
def papier(B,r,px,bilder):
    """Zettel, Karton oder Anleitung mit Text, Farbflächen und gedruckten Bildern."""
    n=len(B);w,h=r.uniform(35,190,2)/px;k=np.empty((max(int(h),8),max(int(w),8),3),'f4');H,W=k.shape[:2];k[:]=r.uniform(.8,.98) if r.random()<.55 else farbe(r)
    if r.random()<.75:
        for _ in range(int(r.integers(1,5))):x,y=int(r.integers(W)),int(r.integers(H));k[y:y+int(r.uniform(.1,.6)*H),x:x+int(r.uniform(.1,.8)*W)]=farbe(r)
        for _ in range(int(r.integers(0,14))):y=int(r.integers(H));x=int(r.integers(W));b=np.zeros((H,W),'u1');cv2.putText(b,''.join(chr(r.integers(33,122)) for _ in range(r.integers(1,18))),(x,y),int(r.integers(0,4)),r.uniform(.25,2),255,int(r.integers(1,3)),cv2.LINE_AA);leg(k,b.astype('f4')/255,farbe(r))
        for _ in range(int(r.integers(0,9)) if bilder is not None and r.random()<.5 else 0):
            i=int(r.integers(1000));b=bilder[i//40*72:i//40*72+72,i%40*72:i%40*72+72].astype('f4')/255;z=int(r.uniform(16,130));b=cv2.resize(b,(z,z));x,y=int(r.integers(W)),int(r.integers(H));q=k[y:y+z,x:x+z];b=b[:q.shape[0],:q.shape[1]];q[:]=q*(1-b[...,3:])+b[...,:3]*farbe(r)*b[...,3:]
    M=cv2.getRotationMatrix2D((W/2,H/2),r.uniform(0,360),1.);M[:,2]+=r.uniform(0,n,2)-[W/2,H/2];m=cv2.warpAffine(np.ones((H,W),'f4'),M,(n,n),flags=cv2.INTER_LINEAR);schatten(B,m,r,px,r.uniform(.2,6));leg(B,m,cv2.warpAffine(k,M,(n,n),borderMode=cv2.BORDER_REPLICATE));return m
def schnur(B,r,px):
    n=len(B);p=[r.uniform(0,n,2)];a=r.uniform(0,6.283);w=r.normal(0,.05);l=r.uniform(1,4)/px
    for _ in range(int(r.integers(15,120))):a+=w;w=.92*w+r.normal(0,.03);p.append(p[-1]+l*np.array([np.cos(a),np.sin(a)]))
    m=np.zeros((n,n),'f4');d=max(1,int(round(r.choice([.6,1,2,4,6])/px)));cv2.polylines(m,[np.array(p).astype('i4')],False,1.,d,cv2.LINE_AA);schatten(B,m,r,px,d*px);leg(B,m,farbe(r)*np.clip(.6+.5*np.minimum(cv2.distanceTransform((m>.5).astype('u1'),cv2.DIST_L2,3)/max(d/2,1),1),0,1.1)[...,None]);return m
def folie(B,r,px):
    n=len(B);w,h=r.uniform(15,70,2)/px;t=np.linspace(0,6.283,48,endpoint=False);e=r.uniform(3,9);q=np.stack([np.sign(np.cos(t))*abs(np.cos(t))**(2/e)*w/2,np.sign(np.sin(t))*abs(np.sin(t))**(2/e)*h/2],1);a=r.uniform(0,6.283);p=(q@np.array([[np.cos(a),np.sin(a)],[-np.sin(a),np.cos(a)]])+r.uniform(0,n,2)).astype('i4')
    m=np.zeros((n,n),'f4');cv2.fillPoly(m,[p],1.,cv2.LINE_AA);k=np.zeros((n,n),'f4');cv2.polylines(k,[p],True,1.,max(1,int(r.uniform(.4,1.5)/px)),cv2.LINE_AA);v=r.uniform(.08,.45);leg(B,m*v,np.full(3,r.uniform(.75,1),'f4'));leg(B,k*r.uniform(.2,.7),np.full(3,r.choice([.3,.6,1.]),'f4'));return m
def riss(B,r,px):
    """Risse, Fugen und Äste im Holz."""
    n=len(B);m=np.zeros((n,n),'f4');u=r.random()
    if u<.45:
        p=[r.uniform(0,n,2)];a=r.uniform(0,6.283)
        for _ in range(int(r.integers(5,30))):p.append(p[-1]+r.uniform(.5,3)/px*np.array([np.cos(a+r.normal(0,.35)),np.sin(a+r.normal(0,.35))]))
        for i in range(len(p)-1):cv2.line(m,tuple(map(int,p[i])),tuple(map(int,p[i+1])),1.,max(1,int(r.uniform(.2,2)/px)),cv2.LINE_AA)
    elif u<.75:
        x,y=r.uniform(0,n,2);d=r.uniform(2,14)/px;a=r.uniform(0,180);cv2.ellipse(m,((x,y),(d*2*r.uniform(.3,1),d*2),a),1.,-1,cv2.LINE_AA);m=np.clip(cv2.GaussianBlur(m,(0,0),max(.6,d*r.uniform(.05,.35)))*r.uniform(.6,1),0,1)
    else:a=r.uniform(0,3.14);x,y=r.uniform(0,n,2);d=2*n*np.array([np.cos(a),np.sin(a)]);cv2.line(m,(int(x-d[0]),int(y-d[1])),(int(x+d[0]),int(y+d[1])),1.,max(1,int(r.uniform(.2,2)/px)),cv2.LINE_AA)
    leg(B,cv2.GaussianBlur(m,(0,0),r.uniform(.4,1.5))*r.uniform(.4,.95),B*r.uniform(.05,.6));return m
def kruemel(B,r,px):
    n=len(B);m=np.zeros((n,n),'f4')
    for _ in range(int(r.integers(1,7))):x,y=r.uniform(0,n,2);d=r.uniform(.8,5)/px;cv2.ellipse(m,((x,y),(d,d*r.uniform(.4,1)),r.uniform(0,180)),1.,-1,cv2.LINE_AA)
    schatten(B,m,r,px,r.uniform(.2,2));leg(B,m,farbe(r));return m
def male(B,r,px,T,bilder=None):
    """Malt zufällige Dinge auf den Boden B (0..1). Gibt die bemalte Fläche zurück."""
    S=np.zeros(B.shape[:2],bool);W=((riss,.45,3),(kruemel,.2,1),(schnur,.2,2),(folie,.15,3),(papier,.3,1),(stoff,.3,2))
    for f,p,k in W:
        if r.random()<p:
            for _ in range(int(r.integers(1,k+1))):S|=(f(B,r,px,T) if f is stoff else f(B,r,px,bilder) if f is papier else f(B,r,px))>.4
    np.clip(B,0,1,B);return S
