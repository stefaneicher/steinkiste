# Antworten der ausgelieferten Netze, 2 Drehungen gemittelt wie in der App; Ergebnis roh speichern
WEB=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../../web/')
import numpy as np,onnxruntime as o,sys
so=o.SessionOptions();so.intra_op_num_threads=4;S=o.InferenceSession(sys.argv[3] if len(sys.argv)>3 else WEB+'netze/namen.onnx',so)
def antwort(A,g,dreh=2):
    K=[];F=[]
    for i in range(0,len(A),128):
        x=A[i:i+128].astype('f4').transpose(0,3,1,2)/255;m=g[i:i+128].astype('f4');k=f=0
        for d in range(dreh):a,b=S.run(None,{'bild':np.ascontiguousarray(np.rot90(x,-d,(2,3))),'groesse':m});k=k+a/dreh;f=f+b/dreh
        K.append(k.astype('f2'));F.append(f.astype('f2'))
    return np.concatenate(K),np.concatenate(F)
if __name__=='__main__':
    z=np.load(sys.argv[1]);A,Y=z['A'],z['Y'];s=A.shape
    k,f=antwort(A.reshape(-1,112,112,3),Y[...,2].ravel());np.savez(sys.argv[2],k=k.reshape(*s[:-3],-1),f=f.reshape(*s[:-3],-1),Y=Y)
