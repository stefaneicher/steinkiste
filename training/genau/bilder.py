WEB=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../../web/')
import numpy as np,cv2,json,os,shutil,onnxruntime as o
Z=WEB+'genau'
for a in('foto','lern','3d'):os.makedirs(f'{Z}/{a}',exist_ok=True)
N=[401,402,404,405,406,407,408,409]
for n in N:
    a=cv2.imread(f'fotos/b{n}.jpg');cv2.imwrite(f'{Z}/foto/{n}.webp',cv2.resize(a,(1400,1330),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,74]);shutil.copy(f'foto{n}.json',f'{Z}/foto/{n}.json')
for f in os.listdir('3d'):shutil.copy('3d/'+f,f'{Z}/3d/{f}')
z=np.load('data/s0.npz');A,I=z['A'][:6],z['I'][:6];S=o.InferenceSession(WEB+'netze/finder.onnx');r=np.random.default_rng(2)
for j in range(6):
    w=lambda n,b,q=78,i=cv2.INTER_CUBIC:cv2.imwrite(f'{Z}/lern/{j}-{n}.webp',cv2.resize(b,(480,480),interpolation=i),[cv2.IMWRITE_WEBP_QUALITY,q])
    w('bild',A[j][...,::-1]);m=I[j];h=(np.arange(m.max()+2)*67+20)%180;c=cv2.cvtColor(np.stack([h,np.full_like(h,150),np.full_like(h,235)],-1)[None].astype('u1'),cv2.COLOR_HSV2BGR)[0];b=c[np.maximum(m,0)];b[m<0]=(15,21,23);w('wahr',b.astype('u1'),i=cv2.INTER_NEAREST)
    p=1/(1+np.exp(-S.run(None,{'bild':A[j:j+1].astype('f4').transpose(0,3,1,2)/255})[0][0]));b=(np.array([23,21,15])*0+np.array([15,21,23])+p[0][...,None]*np.array([20,150,200])+(p[1]>.7)[...,None]*p[1][...,None]*np.array([220,84,32])).clip(0,255).astype('u1');w('sagt',b)
