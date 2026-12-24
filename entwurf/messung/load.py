import pyarrow.parquet as pq,json,struct,numpy as np,pickle
f=pq.ParquetFile('data/t.parquet');print(f.schema_arrow.names,f.num_row_groups)
def glb(b):
    n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=b[20+n+8:]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0)
        dt={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']];k={'SCALAR':1,'VEC3':3}[a['type']];s=v.get('byteStride')
        z=np.dtype(dt).itemsize*k
        if s and s!=z:return np.stack([np.frombuffer(B,dt,k,o+q*s) for q in range(a['count'])])
        return np.frombuffer(B,dt,a['count']*k,o).reshape(-1,k)
    out=[]
    def walk(i,M):
        nd=j['nodes'][i];m=np.eye(4)
        if 'matrix' in nd:m=np.array(nd['matrix']).reshape(4,4).T
        else:
            if 'scale' in nd:m=np.diag([*nd['scale'],1.])
            if 'rotation' in nd:
                x,y,z,w=nd['rotation'];R=np.eye(4);R[:3,:3]=[[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]];m=R@m
            if 'translation' in nd:T=np.eye(4);T[:3,3]=nd['translation'];m=T@m
        M=M@m
        if 'mesh' in nd:
            for p in j['meshes'][nd['mesh']]['primitives']:
                P=acc(p['attributes']['POSITION'])@M[:3,:3].T+M[:3,3];out.append(P[acc(p['indices']).ravel().astype(int)] if 'indices' in p else P)
        for c in nd.get('children',[]):walk(c,M)
    for r in j['scenes'][j.get('scene',0)]['nodes']:walk(r,np.eye(4))
    return (np.concatenate(out)*1000).astype('f4').reshape(-1,3,3)
parts=[];names=f.schema_arrow.names
for b in f.iter_batches(batch_size=100):
    for r in b.to_pylist():
        m=[r[k] for k in names if isinstance(r[k],dict) and r[k].get('bytes') and r[k]['bytes'][:4]==b'glTF']
        if m:parts.append((r['id'],r['title'],r['category'],glb(m[0]['bytes'])))
print(len(parts));p=parts[0];print(p[:3],p[3].reshape(-1,3).min(0),p[3].reshape(-1,3).max(0));pickle.dump(parts,open('data/p.pkl','wb'))
