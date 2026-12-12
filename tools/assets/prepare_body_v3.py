"""M1-02 coupled torso/head skin diagnostic, not production full-body rig.
Usage: python prepare_body_v3.py <Clean-v1.glb> <V2.glb> <private-output-dir>
Requires NumPy, SciPy. Uses exact-coordinate welding only for weight calculation.
"""
import hashlib,json,sys
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix,diags
from scipy.sparse.linalg import spsolve
from scipy.spatial.transform import Rotation
from prepare_head_probe import CLEAN,PIVOT,ANCHOR,parse,pack,read,smooth
V2_HASH='080a4facc7569804fac239a299a40a0cfd7f6e479aa328f299fd3e3ea0b72449'
NAMES=['pelvis_probe','spine_probe','chest_probe','neck_probe','head_probe']
PIVOTS=np.array([[0,-.70,.32],[0,-.65,.36],[0,-.42,.35],[0,-.24,.345],[0,-.11,.345]])
KNOTS=[0,.2,.5,.85,1]; SHARES=np.array([.05,.10,.15,.70]); LAMBDA=.001

def sha(b):return hashlib.sha256(b).hexdigest()
def require(x,msg):
    if not x:raise ValueError(msg)
def accessor(j,b,i,dtype,cols):
    ac=j['accessors'][i];bv=j['bufferViews'][ac['bufferView']]
    return np.frombuffer(b,dtype=dtype,count=ac['count']*cols,offset=bv.get('byteOffset',0)+ac.get('byteOffset',0)).reshape(-1,cols)
def edges(f):return np.unique(np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1),axis=0)
def masks(p):
    x,y,z=p.T
    return y>=-.07,y<-.82,(z<-.25)&(y<-.14),y<-.84

def weights_for(p,f):
    u,inv=np.unique(p,axis=0,return_inverse=True);a,b=edges(inv[f]).T;length=np.linalg.norm(u[a]-u[b],axis=1);keep=length>0;a,b,length=a[keep],b[keep],length[keep]
    adj=coo_matrix((np.tile(1/np.maximum(length,.001),2),(np.r_[a,b],np.r_[b,a])),shape=(len(u),len(u))).tocsr();degree=np.asarray(adj.sum(1)).ravel();lap=diags(degree)-adj
    head,lower,tail,_=masks(u);fixed=head|lower|tail;free=~fixed
    t=np.zeros(len(u));t[head]=1;prior=smooth(u[:,1],-.82,-.07)[0]
    t[free]=spsolve(lap[free][:,free]+diags(LAMBDA*degree[free]),-lap[free][:,fixed]@t[fixed]+LAMBDA*degree[free]*prior[free])
    require(np.isfinite(t).all() and t.min()>=-1e-8 and t.max()<=1+1e-8,'Invalid harmonic field')
    w=np.stack([np.interp(t,KNOTS,np.eye(5)[k]) for k in range(5)],axis=1)[inv]
    # Standard glTF JOINTS_0/WEIGHTS_0 with at most 2 nonzero influences.
    joints=np.argsort(-w,axis=1,kind='stable')[:,:4].astype('<u2');weights=np.take_along_axis(w,joints,axis=1).astype('<f4');weights[:,0]=1-weights[:,1:].sum(1)
    dense=np.zeros_like(w);np.put_along_axis(dense,joints,weights,axis=1)
    require(np.all(weights>=0) and np.allclose(weights.sum(1),1,atol=1e-7) and np.all((weights>0).sum(1)<=2),'Invalid weights')
    require(np.array_equal(dense,dense[np.unique(inv,return_index=True)[1][inv]]),'Seam mismatch')
    return joints,weights,dense

def transforms(axis,angle,assist=0):
    angles=np.r_[assist,(angle-assist)*SHARES];qs=Rotation.from_rotvec(np.eye(3)[axis]*np.deg2rad(angles)[:,None]);local=qs.as_matrix();M=np.eye(3);t=np.zeros(3);rot=[];trans=[]
    for k in range(5):
        center=M@PIVOTS[k]+t;M=M@local[k];t=center-M@PIVOTS[k];rot.append(M.copy());trans.append(t.copy())
    return qs.as_quat(),np.array(rot),np.array(trans)

def deform(p,w,axis,angle,assist=0):
    _,r,t=transforms(axis,angle,assist);return sum(w[:,k,None]*(p@r[k].T+t[k]) for k in range(5))

def run(clean,v2,out):
    raw=clean.read_bytes();old=v2.read_bytes();require(sha(raw)==CLEAN and sha(old)==V2_HASH,'Wrong frozen input')
    j,b=parse(raw);vj,vb=parse(old);p=read(j,b,0).astype(float);f=read(j,b,3).reshape(-1,3);va=vj['meshes'][0]['primitives'][0]['attributes'];v2w=accessor(vj,vb,va['WEIGHTS_0'],'<f4',4)[:,1].astype(float)
    require(np.array_equal(read(vj,vb,0),read(j,b,0)),'V2 geometry mismatch')
    joints,weights,w=weights_for(p,f);head,lower,tail,foot=masks(p);require(np.all(w[head,4]==1) and np.all(w[lower|tail,0]==1),'Fixed region weights')
    s,e=edges(f).T;length=np.linalg.norm(p[s]-p[e],axis=1);valid=length>1e-10;s,e,length=s[valid],e[valid],length[valid]
    def metric(q):
        r=np.linalg.norm(q[s]-q[e],axis=1)/length;err=abs(r-1);areas=np.linalg.norm(np.cross(q[f[:,1]]-q[f[:,0]],q[f[:,2]]-q[f[:,0]]),axis=1)
        return {'edgesOver20Percent':int((err>.2).sum()),'p99AbsoluteRelativeLengthChange':float(np.percentile(err,99)),'maxLengthRatio':float(r.max()),'minLengthRatio':float(r.min()),'zeroAreaTriangles':int((areas==0).sum()),'maxFootRegionDisplacement':float(np.linalg.norm((q-p)[foot],axis=1).max()),'maxTailRegionDisplacement':float(np.linalg.norm((q-p)[tail],axis=1).max()),'minY':float(q[:,1].min())}
    poses=[('Yaw',1,d,0) for d in [-90,-60,-30,-15,15,30,60,90]]+[('Roll',2,d,0) for d in [-45,-10,10,45]]+[('Pitch',0,d,0) for d in [-45,30]]+[('Root assist yaw',1,d,d*2/3) for d in [-90,90]]
    report={'sourceHash':CLEAN,'v2Hash':V2_HASH,'vertices':len(p),'triangles':len(f),'edgesCompared':len(s),'jointNames':NAMES,'jointPivots':PIVOTS.tolist(),'rotationShares':SHARES.tolist(),'weightKnots':KNOTS,'harmonicPriorStrength':LAMBDA,'fixedFootRegionVertices':int(foot.sum()),'fixedTailRegionVertices':int(tail.sum()),'jointWeightedVertices':(w>0).sum(0).tolist(),'maximumInfluences':int((weights>0).sum(1).max()),'poses':[]}
    for name,axis,deg,assist in poses:
        R=Rotation.from_rotvec(np.eye(3)[axis]*np.deg2rad(deg)).as_matrix();q0=p+v2w[:,None]*((p-PIVOT)@(R-np.eye(3)).T);q=deform(p,w,axis,deg,assist);m=metric(q);require(m['zeroAreaTriangles']==0,'Degenerate pose')
        if not assist:require(m['maxFootRegionDisplacement']<1e-7 and m['maxTailRegionDisplacement']<1e-7,'Fixed region moved')
        samples=[metric(deform(p,w,axis,deg*t,assist*t)) for t in np.linspace(0,1,9)]
        report['poses'].append({'name':name,'degrees':deg,'rootAssistDegrees':assist,'headRelativeToPelvisDegrees':deg-assist,'v2':metric(q0),'v3':m,'sweep9Samples':{'maxEdgesOver20Percent':max(v['edgesOver20Percent'] for v in samples),'maxLengthRatio':max(v['maxLengthRatio'] for v in samples),'minLengthRatio':min(v['minLengthRatio'] for v in samples),'zeroAreaTrianglesMax':max(v['zeroAreaTriangles'] for v in samples)}})
    # Append to original BIN without modifying any geometry/texture accessor.
    jj=json.loads(json.dumps(j));bin=bytearray(b)
    def add(arr,kind,ctype,target=None,bounds=False):
        bin.extend(b'\0'*(-len(bin)%4));off=len(bin);data=arr.tobytes();bin.extend(data);v={'buffer':0,'byteOffset':off,'byteLength':len(data)}
        if target:v['target']=target
        vi=len(jj['bufferViews']);jj['bufferViews'].append(v);ac={'bufferView':vi,'componentType':ctype,'count':len(arr),'type':kind}
        if bounds:ac.update(min=[float(arr.min())],max=[float(arr.max())])
        ai=len(jj['accessors']);jj['accessors'].append(ac);return ai
    attrs=jj['meshes'][0]['primitives'][0]['attributes'];attrs['JOINTS_0']=add(joints,'VEC4',5123,34962);attrs['WEIGHTS_0']=add(weights,'VEC4',5126,34962)
    ibm=np.repeat(np.eye(4)[None],5,axis=0).astype('<f4');ibm[:,:3,3]=-PIVOTS;inverse=add(ibm.transpose(0,2,1).copy(),'MAT4',5126)
    jj['nodes'][0].update(name='dragon_mesh',skin=0)
    for k,n in enumerate(NAMES):jj['nodes'].append({'name':n,'translation':(PIVOTS[k]-(PIVOTS[k-1] if k else 0)).tolist(),'children':[k+2]})
    jj['nodes'].append({'name':'head_anchor','translation':(ANCHOR-PIVOTS[-1]).tolist(),'extras':{'slot':'head','status':'provisional'}})
    jj['scenes'][0]['nodes']=[0,1];jj['skins']=[{'name':'coupled_torso_probe','joints':list(range(1,6)),'skeleton':1,'inverseBindMatrices':inverse}];jj['animations']=[]
    times=add(np.array([0,1,2],dtype='<f4'),'SCALAR',5126,bounds=True)
    for name,axis,deg,assist in poses:
        q,_,_=transforms(axis,deg,assist);samplers=[];channels=[]
        for k in range(5):
            rot=add(np.array([[0,0,0,1],q[k],[0,0,0,1]],dtype='<f4'),'VEC4',5126);samplers.append({'input':times,'output':rot,'interpolation':'LINEAR'});channels.append({'sampler':k,'target':{'node':k+1,'path':'rotation'}})
        jj['animations'].append({'name':f'{name} {deg:+d} deg'+(' (no stepping IK)' if assist else ''),'samplers':samplers,'channels':channels})
    bin.extend(b'\0'*(-len(bin)%4));jj['buffers'][0]['byteLength']=len(bin);jj['asset']['generator']='Virtual Pet M1-02 / coupled torso diagnostic v3';jj['extras']['bodySkinProbe']={'status':'diagnostic_not_production_rig','sourceHash':CLEAN,'v2Hash':V2_HASH,'rootAssist':'no stepping IK','weightMethod':'harmonic exact-position adjacency'}
    result=pack(jj,bytes(bin));rj,rb=parse(result)
    require(rb[:len(b)]==b and rj['accessors'][:len(j['accessors'])]==j['accessors'] and rj['materials']==j['materials'],'Original mesh/texture altered')
    require(np.array_equal(accessor(rj,rb,attrs['JOINTS_0'],'<u2',4),joints) and np.array_equal(accessor(rj,rb,attrs['WEIGHTS_0'],'<f4',4),weights),'Serialized skin mismatch')
    im=accessor(rj,rb,inverse,'<f4',16).reshape(5,4,4).transpose(0,2,1);pos=np.zeros(3)
    for k in range(5):
        pos+=np.array(rj['nodes'][k+1]['translation']);M=np.eye(4);M[:3,3]=pos;require(np.max(abs(M@im[k]-np.eye(4)))<1e-7,'Rest matrix mismatch')
    for clip,(_,axis,deg,assist) in zip(rj['animations'],poses):
        q,_,_=transforms(axis,deg,assist)
        for k,samp in enumerate(clip['samplers']):require(np.allclose(accessor(rj,rb,samp['output'],'<f4',4)[1],q[k],atol=1e-7),'Animation mismatch')
    report['asset']={'sha256':sha(result),'bytes':len(result),'joints':5,'clips':len(poses),'originalBinaryUnchanged':True,'restIdentityVerified':True,'name':'jade-dragon-01-body-coupled-probe-v3.glb'}
    report['limitations']=['Numerical LBS tests of actual vertices; no self-intersection, skin normals or visual validation.','Fixed foot/tail masks are coordinate regions, not IK or segmented anatomical limbs. Root-assist tests rotate whole character without stepping; foot sliding is expected and not an acceptance pass.','No independent limbs/tail/eyes or production rig, corrective morphs, retopology or editable Blender source.','Pitch convention: +X looks down, -X looks up.']
    out.mkdir(parents=True,exist_ok=True)
    with (out/report['asset']['name']).open('xb') as h:h.write(result)
    with (out/'body-coupled-probe-v3-report.json').open('x') as h:json.dump(report,h,indent=2)
    print(json.dumps(report['asset']))
if __name__=='__main__':run(*(Path(x) for x in sys.argv[1:]))
