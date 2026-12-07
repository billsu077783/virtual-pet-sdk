"""M1-02 head-only skin probe; not production rig or retopology.
Usage: python prepare_neck_v2.py <clean.glb> <private-dir>. Requires NumPy.
"""
import json, sys, hashlib, struct
from pathlib import Path
import numpy as np
from prepare_head_probe import CLEAN, PIVOT, ANCHOR, parse, pack, read, smooth

V1=(-.24,-.08,-.14,-.07,0,.18)
V2=(-.34,-.08,-.14,-.07,-.25,.05)
POSES=[('Yaw +15','y',15),('Yaw -15','y',-15),('Tilt +10','z',10),('Tilt -10','z',-10)]
def sha(b): return hashlib.sha256(b).hexdigest()
def require(ok,msg):
    if not ok: raise ValueError(msg)
def field(p,params):
    a,b,c,d,g,h=params
    front,df=smooth(p[:,1],a,b); rear,dr=smooth(p[:,1],c,d); gate,dg=smooth(p[:,2],g,h)
    return rear+gate*(front-rear),np.column_stack((np.zeros(len(p)),dr+gate*(df-dr),dg*(front-rear)))
def rotation(axis,deg):
    t=np.deg2rad(deg); c,s=np.cos(t),np.sin(t)
    return np.array([[c,0,s],[0,1,0],[-s,0,c]]) if axis=='y' else np.array([[c,-s,0],[s,c,0],[0,0,1]])
def main(source,outdir):
    raw=source.read_bytes();require(sha(raw)==CLEAN,'Wrong source hash')
    j,b=parse(raw); p=read(j,b,0).astype(float); f=read(j,b,3).reshape(-1,3)
    w1,g1=field(p,V1); w2,g2=field(p,V2)
    edges=np.unique(np.sort(np.concatenate((f[:,[0,1]],f[:,[1,2]],f[:,[2,0]])),axis=1),axis=0); s,e=edges.T
    old=np.linalg.norm(p[s]-p[e],axis=1);valid=old>1e-10;s,e,old=s[valid],e[valid],old[valid]
    def active(w): return ((w[s]>1e-8)&(w[s]<1-1e-8))|((w[e]>1e-8)&(w[e]<1-1e-8))|(abs(w[s]-w[e])>1e-8)
    r1,r2=active(w1),active(w2); union=r1|r2
    head=p[:,1]>=-.07; body=p[:,1]<-.34; tail=(p[:,2]<-.25)&(p[:,1]<-.14)
    require(np.all(w2[head]==1) and np.all(w2[body]==0) and np.all(w2[tail]==0),'Fixed region moved')
    weights=np.zeros((len(p),4),dtype='<f4');weights[:,1]=w2;weights[:,0]=1-weights[:,1]
    w2f=weights[:,1].astype(float)
    _,ids=np.unique(p,axis=0,return_inverse=True);lo=np.full(ids.max()+1,np.inf);hi=np.full(ids.max()+1,-np.inf);np.minimum.at(lo,ids,w2f);np.maximum.at(hi,ids,w2f)
    require(np.all(lo==hi),'Seam weights differ')
    require(np.all(weights>=0) and np.allclose(weights.sum(1),1,atol=1e-7),'Invalid weights')
    report={'sourceHash':CLEAN,'triangles':len(f),'vertices':len(p),'method':'two-joint linear blend skinning; same pivot as v1; analytic smoothstep weight field','v1':V1,'v2':V2,'v1TransitionEdges':int(r1.sum()),'v2TransitionEdges':int(r2.sum()),'unionEdges':int(union.sum()),'fixedHeadVertices':int(head.sum()),'fixedLowerBodyVertices':int(body.sum()),'fixedTailRegionVertices':int(tail.sum()),'seamWeightMaxDifference':float(max(hi-lo)),'poseTests':[]}
    for name,axis,deg in POSES:
        R=rotation(axis,deg);delta=(p-PIVOT)@(R-np.eye(3)).T;row={'pose':name}
        for label,w,g in [('v1',w1,g1),('v2',w2f,g2)]:
            q=p+w[:,None]*delta;ratio=np.linalg.norm(q[s]-q[e],axis=1)/old;err=abs(ratio-1)
            J=np.eye(3)[None]+w[:,None,None]*(R-np.eye(3))[None]+delta[:,:,None]*g[:,None,:]
            area=np.linalg.norm(np.cross(q[f[:,1]]-q[f[:,0]],q[f[:,2]]-q[f[:,0]]),axis=1)
            row[label]={'edgesOver20PercentUnion':int((err[union]>.2).sum()),'p95Union':float(np.percentile(err[union],95)),'minRatioUnion':float(ratio[union].min()),'maxRatioUnion':float(ratio[union].max()),'edgesOver20PercentAll':int((err>.2).sum()),'minAnalyticalJacobian':float(np.linalg.det(J).min()),'zeroAreaTriangles':int((area==0).sum()),'maxTailRegionDisplacement':float(np.max(np.linalg.norm((q-p)[tail],axis=1)))}
        require(row['v2']['edgesOver20PercentUnion']<row['v1']['edgesOver20PercentUnion'],'No improvement')
        require(row['v2']['minAnalyticalJacobian']>0 and row['v2']['zeroAreaTriangles']==0 and row['v2']['maxTailRegionDisplacement']==0,'Deformation gate failed')
        report['poseTests'].append(row)
    out=json.loads(json.dumps(j)); binary=bytearray(b)
    def add(arr,kind,ctype,target=None,bounds=False):
        binary.extend(b'\0'*(-len(binary)%4)); offset=len(binary); data=arr.tobytes();binary.extend(data)
        v={'buffer':0,'byteOffset':offset,'byteLength':len(data)}
        if target:v['target']=target
        vi=len(out['bufferViews']);out['bufferViews'].append(v)
        a={'bufferView':vi,'componentType':ctype,'count':len(arr),'type':kind}
        if bounds:a.update(min=[float(arr.min())],max=[float(arr.max())])
        ai=len(out['accessors']);out['accessors'].append(a);return ai
    joints=np.zeros((len(p),4),dtype='<u2');joints[:,1]=1
    a=out['meshes'][0]['primitives'][0]['attributes'];a['JOINTS_0']=add(joints,'VEC4',5123,34962);a['WEIGHTS_0']=add(weights,'VEC4',5126,34962)
    ibm=np.stack([np.eye(4),np.eye(4)]).astype('<f4');ibm[1,:3,3]=-PIVOT;ibm=ibm.transpose(0,2,1).copy()
    inverse=add(ibm,'MAT4',5126)
    out['nodes'][0].update(name='dragon_mesh',skin=0)
    out['nodes'] += [{'name':'body_probe_joint','children':[2]},{'name':'head_probe_joint','translation':PIVOT.tolist(),'children':[3]},{'name':'head_anchor','translation':(ANCHOR-PIVOT).tolist(),'extras':{'slot':'head','status':'provisional'}}]
    out['scenes'][0]['nodes']=[0,1];out['skins']=[{'name':'head_only_diagnostic_skin','joints':[1,2],'skeleton':1,'inverseBindMatrices':inverse}]
    times=add(np.array([0,.5,1],dtype='<f4'),'SCALAR',5126,bounds=True);out['animations']=[]
    for name,axis,deg in POSES:
        t=np.deg2rad(deg)/2;q=[0,0,0,np.cos(t)];q[1 if axis=='y' else 2]=np.sin(t)
        rot=add(np.array([[0,0,0,1],q,[0,0,0,1]],dtype='<f4'),'VEC4',5126)
        out['animations'].append({'name':name,'samplers':[{'input':times,'output':rot,'interpolation':'LINEAR'}],'channels':[{'sampler':0,'target':{'node':2,'path':'rotation'}}]})
    binary.extend(b'\0'*(-len(binary)%4));out['buffers'][0]['byteLength']=len(binary);out['asset']['generator']='Virtual Pet M1-02 / head-only diagnostic skin v2'
    out['extras']['headSkinProbe']={'sourceHash':CLEAN,'status':'diagnostic_not_production_rig','pivot':PIVOT.tolist(),'anchor':ANCHOR.tolist(),'weightField':V2}
    result=pack(out,bytes(binary));rj,rb=parse(result)
    require(rb[:len(b)]==b and rj['accessors'][:len(j['accessors'])]==j['accessors'] and rj['materials']==j['materials'],'Source geometry/texture changed')
    def arr(i,dtype,cols):
        ac=rj['accessors'][i];bv=rj['bufferViews'][ac['bufferView']];return np.frombuffer(rb,dtype=dtype,count=ac['count']*cols,offset=bv['byteOffset']+ac.get('byteOffset',0)).reshape(-1,cols)
    ww=arr(a['WEIGHTS_0'],'<f4',4);jj=arr(a['JOINTS_0'],'<u2',4);im=arr(inverse,'<f4',16).reshape(2,4,4).transpose(0,2,1);T=np.eye(4);T[:3,3]=PIVOT;require(np.max(abs(T@im[1]-np.eye(4)))<1e-7,'Rest skin not identity')
    require(np.array_equal(jj,joints) and np.array_equal(ww,weights),'Serialized weights differ')
    for clip,(_,axis,deg) in zip(rj['animations'],POSES):
        q=arr(clip['samplers'][0]['output'],'<f4',4)[1].astype(float);q/=np.linalg.norm(q);x,y,z,w=q
        R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
        require(np.max(abs(R-rotation(axis,deg)))<1e-7,'Serialized animation differs')
    report['asset']={'file':'jade-dragon-01-head-skin-probe-v2.glb','bytes':len(result),'sha256':sha(result),'skins':1,'joints':2,'clips':4,'originalBinaryPrefixUnchanged':True,'restSkinIdentityVerified':True}
    report['limitations']='Analytical position tests only, not PBR or visual acceptance. Wider upper-chest transition must be visually checked. No self-intersection test, final skin normal validation, retopology, independent eyes, full rig or .blend source.'
    outdir.mkdir(parents=True,exist_ok=True)
    with (outdir/report['asset']['file']).open('xb') as fobj:fobj.write(result)
    with (outdir/'head-skin-probe-v2-report.json').open('x') as fobj:json.dump(report,fobj,indent=2)
    print(json.dumps(report,indent=2))
if __name__=='__main__':main(Path(sys.argv[1]),Path(sys.argv[2]))
