"""Netze als ONNX ausgeben; Gewichte als 16-Bit gespeichert, gerechnet wird in 32-Bit."""
import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import torch,onnx,numpy as np,os
from onnx import numpy_helper,helper,TensorProto
from netze import *
def halb(p):
    m=onnx.load(p);g=m.graph;neu=[];cast=[]
    for t in g.initializer:
        a=numpy_helper.to_array(t)
        if a.dtype==np.float32 and a.size>64:
            neu.append(numpy_helper.from_array(a.astype(np.float16),t.name+'_h'));cast.append(helper.make_node('Cast',[t.name+'_h'],[t.name],to=TensorProto.FLOAT))
        else:neu.append(t)
    del g.initializer[:];g.initializer.extend(neu);n=list(g.node);del g.node[:];g.node.extend(cast+n);del g.value_info[:];onnx.checker.check_model(m);onnx.save(m,p)
def aus(m,ein,p,i,o,dyn):
    m.eval();torch.onnx.export(m,ein,p,input_names=i,output_names=o,dynamic_axes=dyn,opset_version=17,dynamo=False);halb(p);print(p,os.path.getsize(p)/1e6,'MB')
if __name__=='__main__':
    z=sys.argv[1];os.makedirs(z,exist_ok=True)
    if 'finder' in sys.argv:
        f=Finder();f.load_state_dict(torch.load('finder.pt'));aus(f,(torch.zeros(1,3,320,320),),z+'/finder.onnx',['bild'],['karte'],{'bild':{2:'h',3:'w'},'karte':{2:'h2',3:'w2'}})
    if 'namen' in sys.argv:
        n=Namen(1002,48);n.load_state_dict(torch.load('namen.pt'));aus(n,(torch.zeros(2,3,144,144),torch.ones(2)*20,torch.zeros(2,3)),z+'/namen.onnx',['bild','groesse','blick'],['form','farbe'],{'bild':{0:'n'},'groesse':{0:'n'},'blick':{0:'n'},'form':{0:'n'},'farbe':{0:'n'}})
    if 'mass' in sys.argv:
        from massstab import Massnetz
        n=Massnetz();n.load_state_dict(torch.load('mass.pt'));aus(n,(torch.zeros(2,3,112,112),),z+'/mass.onnx',['bild'],['groesse'],{'bild':{0:'n'},'groesse':{0:'n'}})
    if 'rahmen' in sys.argv:
        from rahmen import Rahmen
        n=Rahmen();n.load_state_dict(torch.load('rahmen.pt'));aus(n,(torch.zeros(2,4,96,96),torch.ones(2,3)*20),z+'/rahmen.onnx',['bild','groesse'],['rahmen'],{'bild':{0:'n'},'groesse':{0:'n'},'rahmen':{0:'n'}})
