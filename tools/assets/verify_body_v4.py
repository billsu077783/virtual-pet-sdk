"""Verify serialized V4 skin/animation interpolants at 9 regression and 33 new-clip samples."""
import json,sys
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation,Slerp
from prepare_body_v3 import parse,read,accessor,edges
from prepare_body_v4 import sha,HASH

def load(path):
    j,b=parse(path.read_bytes());p=read(j,b,0).astype(float);f=read(j,b,3).reshape(-1,3);skin=j['skins'][0];nodes=skin['joints'];a=j['meshes'][0]['primitives'][0]['attributes'];w=np.zeros((len(p),len(nodes)));np.put_along_axis(w,accessor(j,b,a['JOINTS_0'],'<u2',4),accessor(j,b,a['WEIGHTS_0'],'<f4',4),axis=1);parents=[next((i for i,n in enumerate(nodes) if k in j['nodes'][n].get('children',[])),-1) for k in nodes];local=np.array([j['nodes'][n].get('translation',[0,0,0]) for n in nodes]);ibm=accessor(j,b,skin['inverseBindMatrices'],'<f4',16).reshape(-1,4,4).transpose(0,2,1).astype(float)
    return j,b,p,f,nodes,w,parents,local,ibm

def sample(data,clip,ts):
    j,b,p,f,nodes,w,parents,local,ibm=data;count=len(nodes);rot=np.broadcast_to(np.eye(3),(len(ts),count,3,3)).copy();tr=np.broadcast_to(local,(len(ts),count,3)).copy()
    for c in clip['channels']:
        sm=clip['samplers'][c['sampler']];t=accessor(j,b,sm['input'],'<f4',1).ravel();k=nodes.index(c['target']['node']);path=c['target']['path'];assert sm.get('interpolation','LINEAR')=='LINEAR'
        if path=='rotation':rot[:,k]=Slerp(t,Rotation.from_quat(accessor(j,b,sm['output'],'<f4',4)))(ts).as_matrix()
        elif path=='translation':tr[:,k]=np.stack([np.interp(ts,t,v) for v in accessor(j,b,sm['output'],'<f4',3).T],axis=1)
        else:raise ValueError(path)
    for i in range(len(ts)):
        mats=[]
        for k,par in enumerate(parents):
            m=np.eye(4);m[:3,:3]=rot[i,k];m[:3,3]=tr[i,k];mats.append(m if par<0 else mats[par]@m)
        m=np.array(mats);skin=m@ibm;out=sum(w[:,k,None]*(p@skin[k,:3,:3].T+skin[k,:3,3]) for k in range(count));yield out,m

def verify(src,dst):
    assert sha(src.read_bytes())==HASH
    a=load(src);b=load(dst);p=b[2];f=b[3];w=b[5];j=b[0];assert np.array_equal(a[2],p) and np.array_equal(a[3],f);s,e=edges(f).T;l=np.linalg.norm(p[s]-p[e],axis=1);ok=l>1e-10;s,e,l=s[ok],e[ok],l[ok];out={'v3RegressionMaxVertexDelta':0.,'newClips':[],'regressionSamplesPerClip':9,'newSamplesPerClip':33}
    for i,c in enumerate(j['animations']):
        t=np.linspace(0,2,9 if i<16 else 33);seq=sample(b,c,t)
        if i<16:
            out['v3RegressionMaxVertexDelta']=max(out['v3RegressionMaxVertexDelta'],max(float(np.linalg.norm(q-r,axis=1).max()) for (q,_),(r,_) in zip(seq,sample(a,a[0]['animations'][i],t))))
        else:
            row={'name':c['name'],'maxEdgesOver20':0,'maxRatio':0.,'minRatio':1.,'zeroAreaMax':0};ankles=[k for k,n in enumerate(b[4]) if j['nodes'][n]['name'].endswith('_ankle')];is_ik='IK (baked)' in c['name'];
            for q,m in seq:
                ratio=np.linalg.norm(q[s]-q[e],axis=1)/l;area=np.linalg.norm(np.cross(q[f[:,1]]-q[f[:,0]],q[f[:,2]]-q[f[:,0]]),axis=1);row['maxEdgesOver20']=max(row['maxEdgesOver20'],int((abs(ratio-1)>.2).sum()));row['maxRatio']=max(row['maxRatio'],float(ratio.max()));row['minRatio']=min(row['minRatio'],float(ratio.min()));row['zeroAreaMax']=max(row['zeroAreaMax'],int((area==0).sum()))
                if is_ik:
                    for k in ankles:
                        mask=(w[:,k]>.999999)&(p[:,1]<-.88);row['soleMaxDrift']=max(row.get('soleMaxDrift',0),float(np.linalg.norm((q-p)[mask],axis=1).max()));row['ankleMaxDrift']=max(row.get('ankleMaxDrift',0),float(np.linalg.norm(m[k,:3,3]-np.linalg.inv(b[-1][k])[:3,3])))
            out['newClips'].append(row)
    assert out['v3RegressionMaxVertexDelta']<2e-7
    assert all(r['zeroAreaMax']==0 for r in out['newClips'])
    return out
if __name__=='__main__':print(json.dumps(verify(Path(sys.argv[1]),Path(sys.argv[2])),indent=2))
