"""Strict neutral-art regression gate for local GLB rig experiments.
Conservative: surface retopology/new visible parts need explicit review, never auto-admit.
Usage: python verify_static_art.py reference.glb candidate.glb [--report report.json]
"""
import argparse, hashlib, json, struct
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation

def read(path):
    raw=Path(path).read_bytes(); assert raw[:4]==b'glTF' and struct.unpack_from('<I',raw,8)[0]==len(raw)
    n=struct.unpack_from('<I',raw,12)[0]; j=json.loads(raw[20:20+n]); b=raw[28+n:]
    assert len(b)==j['buffers'][0]['byteLength']; return j,b

def get(j,b,i):
    a=j['accessors'][i]; assert 'sparse' not in a; v=j['bufferViews'][a['bufferView']]; dt=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1',5122:'<i2',5120:'i1'}[a['componentType']]); n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    return np.ndarray((a['count'],n),dt,buffer=b,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',dt.itemsize*n),dt.itemsize)).copy()

def digest(x): return hashlib.sha256(x).hexdigest()
def js(x): return json.dumps(x,sort_keys=True,separators=(',',':')).encode()
def image_hash(j,b,img):
    assert 'bufferView' in img, 'external image unsupported'; v=j['bufferViews'][img['bufferView']]; o=v.get('byteOffset',0);return digest(b[o:o+v['byteLength']])

def snapshot(path):
    j,b=read(path); nodes=j['nodes']; parent={i:k for k,n in enumerate(nodes) for i in n.get('children',[])}; mats={}
    def matrix(i):
        if i in mats: return mats[i]
        n=nodes[i];m=np.eye(4)
        if 'matrix' in n: m=np.array(n['matrix']).reshape(4,4).T
        else:
            m[:3,:3]=Rotation.from_quat(n.get('rotation',[0,0,0,1])).as_matrix()*np.array(n.get('scale',[1,1,1]));m[:3,3]=n.get('translation',[0,0,0])
        mats[i]=matrix(parent[i])@m if i in parent else m;return mats[i]
    active=set()
    def visit(i):
        if i in active:return
        active.add(i)
        for k in nodes[i].get('children',[]):visit(k)
    for i in j['scenes'][j.get('scene',0)]['nodes']:visit(i)
    parts={}; rest={};triangles=0
    for i in sorted(active):
        n=nodes[i]
        if 'mesh' not in n:continue
        mesh=j['meshes'][n['mesh']]
        for k,p in enumerate(mesh['primitives']):
            name=f"{n['name']}:{k}"; assert name not in parts; a=p['attributes']; attrs={key:digest(get(j,b,v).tobytes()) for key,v in a.items() if key not in ('JOINTS_0','WEIGHTS_0')}; targets=[{key:digest(get(j,b,v).tobytes()) for key,v in t.items()} for t in p.get('targets',[])]; ind=get(j,b,p['indices']);assert p.get('mode',4)==4;triangles+=ind.size//3
            parts[name]={'attrs':attrs,'indices':digest(ind.tobytes()),'material':p.get('material'),'targets':targets,'defaultWeights':n.get('weights',mesh.get('weights',[]))}
            pos=get(j,b,a['POSITION']).astype(float)
            for w,t in zip(parts[name]['defaultWeights'],p.get('targets',[])):
                if w and 'POSITION' in t:pos+=w*get(j,b,t['POSITION'])
            if 'skin' in n and 'JOINTS_0' in a:
                skin=j['skins'][n['skin']];ib=get(j,b,skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float);m=np.stack([matrix(k) for k in skin['joints']])@ib;ji=get(j,b,a['JOINTS_0']);ww=get(j,b,a['WEIGHTS_0']).astype(float); pp=np.c_[pos,np.ones(len(pos))]; pos=np.einsum('nk,nkij,nj->ni',ww,m[ji],pp)[:,:3]
            else:pos=pos@matrix(i)[:3,:3].T+matrix(i)[:3,3]
            rest[name]=pos
    appearance={'materials':j.get('materials',[]),'textures':j.get('textures',[]),'samplers':j.get('samplers',[]),'images':[image_hash(j,b,x) for x in j.get('images',[])]}
    return parts,rest,appearance,triangles

def check(reference,candidate):
    a,ar,am,at=snapshot(reference);b,br,bm,bt=snapshot(candidate); common=set(a)&set(b);modified=sorted(k for k in common if a[k]!=b[k]);missing=sorted(set(a)-set(b));added=sorted(set(b)-set(a));deltas={k:float(np.max(np.abs(ar[k]-br[k]))) for k in common if ar[k].shape==br[k].shape}; max_delta=max(deltas.values(),default=0.)
    # A strict fast path for no exterior geometry/material changes. This is not a PBR or dynamic visual test.
    passed=not (modified or missing or added) and am==bm and at==bt and max_delta<=2e-7
    return {'pass':passed,'referenceTriangles':at,'candidateTriangles':bt,'modifiedSurfacePrimitives':modified,'missingSurfacePrimitives':missing,'addedSurfacePrimitives':added,'materialTextureIdentity':am==bm,'maxComparableNeutralVertexComponentDelta':max_delta,'comparableParts':len(deltas),'limits':'Strict identity fast path only. Re-topology or new parts require separate reviewed render gates; no PBR, hidden-surface, or motion certification.'}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('reference');p.add_argument('candidate');p.add_argument('--report');a=p.parse_args();r=check(a.reference,a.candidate);s=json.dumps(r,indent=2);print(s)
    if a.report:Path(a.report).write_text(s+'\n')
    raise SystemExit(0 if r['pass'] else 1)
