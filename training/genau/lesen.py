import numpy as np,json,subprocess,os
def deute(k,f,name):
    k.astype('f4').tofile(name+'.k');f.astype('f4').tofile(name+'.f');subprocess.run(['node',__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'deute.mjs'),name+'.k',name+'.f',str(len(k)),name+'.json'],check=True);os.remove(name+'.k');os.remove(name+'.f');return json.load(open(name+'.json'))
def lade(p):
    Z=[np.load(f'r_{p}{w}.npz') for w in range(4)];return [np.concatenate([z[q] for z in Z]) for q in('k','f','Y')]
